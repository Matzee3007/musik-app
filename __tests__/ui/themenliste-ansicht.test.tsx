import { afterEach, expect, test, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { antwort } from "../hilfen/antwort";
import { song } from "../hilfen/katalog-song";
import ThemenlisteAnsicht from "@/app/ui/themenliste-ansicht";
import type { Abruf } from "@/lib/spotify/abruf";
import { OllamaFehler, type Chat } from "@/lib/themenliste/ollama";

afterEach(cleanup);

const katalog = (anzahl: number) =>
  Array.from({ length: anzahl }, (_, i) =>
    song({
      id: `Q${i}`,
      titel: `Geheimtitel ${i}`,
      interpreten: [`Geheimband ${i}`],
      jahr: i < 60 ? 1985 : 1995,
      genres: ["rock"],
    }),
  );

const ruf = (args: object) => ({
  role: "assistant" as const,
  content: "",
  tool_calls: [{ function: { name: "suche_vorschlagen", arguments: args } }],
});

// Das Modell liefert die Suchen der Reihe nach, die letzte immer wieder.
function modell(...suchen: object[]) {
  let i = 0;
  const gesehen: string[] = [];
  const chat = vi.fn<Chat>(async (nachrichten) => {
    gesehen.push(JSON.stringify(nachrichten));
    return ruf(suchen[Math.min(i++, suchen.length - 1)]);
  });
  return { chat, gesehen };
}

// Spotify kennt die ersten "bekannt" Songs. "stoerung" ersetzt einzelne Antworten.
function netz(p: {
  songs?: number;
  bekannt?: number;
  stoerung?: (
    pfad: string,
  ) => Response | Promise<Response | undefined> | undefined;
  // Was die Suche nach einem Künstler liefert.
  kuenstler?: object[];
}) {
  const { songs = 120, bekannt = Infinity, stoerung, kuenstler } = p;
  return vi.fn<Abruf>(async (adresse, init) => {
    const url = new URL(adresse, "http://127.0.0.1:3000");
    const pfad = `${init?.method ?? "GET"} ${url.pathname}`;
    const gestoert = await stoerung?.(pfad);
    if (gestoert) return gestoert;
    if (url.pathname === "/songkatalog.json") return antwort(katalog(songs));
    if (url.pathname === "/v1/search" && kuenstler) {
      const offset = Number(url.searchParams.get("offset"));
      return antwort({
        tracks: { items: kuenstler.slice(offset, offset + 10) },
      });
    }
    if (url.pathname === "/v1/search") {
      const nr = Number(
        /Geheimtitel (\d+)/.exec(url.searchParams.get("q")!)![1],
      );
      const items =
        nr < bekannt
          ? [
              {
                id: `spur${nr}`,
                name: `Geheimtitel ${nr}`,
                artists: [{ name: `Geheimband ${nr}` }],
              },
            ]
          : [];
      return antwort({ tracks: { items } });
    }
    if (pfad === "POST /v1/me/playlists")
      return antwort({ id: "neueliste" }, 201);
    if (pfad === "PUT /v1/playlists/neueliste/items") return antwort({});
    throw new Error(`unerwartet: ${pfad}`);
  });
}

function zeigen(chat: Chat, abruf: Abruf) {
  const handler = {
    onGespeichert: vi.fn(),
    onFertig: vi.fn(),
    onAbgelehnt: vi.fn(),
    onZurueck: vi.fn(),
  };
  render(
    <ThemenlisteAnsicht
      modell="abc"
      tokenHolen={async () => "a1"}
      chat={chat}
      zeigen={(teile) => (
        <>
          {teile.regie}
          {teile.fuss}
        </>
      )}
      umgebung={{ abruf, warten: async () => {} }}
      {...handler}
    />,
  );
  return handler;
}

const knopf = (name: string | RegExp) =>
  screen.getByRole<HTMLButtonElement>("button", { name });
const klick = (name: string | RegExp) => fireEvent.click(knopf(name));
const tippen = (label: string, text: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value: text } });
function suchen(thema: string) {
  tippen("Dein Thema", thema);
  klick(/Songs suchen/);
}
const aufrufe = (
  abruf: ReturnType<typeof netz>,
  method: string,
  teil: string,
) =>
  abruf.mock.calls.filter(
    ([url, init]) => (init?.method ?? "GET") === method && url.includes(teil),
  );
