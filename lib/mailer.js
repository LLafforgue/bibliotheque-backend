const nodemailer = require('nodemailer');
const config = require('../config');

let transporter = null;

function getTransporter() {
  if (!config.mail.user || !config.mail.pass) {
    throw new Error('MAIL_ADDRESS / MAIL_PASSWORD non configurés');
  }
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: config.mail.host,
      port: config.mail.port,
      secure: config.mail.port === 465,
      auth: { user: config.mail.user, pass: config.mail.pass },
    });
  }
  return transporter;
}

function sendPasswordResetMail(email, link) {
  return getTransporter().sendMail({
    from: config.mail.user,
    to: email,
    subject: 'Réinitialisation de votre mot de passe',
    text:
      'Vous avez demandé à réinitialiser votre mot de passe.\n\n' +
      `Ce lien est valable ${config.resetTokenTtlMinutes} minutes et ne peut servir qu'une fois :\n${link}\n\n` +
      "Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.",
  });
}

module.exports = { sendPasswordResetMail };
