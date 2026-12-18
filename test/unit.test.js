require('../test-utils/setup');
const test = require('node:test');
const assert = require('node:assert');
const jwt = require('jsonwebtoken');
const { checkUrl, isPrivateIp } = require('../lib/url');
const { pageInfo } = require('../lib/pageInfo');
const { safeLookup } = require('../lib/fetchPage');
const tokens = require('../lib/tokens');
const { PASSWORD_PATTERN } = require('../lib/http');

const tlds = ['fr', 'com'];

test('checkUrl accepte les URL publiques des domaines autorisés', () => {
  assert.ok(checkUrl('https://www.lemonde.fr/article?id=1#top', tlds).ok);
  assert.ok(checkUrl('http://exemple.com', tlds).ok);
});

test('checkUrl refuse ce que l’ancien regex laissait passer', () => {
  for (const href of [
    'http://127.0.0.1:8080/x.fr',
    'http://169.254.169.254/latest/meta-data/a.com',
    'https://evilfr',
    'http://localhost/x.com',
    'ftp://exemple.fr',
    'https://user:pass@exemple.fr',
    'https://exemple.net',
    'https://[::1]/a.fr',
    'javascript:alert(1)//.fr',
  ]) {
    assert.equal(checkUrl(href, tlds).ok, false, href);
  }
});

test('isPrivateIp détecte les adresses internes', () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '192.168.0.1', '172.20.0.1', '169.254.169.254', '::1', '::ffff:127.0.0.1', 'fd00::1', '0.0.0.0']) {
    assert.equal(isPrivateIp(ip), true, ip);
  }
  for (const ip of ['93.184.216.34', '2606:4700::1111']) {
    assert.equal(isPrivateIp(ip), false, ip);
  }
});

test('safeLookup refuse un nom qui résout vers la boucle locale', async () => {
  await assert.rejects(
    new Promise((resolve, reject) =>
      safeLookup('localhost', {}, (err, addr) => (err ? reject(err) : resolve(addr)))
    ),
    /Adresse interdite/
  );
});

test('pageInfo trouve vidéo et favicon en une seule analyse', () => {
  const html = '<html><head><link rel="shortcut icon" href="/img/fav.png"></head><body><iframe src="https://www.youtube.com/embed/x"></iframe></body></html>';
  assert.deepEqual(pageInfo(html, 'https://exemple.fr/page'), {
    video: true,
    favicon: 'https://exemple.fr/img/fav.png',
  });
  assert.deepEqual(pageInfo('<p>rien</p>', 'https://exemple.fr/a/b'), {
    video: false,
    favicon: 'https://exemple.fr/favicon.ico',
  });
});

test('un jeton qui n’est pas un jeton d’accès est refusé', () => {
  const access = tokens.createAccessToken({ _id: '507f1f77bcf86cd799439011' });
  assert.equal(tokens.verifyAccessToken(access).id, '507f1f77bcf86cd799439011');

  const other = jwt.sign({ id: '507f1f77bcf86cd799439011' }, process.env.JWT_SECRET);
  assert.throws(() => tokens.verifyAccessToken(other), /wrong token purpose/);
});

test('les jetons de réinitialisation sont aléatoires et stockés hachés', () => {
  const a = tokens.createResetToken();
  const b = tokens.createResetToken();
  assert.notEqual(a.token, b.token);
  assert.equal(tokens.hashToken(a.token), a.tokenHash);
  assert.notEqual(a.token, a.tokenHash);
});

test('règle de mot de passe', () => {
  assert.ok(PASSWORD_PATTERN.test('Abcdef1#'));
  assert.equal(PASSWORD_PATTERN.test('abcdef1#'), false);
  assert.equal(PASSWORD_PATTERN.test('Abcdefg#'), false);
});