async function fertig(anzahl: number) {
  await screen.findByText("in deiner neuen Playlist");
  expect(screen.getByText(`${anzahl} Songs`)).toBeDefined();
}
const nichtsVerraten = () =>
  expect(document.body.textContent).not.toMatch(/Geheim/);

test("vom Thema über den Vorschlag zur Playlist, ohne je einen Song zu zeigen", async () => {
  const abruf = netz({});
  const { chat, gesehen } = modell({ genres: ["rock"] });
  const { onGespeichert, onFertig } = zeigen(chat, abruf);
  expect(knopf(/Songs suchen/).disabled).toBe(true);
  suchen("Rock der 80er");
  expect(screen.getByText("Songs werden gesucht")).toBeDefined();
  nichtsVerraten();

  expect(await screen.findByRole("heading", { name: "Rock" })).toBeDefined();
  expect(screen.getByText("120 Songs")).toBeDefined();
  expect(
    screen.getByText(
      /entsteht eine öffentliche Playlist in deinem Spotify-Konto/,
    ),
  ).toBeDefined();
  expect(
    screen.getByText("Die 100 bekanntesten kommen in die Liste."),
  ).toBeDefined();
  nichtsVerraten();

  klick(/Passt/);
  await fertig(100);
  nichtsVerraten();
  const [[, erstellt]] = aufrufe(abruf, "POST", "/me/playlists");
  expect(JSON.parse(erstellt?.body as string).name).toBe("Rock der 80er");
  const [[, gesetzt]] = aufrufe(abruf, "PUT", "/items");
  expect(JSON.parse(gesetzt?.body as string).uris).toHaveLength(100);

  // Schon gemeldet, bevor der DJ weitergeht: Schließt er jetzt den Raum, steht die Playlist trotzdem in der Auswahl.
  expect(onGespeichert).toHaveBeenCalledWith({
    id: "neueliste",
    name: "Rock der 80er",
    anzahlSongs: 100,
    cover: null,
  });
  expect(onFertig).not.toHaveBeenCalled();
  klick(/Songs vorbereiten/);
  expect(onFertig).toHaveBeenCalledWith({
    id: "neueliste",
    name: "Rock der 80er",
    anzahlSongs: 100,
    cover: null,
  });
  expect(gesehen.join()).not.toMatch(/Geheim|spur\d|neueliste|spotify/i);
});

test("eine Rückmeldung ändert die Suche, die Playlist heißt danach wie die Suche", async () => {
  const abruf = netz({});
  const { chat, gesehen } = modell(
    { genres: ["rock"] },
    { genres: ["rock"], von: 1980, bis: 1989 },
  );
  zeigen(chat, abruf);
  suchen("Rock");
  await screen.findByText("120 Songs");
  expect(knopf("Neu suchen").disabled).toBe(true);
  tippen("Was soll sich ändern?", "Nur die 80er");
  klick("Neu suchen");
  expect(
    await screen.findByRole("heading", { name: "Rock, 1980 bis 1989" }),
  ).toBeDefined();
  expect(screen.getByText("Alle kommen in die Liste.")).toBeDefined();
  expect(gesehen.at(-1)).toContain("Rückmeldung des DJs: Nur die 80er");
  klick(/Passt/);
  await fertig(60);
  const [[, erstellt]] = aufrufe(abruf, "POST", "/me/playlists");
  expect(JSON.parse(erstellt?.body as string).name).toBe("Rock, 1980 bis 1989");
  // Auch nach Spotify erfährt das Modell nichts daraus.
  expect(gesehen.join()).not.toMatch(/Geheim|spur\d|neueliste|spotify/i);
});

