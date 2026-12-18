const dns = require('dns');
const http = require('http');
const https = require('https');
const fetch = require('node-fetch');
const { isPrivateIp } = require('./url');

const MAX_BYTES = 1024 * 1024; // 1 Mo de HTML suffit pour trouver une vidéo ou un favicon
const TIMEOUT_MS = 5000;

// Résolution DNS contrôlée : la vérification a lieu au moment de la connexion,
// y compris après une redirection, ce qui empêche de viser une IP interne.
function safeLookup(hostname, options, callback) {
  dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err);
    const blocked = addresses.find((a) => isPrivateIp(a.address));
    if (blocked) {
      return callback(new Error(`Adresse interdite pour ${hostname}`));
    }
    if (options && options.all) return callback(null, addresses);
    return callback(null, addresses[0].address, addresses[0].family);
  });
}

const httpAgent = new http.Agent({ lookup: safeLookup });
const httpsAgent = new https.Agent({ lookup: safeLookup });

async function fetchPage(url) {
  const response = await fetch(url, {
    agent: (u) => (u.protocol === 'http:' ? httpAgent : httpsAgent),
    timeout: TIMEOUT_MS,
    size: MAX_BYTES,
    follow: 3,
    headers: { Accept: 'text/html', 'User-Agent': 'BibliothequeBot/1.0' },
  });
  if (!response.ok) {
    throw new Error(`Lien inaccessible (HTTP ${response.status})`);
  }
  return { html: await response.text(), finalUrl: response.url };
}

module.exports = { fetchPage, safeLookup };
