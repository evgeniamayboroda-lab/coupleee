const SB_URL = 'https://mzvvkenruwroglrxshfe.supabase.co';
const UA = { 'user-agent': 'couple-app' };
const LISTING = p => p === 1 ? 'https://www.nasa.gov/image-of-the-day/' : `https://www.nasa.gov/image-of-the-day/page/${p}/`;

function meta(html, name) {
  const a = html.match(new RegExp(`<meta[^>]+(?:name|property)=["']${name}["'][^>]+content=["']([^"']+)["']`, 'i'));
  const b = html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:name|property)=["']${name}["']`, 'i'));
  return (a || b || [])[1] || '';
}

async function pool(items, n, fn) {
  const out = [];
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k]); }
  }));
  return out;
}

module.exports = async (req, res) => {
  try {
    const page = parseInt((req.query && req.query.page) || '1', 10);
    const list = await (await fetch(LISTING(page), { headers: UA })).text();
    const urls = [...new Set((list.match(/https:\/\/www\.nasa\.gov\/image-article\/[a-z0-9-]+\/?/gi) || [])
      .map(u => u.endsWith('/') ? u : u + '/'))];

    const rows = await pool(urls, 8, async u => {
      try {
        const html = await (await fetch(u, { headers: UA })).text();
        const date = (meta(html, 'meta-parsely-pub-date') || '').slice(0, 10);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
        return {
          pub_date: date,
          title: meta(html, 'og:title').replace(/ - NASA$/, ''),
          image_url: meta(html, 'og:image'),
          article_url: u
        };
      } catch (e) { return null; }
    });

    const byDate = {};
    rows.filter(Boolean).forEach(r => { if (!byDate[r.pub_date]) byDate[r.pub_date] = r; });
    const payload = Object.values(byDate);

    if (payload.length) {
      const key = process.env.SUPABASE_SERVICE_KEY;
      const r = await fetch(`${SB_URL}/rest/v1/nasa_iotd?on_conflict=pub_date`, {
        method: 'POST',
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates'
        },
        body: JSON.stringify(payload)
      });
      if (!r.ok) return res.status(500).json({ error: await r.text() });
    }
    res.status(200).json({ page, articles: urls.length, saved: payload.length });
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
};