test("findet der Agent zu wenige Songs, sagt der DJ, was sich ändern soll", async () => {
  const { chat } = modell({ genres: ["rock"] });
  zeigen(chat, netz({ songs: 28 }));
  suchen("Rock");
  expect(
    await screen.findByText("Nur 28 Songs, mindestens 30 sind nötig"),
  ).toBeDefined();
  expect(screen.queryByRole("button", { name: /Passt/ })).toBeNull();
  expect(screen.getByLabelText("Was soll sich ändern?")).toBeDefined();
  nichtsVerraten();
});

test("mit 29 Songs bei Spotify entsteht keine Playlist, mit 30 schon", async () => {
  const abruf = netz({ songs: 40, bekannt: 29 });
  zeigen(modell({ genres: ["rock"] }).chat, abruf);
  suchen("Rock");
  await screen.findByText("40 Songs");
  klick(/Passt/);
  expect(
    await screen.findByText(
      "Nur 29 Songs bei Spotify, mindestens 30 sind nötig",
    ),
  ).toBeDefined();
  expect(aufrufe(abruf, "POST", "/me/playlists")).toHaveLength(0);
  nichtsVerraten();
  cleanup();

  zeigen(modell({ genres: ["rock"] }).chat, netz({ songs: 40, bekannt: 30 }));
  suchen("Rock");
  await screen.findByText("40 Songs");
  klick(/Passt/);
  await fertig(30);
});

test("nach dem Abbrechen der Suche ändert die späte Antwort nichts mehr", async () => {
  let antworten: (n: ReturnType<typeof ruf>) => void = () => {};
  const chat = vi.fn<Chat>(() => new Promise((fertig) => (antworten = fertig)));
  zeigen(chat, netz({}));
  suchen("Rock");
  await waitFor(() => expect(chat).toHaveBeenCalled());
  klick("Abbrechen");
  await act(async () => antworten(ruf({ genres: ["rock"] })));
  expect(screen.getByLabelText<HTMLInputElement>("Dein Thema").value).toBe(
    "Rock",
  );
  expect(screen.queryByText("120 Songs")).toBeNull();
});

test("Abbrechen während der Suche bei Spotify legt keine Playlist an", async () => {
  let weiter = () => {};
  let suchen10 = 0;
  const abruf = netz({
    stoerung: (pfad) => {
      if (pfad !== "GET /v1/search" || ++suchen10 !== 10) return undefined;
      return new Promise(
        (fertig) => (weiter = () => fertig(antwort({ tracks: { items: [] } }))),
      );
    },
  });
  zeigen(modell({ genres: ["rock"] }).chat, abruf);
  suchen("Rock");
  await screen.findByText("120 Songs");
  klick(/Passt/);
  expect(await screen.findByText("9 von 100")).toBeDefined();
  nichtsVerraten();
  klick("Abbrechen");
  await act(async () => weiter());
  const feld = screen.getByLabelText<HTMLInputElement>("Dein Thema");
  expect(feld.maxLength).toBe(80);
  expect(aufrufe(abruf, "GET", "/search")).toHaveLength(10);
  expect(aufrufe(abruf, "POST", "/me/playlists")).toHaveLength(0);
});

test("scheitert das Füllen, nutzt ein neuer Versuch dieselbe Playlist", async () => {
  let versuche = 0;
  const abruf = netz({
    stoerung: (pfad) =>
      pfad.startsWith("PUT") && ++versuche === 1 ? antwort({}, 500) : undefined,
  });
  zeigen(modell({ genres: ["rock"] }).chat, abruf);
  suchen("Rock");
  await screen.findByText("120 Songs");
  klick(/Passt/);
  expect(await screen.findByText("Spotify antwortet mit 500")).toBeDefined();
  nichtsVerraten();
  klick(/Nochmal versuchen/);
  await fertig(100);
  expect(aufrufe(abruf, "POST", "/me/playlists")).toHaveLength(1);
  expect(aufrufe(abruf, "PUT", "/playlists/neueliste/items")).toHaveLength(2);
});

