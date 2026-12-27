// Versuch zum Plan „Künstler bei Spotify suchen“, für die Konsole von Chrome auf der Live-Seite.
// Liest nur, legt nichts an und zeigt nur Zahlen: weder Titel (ADR 0007) noch das Token.
(async () => {
  const { accessToken } = JSON.parse(
    localStorage.getItem("musik-app:spotify-token"),
  );
  const form = (t) =>
    t
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .toLowerCase()
      .replace(/ - .*$/, "")
      .replace(/\s*[([].*?[)\]]/g, "")
      .replace(/[^\p{L}\p{N}]/gu, "");
  const zeilen = [];
  for (const [name, von, bis] of [
    ["Travis Scott", 2019, 2026],
    ["Herbert Grönemeyer"],
    ["Die Ärzte"],
    ["Helene Fischer"],
  ]) {
    const titel = new Set();
    let treffer = 0;
    let passend = 0;
    let seiten = 0;
    let status = 200;
    for (let offset = 0; offset < 200 && titel.size < 100; offset += 10) {
      const q = `artist:"${name}"` + (von ? ` year:${von}-${bis}` : "");
      const parameter = new URLSearchParams({
        q,
        type: "track",
        limit: "10",
        offset: `${offset}`,
        market: "from_token",
      });
      const antwort = await fetch(
        `https://api.spotify.com/v1/search?${parameter}`,
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      status = antwort.status;
      if (!antwort.ok) break;
      const { items } = (await antwort.json()).tracks;
      if (items.length === 0) break;
      seiten++;
      treffer += items.length;
      for (const t of items) {
        if (!t.artists.some((a) => form(a.name) === form(name))) continue;
        passend++;
        titel.add(form(t.name));
      }
      await new Promise((fertig) => setTimeout(fertig, 200));
    }
    zeilen.push({ name, seiten, treffer, passend, songs: titel.size, status });
    if (status === 429) break;
  }
  console.table(zeilen);
})();
