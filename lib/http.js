// Petite erreur HTTP que le gestionnaire d'erreurs central sait traduire.
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const isNonEmptyString = (v, max = 1000) =>
  typeof v === 'string' && v.trim().length > 0 && v.length <= max;

// Mot de passe : 8 caractères minimum, une majuscule, un chiffre, un caractère spécial.
const PASSWORD_PATTERN = /^(?=.*[A-Z])(?=.*\d)(?=.*[&*$#@+_]).{8,72}$/;

module.exports = { HttpError, isNonEmptyString, PASSWORD_PATTERN };
