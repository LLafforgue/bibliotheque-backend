const mongoose = require('mongoose');
const { HttpError } = require('../lib/http');

function notFound(req, res) {
  res.status(404).json({ result: false, error: 'Route introuvable' });
}

// Gestionnaire d'erreurs central : Express 5 y envoie aussi les erreurs des
// fonctions async. Aucun détail interne n'est renvoyé au client.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ result: false, error: err.message });
  }
  if (err instanceof mongoose.Error.ValidationError) {
    const error = Object.values(err.errors).map((e) => e.message).join(' ; ');
    return res.status(400).json({ result: false, error });
  }
  if (err instanceof mongoose.Error.CastError) {
    return res.status(400).json({ result: false, error: `Valeur invalide pour ${err.path}` });
  }
  if (err && err.code === 11000) {
    return res.status(409).json({ result: false, error: 'Cet élément existe déjà' });
  }
  if (err && (err.type === 'entity.parse.failed' || err.type === 'entity.too.large')) {
    return res.status(err.status || 400).json({ result: false, error: 'Corps de requête invalide' });
  }
  console.error(err);
  return res.status(500).json({ result: false, error: 'Erreur serveur' });
}

module.exports = { notFound, errorHandler };