test("nach einem Netzfehler fragt ein neuer Versuch gefundene Songs nicht nochmal ab", async () => {
  let anfragen = 0;
  const abruf = netz({
    stoerung: (pfad) => {
      if (pfad === "GET /v1/search" && ++anfragen === 51) {
        throw new TypeError("Failed to fetch");
      }
      return undefined;
    },
  });
  zeigen(modell({ genres: ["rock"] }).chat, abruf);
  suchen("Rock");
  await screen.findByText("120 Songs");
  klick(/Passt/);
  expect(
    await screen.findByText(
      "Keine Verbindung. Prüfe das Internet und versuch es nochmal.",
    ),
  ).toBeDefined();
  klick(/Nochmal versuchen/);
  await fertig(100);
  expect(aufrufe(abruf, "GET", "/search")).toHaveLength(101);
});

test("bremst Spotify, steht die Meldung da", async () => {
  const abruf = netz({
    stoerung: (pfad) =>
      pfad === "GET /v1/search"
        ? antwort({ error: { reason: "QUOTA_EXCEEDED" } }, 429)
        : undefined,
  });
  zeigen(modell({ genres: ["rock"] }).chat, abruf);
  suchen("Rock");
  await screen.findByText("120 Songs");
  klick(/Passt/);
  expect(
    await screen.findByText(/Spotify nimmt gerade keine Anfragen mehr an/),
  ).toBeDefined();
});

test("läuft Ollama nicht, bleibt das Thema erhalten und ein neuer Versuch geht", async () => {
  const { chat } = modell({ genres: ["rock"] });
  chat.mockRejectedValueOnce(
    new OllamaFehler("Ollama läuft nicht. Starte die Ollama-App."),
  );
  zeigen(chat, netz({}));
  suchen("Rock der 80er");
  expect(
    await screen.findByText("Ollama läuft nicht. Starte die Ollama-App."),
  ).toBeDefined();
  klick("Anderes Thema");
  expect(screen.getByLabelText<HTMLInputElement>("Dein Thema").value).toBe(
    "Rock der 80er",
  );
  klick(/Songs suchen/);
  expect(await screen.findByText("120 Songs")).toBeDefined();
});

test("ein Beispiel füllt das Feld, Zurück führt zu den Playlists", () => {
  const { onZurueck } = zeigen(modell({}).chat, netz({}));
  klick("Songs über Regen");
  expect(screen.getByLabelText<HTMLInputElement>("Dein Thema").value).toBe(
    "Songs über Regen",
  );
  klick("Zurück zu den Playlists");
  expect(onZurueck).toHaveBeenCalledTimes(1);
});

test("antwortet Spotify nicht rechtzeitig, steht dieselbe Meldung da wie ohne Netz", async () => {
  const abruf = netz({
    stoerung: (pfad) => {
      if (pfad === "GET /v1/search") {
        throw new DOMException("signal timed out", "TimeoutError");
      }
      return undefined;
    },
  });
  zeigen(modell({ genres: ["rock"] }).chat, abruf);
  suchen("Rock");
  await screen.findByText("120 Songs");
  klick(/Passt/);
  expect(
    await screen.findByText(
      "Keine Verbindung. Prüfe das Internet und versuch es nochmal.",
    ),
  ).toBeDefined();
  nichtsVerraten();
});

