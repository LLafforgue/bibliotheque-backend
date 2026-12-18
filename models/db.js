const mongoose = require('mongoose');
const config = require('../config');

// Refuse les opérateurs MongoDB ($ne, $gt…) venant des entrées utilisateur.
mongoose.set('sanitizeFilter', true);
mongoose.set('strictQuery', true);

// En serverless (Vercel), le module peut être réutilisé entre deux appels :
// on garde la promesse de connexion pour ne se connecter qu'une fois par instance.
const cached = global.__mongooseConnection || (global.__mongooseConnection = { promise: null });

function connect() {
  if (!cached.promise) {
    cached.promise = mongoose
      .connect(config.mongoUri, {
        maxPoolSize: 5,
        serverSelectionTimeoutMS: 10000,
        // En production, les index sont créés par `npm run db:indexes`.
        autoIndex: !config.isProduction,
      })
      .catch((err) => {
        cached.promise = null; // on retentera au prochain appel
        throw err;
      });
  }
  return cached.promise;
}

module.exports = { connect, mongoose };
