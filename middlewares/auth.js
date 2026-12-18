const User = require('../models/users');
const { verifyAccessToken } = require('../lib/tokens');

async function checkToken(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ result: false, error: 'no token' });
  }

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch (err) {
    const error = err.name === 'TokenExpiredError' ? 'token expired' : 'invalid token';
    return res.status(401).json({ result: false, error });
  }

  const user = await User.findById(payload.id).lean();
  if (!user) {
    return res.status(401).json({ result: false, error: 'no consistant user' });
  }
  delete user.__v;
  req.user = user; // sans le mot de passe (select: false)
  next();
}

module.exports = { checkToken };
