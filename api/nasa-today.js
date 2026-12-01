module.exports = async (req, res) => {
  try {
    const list = await (await fetch('https://www.nasa.gov/image-of-the-day/', { headers: { 'user-agent': 'couple-app' } })).text();
    const m = list.match(/https:\/\/www\.nasa\.gov\/image-article\/[a-z0-9-]+\/?/i);
    if (!m) return res.status(502).json({ error: 'article not found' });
    const articleUrl = m[0];
    const html = await (await fetch(articleUrl, { headers: { 'user-agent': 'couple-app' } })).text();
    const pick = name => {
      const r = html.match(new RegExp(`<meta[^>]+property=["']${name}["'][^>]+content=["']([^"']+)["']`, 'i'))
             || html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+property=["']${name}["']`, 'i'));
      return r ? r[1] : '';
    };
    res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate');
    res.status(200).json({ title: pick('og:title'), image: pick('og:image'), description: pick('og:description'), url: articleUrl });
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
};
