// GET /api/day-films?mm=MM&dd=DD
// Фильмы: TMDB (нужен TMDB_TOKEN — read access token, v4). Песни: Wikidata (без ключа).
const TMDB = 'https://api.themoviedb.org/3';
const WD = 'https://query.wikidata.org/sparql';

function validDate(y, mm, dd) {
  const d = new Date(Date.UTC(y, mm - 1, dd));
  return d.getUTCFullYear() === y && d.getUTCMonth() === mm - 1 && d.getUTCDate() === dd;
}

async function films(mm, dd, token) {
  const now = new Date().getFullYear();
  const years = [];
  for (let y = 1930; y <= now; y++) if (validDate(y, +mm, +dd)) years.push(y);
  const out = [];
  for (let i = 0; i < years.length; i += 12) {
    const chunk = years.slice(i, i + 12);
    const res = await Promise.all(chunk.map(async (y) => {
      const day = `${y}-${mm}-${dd}`;
      const url = `${TMDB}/discover/movie?primary_release_date.gte=${day}&primary_release_date.lte=${day}` +
        `&sort_by=popularity.desc&include_adult=false&language=ru-RU`;
      try {
        const r = await fetch(url, {
          headers: { Authorization: `Bearer ${token}`, accept: 'application/json' },
          signal: AbortSignal.timeout(6000),
        });
        if (!r.ok) return [];
        const j = await r.json();
        return (j.results || []).slice(0, 3).map((m) => ({
          title: m.title || m.original_title || '',
          year: String(y),
          poster: m.poster_path ? `https://image.tmdb.org/t/p/w185${m.poster_path}` : '',
        }));
      } catch (e) {
        return [];
      }
    }));
    out.push(...res.flat());
  }
  return out.sort((a, b) => b.year.localeCompare(a.year));
}

async function songs(mm, dd) {
  const q = `SELECT ?songLabel ?artistLabel ?date WHERE {
  ?song wdt:P31 wd:Q7366; wdt:P577 ?date.
  FILTER(MONTH(?date) = ${+mm} && DAY(?date) = ${+dd})
  OPTIONAL { ?song wdt:P175 ?artist. }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "ru,uk,en". }
} LIMIT 60`;
  try {
    const r = await fetch(`${WD}?format=json&query=${encodeURIComponent(q)}`, {
      headers: { 'User-Agent': 'couple-app/1.0 (personal site)', accept: 'application/sparql-results+json' },
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) return [];
    const j = await r.json();
    const seen = new Set();
    const out = [];
    for (const b of j.results?.bindings || []) {
      const title = b.songLabel?.value || '';
      if (!title || /^Q\d+$/.test(title)) continue; // нет подписи — пропускаем
      const year = (b.date?.value || '').slice(0, 4);
      const key = `${title}|${year}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ title, artist: b.artistLabel?.value && !/^Q\d+$/.test(b.artistLabel.value) ? b.artistLabel.value : '', year });
    }
    return out.sort((a, b) => b.year.localeCompare(a.year));
  } catch (e) {
    return [];
  }
}

module.exports = async (req, res) => {
  const u = new URL(req.url, 'http://x');
  const mm = u.searchParams.get('mm') || '';
  const dd = u.searchParams.get('dd') || '';
  res.setHeader('content-type', 'application/json');
  if (!/^\d{2}$/.test(mm) || !/^\d{2}$/.test(dd) || !validDate(2000, +mm, +dd)) {
    res.statusCode = 400;
    return res.end(JSON.stringify({ error: 'bad date' }));
  }
  const token = process.env.TMDB_TOKEN;
  if (!token) {
    res.statusCode = 500;
    return res.end(JSON.stringify({ error: 'TMDB_TOKEN is not set' }));
  }
  const [f, s] = await Promise.all([films(mm, dd, token), songs(mm, dd)]);
  res.setHeader('cache-control', 's-maxage=86400, stale-while-revalidate');
  res.end(JSON.stringify({ films: f.slice(0, 24), songs: s.slice(0, 20) }));
};
