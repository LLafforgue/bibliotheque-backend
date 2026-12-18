const net = require('net');

// Vérifie qu'une URL est http(s), sans identifiants, et que son nom de domaine
// se termine par un des TLD / domaines autorisés. Les adresses IP littérales
// sont refusées : on ne veut que des noms de domaine publics.
function checkUrl(value, allowedTlds) {
  if (typeof value !== 'string' || /\s/.test(value)) {
    return { ok: false, reason: 'URL manquante ou contenant des espaces' };
  }
  let url;
  try {
    url = new URL(value);
  } catch {
    return { ok: false, reason: 'URL mal formée' };
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return { ok: false, reason: 'doit commencer par http:// ou https://' };
  }
  if (url.username || url.password) {
    return { ok: false, reason: 'les identifiants dans l’URL sont interdits' };
  }
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  if (net.isIP(host.replace(/^\[|\]$/g, ''))) {
    return { ok: false, reason: 'les adresses IP sont interdites' };
  }
  const allowed = allowedTlds.some((tld) => host.endsWith(`.${tld}`));
  if (!allowed) {
    return { ok: false, reason: 'domaine non autorisé' };
  }
  return { ok: true, url };
}

// Adresses qui ne doivent jamais être appelées par le serveur (réseau interne,
// boucle locale, métadonnées cloud…).
const blockList = new net.BlockList();
[
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8],
  ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.168.0.0', 16],
  ['198.18.0.0', 15], ['224.0.0.0', 4], ['240.0.0.0', 4],
].forEach(([ip, prefix]) => blockList.addSubnet(ip, prefix, 'ipv4'));
[
  ['::', 128], ['::1', 128], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8],
].forEach(([ip, prefix]) => blockList.addSubnet(ip, prefix, 'ipv6'));

function isPrivateIp(ip) {
  const family = net.isIP(ip);
  if (family === 4) return blockList.check(ip, 'ipv4');
  if (family === 6) {
    // Adresse IPv4 encapsulée (::ffff:127.0.0.1)
    const mapped = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
    if (mapped) return blockList.check(mapped[1], 'ipv4');
    return blockList.check(ip, 'ipv6');
  }
  return true; // pas une IP valide : on refuse
}

module.exports = { checkUrl, isPrivateIp };
