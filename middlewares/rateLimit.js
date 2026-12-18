const { rateLimit } = require('express-rate-limit');

const message = { result: false, error: 'Trop de tentatives, réessayez plus tard' };

// Note : sur Vercel le compteur est propre à chaque instance ; pour une limite
// stricte, brancher un store partagé (Redis, ou rate-limit-mongo).
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message,
});

const mailLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message,
});

module.exports = { authLimiter, mailLimiter };
