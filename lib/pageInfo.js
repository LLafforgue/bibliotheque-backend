const { parse } = require('node-html-parser');

// Analyse une page une seule fois pour en extraire la présence de vidéo et le favicon.
function pageInfo(html, pageUrl) {
  const root = parse(html || '');

  const video = Boolean(
    root.querySelector('video') ||
      root.querySelector('iframe[src*="youtube"]') ||
      root.querySelector('iframe[src*="vimeo"]')
  );

  let favicon = null;
  try {
    const iconHref = root
      .querySelectorAll('link')
      .find((l) => (l.getAttribute('rel') || '').toLowerCase().split(/\s+/).includes('icon'))
      ?.getAttribute('href');
    const resolved = new URL(iconHref || '/favicon.ico', pageUrl);
    if (resolved.protocol === 'http:' || resolved.protocol === 'https:') {
      favicon = resolved.href;
    }
  } catch {
    favicon = null;
  }

  return { video, favicon };
}

module.exports = { pageInfo };
