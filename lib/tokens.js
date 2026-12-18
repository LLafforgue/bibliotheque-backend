const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const config = require('../config');

// Jeton d'accès : le claim `purpose` empêche d'utiliser un autre type de jeton
// signé avec le même secret.
function createAccessToken(user) {
  return jwt.sign({ id: String(user._id), purpose: 'access' }, config.jwtSecret, {
    expiresIn: config.accessTokenTtl,
    algorithm: 'HS256',
  });
}

function verifyAccessToken(token) {
  const payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
  if (payload.purpose !== 'access') {
    throw new jwt.JsonWebTokenError('wrong token purpose');
  }
  return payload;
}

// Jeton de réinitialisation : aléatoire, non JWT, stocké haché en base (usage unique).
function createResetToken() {
  const token = crypto.randomBytes(32).toString('hex');
  return { token, tokenHash: hashToken(token) };
}

function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

module.exports = { createAccessToken, verifyAccessToken, createResetToken, hashToken };