test("auch beim Nachbessern, Abbrechen und Anlegen bleiben die Songs geheim", async () => {
  // Der erste Versuch findet keinen Song, der zweite wartet auf den Test. Nachbessern geht nur mit einem Land,
  // einer Sprache oder Titelwörtern.
  let antworten: (n: ReturnType<typeof ruf>) => void = () => {};
  const chat = vi
    .fn<Chat>(async () => ruf({ genres: ["rock"] }))
    .mockImplementationOnce(async () => ruf({ laender: ["DE"] }))
    .mockImplementationOnce(
      () => new Promise((fertig) => (antworten = fertig)),
    );
  let gefuellt = () => {};
  const abruf = netz({
    stoerung: (pfad) =>
      pfad.startsWith("PUT")
        ? new Promise((fertig) => (gefuellt = () => fertig(antwort({}))))
        : undefined,
  });
  zeigen(chat, abruf);
  suchen("Rock");
  expect(await screen.findByText("Noch zu wenige Songs")).toBeDefined();
  nichtsVerraten();
  klick("Abbrechen");
  await act(async () => antworten(ruf({ genres: ["rock"] })));
  expect(screen.getByLabelText("Dein Thema")).toBeDefined();
  nichtsVerraten();

  klick(/Songs suchen/);
  await screen.findByText("120 Songs");
  klick(/Passt/);
  expect(await screen.findByText("Die Playlist wird angelegt")).toBeDefined();
  // Jetzt gibt es kein Abbrechen mehr, sonst bliebe eine halbe Playlist zurück.
  expect(screen.queryByRole("button", { name: "Abbrechen" })).toBeNull();
  nichtsVerraten();
  await waitFor(() => expect(aufrufe(abruf, "PUT", "/items")).toHaveLength(1));
  await act(async () => gefuellt());
  await fertig(100);
});

test.each(["GET /v1/search", "PUT /v1/playlists/neueliste/items"])(
  "lehnt Spotify die Anmeldung bei %s ab, braucht es eine neue statt eines neuen Versuchs",
  async (abgelehnt) => {
    const abruf = netz({
      stoerung: (pfad) => (pfad === abgelehnt ? antwort({}, 401) : undefined),
    });
    const { onAbgelehnt } = zeigen(modell({ genres: ["rock"] }).chat, abruf);
    suchen("Rock");
    await screen.findByText("120 Songs");
    klick(/Passt/);
    await waitFor(() => expect(onAbgelehnt).toHaveBeenCalledTimes(1));
    expect(
      screen.queryByRole("button", { name: /Nochmal versuchen/ }),
    ).toBeNull();
  },
);

test("Abbrechen und Verlassen beenden die laufende Anfrage ans Modell", async () => {
  const signale: AbortSignal[] = [];
  const chat = vi.fn<Chat>((_, __, signal) => {
    signale.push(signal!);
    return new Promise(() => {});
  });
  zeigen(chat, netz({}));
  suchen("Rock");
  await waitFor(() => expect(signale).toHaveLength(1));
  klick("Abbrechen");
  expect(signale[0].aborted).toBe(true);
  klick(/Songs suchen/);
  await waitFor(() => expect(signale).toHaveLength(2));
  expect(signale[1].aborted).toBe(false);
  cleanup();
  expect(signale[1].aborted).toBe(true);
});

// Hat der Songkatalog zu wenige Songs eines Künstlers, kommen sie aus der Spotify-Suche.
function kuenstlerNetz(anzahl: number, bremse?: () => Response | undefined) {
  return netz({
    songs: 5,
    stoerung: async (pfad) =>
      pfad === "GET /v1/search" ? bremse?.() : undefined,
    kuenstler: Array.from({ length: anzahl }, (_, i) => ({
      id: `k${i}`,
      name: `Geheimlied ${i}`,
      artists: [{ name: "Grönemeyer" }],
    })),
  });
}
const GROENEMEYER = { interpreten: ["Grönemeyer"] };

