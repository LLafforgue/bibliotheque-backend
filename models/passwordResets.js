const mongoose = require('mongoose');

// Jetons de réinitialisation à usage unique.
// On ne stocke que le hash du jeton ; MongoDB supprime lui-même les documents
// expirés grâce à l'index TTL sur expiresAt (aucune tâche planifiée à gérer).
const passwordResetSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'users', required: true, index: true },
  tokenHash: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true },
});

passwordResetSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('passwordResets', passwordResetSchema);
