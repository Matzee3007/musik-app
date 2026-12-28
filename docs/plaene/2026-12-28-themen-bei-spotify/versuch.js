// Versuch: Liefert die Spotify-Suche Songs zu Themen, die der Songkatalog nicht kennt (z. B. Ballermann)?
// Für die Konsole von Chrome auf der Live-Seite. Liest nur und zeigt nur Zahlen: weder Titel (ADR 0007) noch das Token.
(async () => {
  const { accessToken } = JSON.parse(
    localStorage.getItem("musik-app:spotify-token"),
  );
  const form = (t) =>
    t
      .toLowerCase()
      .replace(/ - .*$/, "")
      .replace(/\s*[([].*?[)\]]/g, "")
      .replace(/[^\p{L}\p{N}]/gu, "");
  // Typische Künstler als Stichprobe, ob die Treffer zum Thema passen.
  const typisch = [
    "Mickie Krause",
    "Jürgen Drews",
    "Ikke Hüftgold",
    "Peter Wackel",
    "Tim Toupet",
    "DJ Ötzi",
    "Lorenz Büffel",
    "Mia Julia",
    "Markus Becker",
    "Wolfgang Petry",
    "Michael Wendler",
    "Olaf Henning",
    "Almklausi",
    "Julian Sommer",
    "Isi Glück",
  ].map(form);
  const zeilen = [];
  suche: for (const q of [
    'album:"Ballermann"',
    'album:"Ballermann Hits"',
    "Ballermann",
    'genre:"schlager"',
    'album:"Après Ski"',
    'album:"Karneval"',
  ]) {
    const songs = new Set();
    const kuenstler = new Set();
    let treffer = 0;
    let bekannte = 0;
    let status = 200;
    for (let offset = 0; offset < 150; offset += 10) {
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
      treffer += items.length;
      for (const t of items) {
        const song = form(t.name) + "|" + form(t.artists[0].name);
        if (songs.has(song)) continue;
        songs.add(song);
        kuenstler.add(t.artists[0].name);
        if (t.artists.some((a) => typisch.includes(form(a.name)))) bekannte++;
      }
      await new Promise((fertig) => setTimeout(fertig, 200));
    }
    zeilen.push({
      suche: q,
      treffer,
      songs: songs.size,
      kuenstler: kuenstler.size,
      typisch: bekannte,
      status,
    });
    if (status === 429) break suche;
  }
  console.table(zeilen);
})();