test("fehlen Songs eines Künstlers im Katalog, kommen sie von Spotify, geheim und ohne die KI", async () => {
  const abruf = kuenstlerNetz(40);
  const { chat, gesehen } = modell(GROENEMEYER);
  zeigen(chat, abruf);
  suchen("Grönemeyer Hits");
  expect(
    await screen.findByRole("heading", { name: "Songs von Grönemeyer" }),
  ).toBeDefined();
  expect(screen.getByText("40 Songs")).toBeDefined();
  expect(screen.getByText("Alle kommen in die Liste.")).toBeDefined();
  nichtsVerraten();
  const gesucht = aufrufe(abruf, "GET", "/v1/search").length;
  klick("Passt");
  await fertig(40);
  expect(aufrufe(abruf, "GET", "/v1/search")).toHaveLength(gesucht);
  const [, init] = aufrufe(abruf, "PUT", "/items")[0];
  expect(JSON.parse(init!.body as string).uris).toEqual(
    Array.from({ length: 40 }, (_, i) => `spotify:track:k${i}`),
  );
  nichtsVerraten();
  expect(gesehen.join()).not.toMatch(/Geheim/);
});

test("reicht auch Spotify nicht, steht dessen Zahl da, eine Rückmeldung sucht neu", async () => {
  const abruf = kuenstlerNetz(12);
  const { chat, gesehen } = modell(GROENEMEYER, { ...GROENEMEYER, von: 2000 });
  zeigen(chat, abruf);
  suchen("Grönemeyer Hits");
  expect(
    await screen.findByText(
      "Nur 12 Songs bei Spotify, mindestens 30 sind nötig",
    ),
  ).toBeDefined();
  tippen("Was soll sich ändern?", "ab 2000");
  klick("Neu suchen");
  await waitFor(() =>
    expect(
      aufrufe(abruf, "GET", "/v1/search").some(([url]) =>
        url.includes("year%3A2000"),
      ),
    ).toBe(true),
  );
  expect(gesehen.join()).not.toMatch(/Nur 12 Songs/);
});

test("bremst Spotify die Künstlersuche, fragt ein neuer Versuch nur Spotify, nicht die KI", async () => {
  let voll = true;
  const abruf = kuenstlerNetz(40, () =>
    voll ? antwort({ error: { reason: "QUOTA_EXCEEDED" } }, 429) : undefined,
  );
  const { chat } = modell(GROENEMEYER);
  zeigen(chat, abruf);
  suchen("Grönemeyer Hits");
  await screen.findByText(/Spotify nimmt gerade keine Anfragen mehr an/);
  const gefragt = chat.mock.calls.length;
  voll = false;
  klick("Nochmal versuchen");
  expect(await screen.findByText("40 Songs")).toBeDefined();
  expect(chat).toHaveBeenCalledTimes(gefragt);
});

test("nach dem Abbrechen der Künstlersuche ändert die späte Antwort nichts mehr", async () => {
  const spaet = Promise.withResolvers<undefined>();
  const abruf = netz({
    songs: 5,
    kuenstler: [],
    stoerung: (pfad) =>
      pfad === "GET /v1/search" ? (spaet.promise as never) : undefined,
  });
  zeigen(modell(GROENEMEYER).chat, abruf);
  suchen("Grönemeyer Hits");
  await screen.findByText("Spotify wird gefragt");
  klick("Abbrechen");
  await act(async () => spaet.resolve(undefined));
  expect(screen.getByLabelText("Dein Thema")).toBeDefined();
});

test("reicht nur einer von zwei Künstlern im Katalog, kommen beide von Spotify", async () => {
  const abruf = kuenstlerNetz(100);
  const katalogZwei = Array.from({ length: 40 }, (_, i) =>
    song({ id: `Z${i}`, interpreten: ["Queen"] }),
  );
  abruf.mockImplementationOnce(async () => antwort(katalogZwei));
  zeigen(modell({ interpreten: ["Queen", "Grönemeyer"] }).chat, abruf);
  suchen("Queen und Grönemeyer");
  expect(
    await screen.findByText("Mehr als 100 kommen nicht in die Liste."),
  ).toBeDefined();
  expect(
    aufrufe(abruf, "GET", "/v1/search").some(([url]) => url.includes("Queen")),
  ).toBe(true);
});
