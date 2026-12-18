const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
const config = require('../config');
const User = require('../models/users');
const PasswordReset = require('../models/passwordResets');
const { createAccessToken, createResetToken, hashToken } = require('../lib/tokens');
const { sendPasswordResetMail } = require('../lib/mailer');
const { HttpError, isNonEmptyString, PASSWORD_PATTERN } = require('../lib/http');

const normalizeEmail = (email) => email.trim().toLowerCase();

exports.register = async (req, res) => {
  const { username, firstname, email, password } = req.body || {};
  if (![username, firstname, email, password].every((v) => isNonEmptyString(v, 254))) {
    throw new HttpError(400, 'Missing or empty fields');
  }
  if (!PASSWORD_PATTERN.test(password)) {
    throw new HttpError(400, 'Invalid password');
  }

  const hash = await bcrypt.hash(password, 10);
  try {
    const user = await User.create({ username, firstname, email, password: hash });
    const token = createAccessToken(user);
    res.status(201).json({ result: true, data: user.toJSON(), token });
  } catch (err) {
    if (err.code === 11000) throw new HttpError(409, 'User already exists');
    throw err;
  }
};

exports.login = async (req, res) => {
  const { email, password } = req.body || {};
  if (!isNonEmptyString(email, 254) || !isNonEmptyString(password, 200)) {
    throw new HttpError(400, 'Missing or empty fields');
  }

  const user = await User.findOne({ email: normalizeEmail(email) }).select('+password');
  const ok = user && (await bcrypt.compare(password, user.password));
  if (!ok) {
    throw new HttpError(401, 'User not found or wrong password');
  }
  res.json({ result: true, data: user.toJSON(), token: createAccessToken(user) });
};

exports.me = (req, res) => {
  res.json({ result: true, data: req.user });
};

// Toujours la même réponse, que l'email existe ou non (pas d'énumération de comptes).
exports.forgotPassword = async (req, res) => {
  const { email } = req.body || {};
  if (!isNonEmptyString(email, 254)) {
    throw new HttpError(400, 'Email is required');
  }

  const user = await User.findOne({ email: normalizeEmail(email) });
  if (user) {
    await PasswordReset.deleteMany({ user: user._id });
    const { token, tokenHash } = createResetToken();
    await PasswordReset.create({
      user: user._id,
      tokenHash,
      expiresAt: new Date(Date.now() + config.resetTokenTtlMinutes * 60 * 1000),
    });
    const link = `${config.frontendUrl}/nvpassword/${token}`;
    try {
      await sendPasswordResetMail(user.email, link);
    } catch (err) {
      console.error('Envoi du mail de réinitialisation impossible :', err.message);
    }
  }

  res.json({
    result: true,
    message: 'Si un compte existe pour cet email, un lien de réinitialisation a été envoyé',
  });
};

exports.resetPassword = async (req, res) => {
  // Le jeton est attendu dans le corps ; l'ancien format (dans l'URL) reste accepté.
  const token = (req.body && req.body.token) || req.params.token;
  const { password } = req.body || {};

  if (!isNonEmptyString(token, 200) || !isNonEmptyString(password, 200)) {
    throw new HttpError(400, 'Missing or empty fields');
  }
  if (!PASSWORD_PATTERN.test(password)) {
    throw new HttpError(400, 'Invalid password');
  }

  // findOneAndDelete : le jeton est consommé, il ne pourra pas resservir.
  const reset = await PasswordReset.findOneAndDelete({
    tokenHash: hashToken(token),
    // trusted() : opérateur écrit par nous, pas par l'utilisateur (sanitizeFilter est actif)
    expiresAt: mongoose.trusted({ $gt: new Date() }),
  });
  if (!reset) {
    throw new HttpError(400, 'Invalid or expired link');
  }

  const hash = await bcrypt.hash(password, 10);
  const updated = await User.updateOne({ _id: reset.user }, { $set: { password: hash } });
  if (updated.matchedCount === 0) {
    throw new HttpError(404, 'User not found');
  }
  res.json({ result: true, message: 'Password updated successfully' });
};
