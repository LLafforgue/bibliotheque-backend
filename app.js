const config = require('./config');

const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const logger = require('morgan');

const { connect, mongoose } = require('./models/db');
const { checkToken } = require('./middlewares/auth');
const { notFound, errorHandler } = require('./middlewares/errorHandler');
const authRouter = require('./routes/authRouter');
const liensRouter = require('./routes/liens');
const rubriquesRouter = require('./routes/rubriques');

const app = express();

// Derrière le proxy de Vercel : nécessaire pour connaître l'IP réelle (rate limit).
app.set('trust proxy', 1);

app.use(helmet());
if (config.corsOrigins.length === 0) {
  console.warn('[config] CORS_ORIGIN non défini : toutes les origines sont acceptées.');
  app.use(cors());
} else {
  app.use(cors({ origin: config.corsOrigins }));
}
if (process.env.NODE_ENV !== 'test') {
  app.use(logger(config.isProduction ? 'combined' : 'dev'));
}
app.use(express.json({ limit: '100kb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Healthcheck : répond 200 si l'API et la base sont joignables.
app.get('/health', async (req, res) => {
  try {
    await connect();
    await mongoose.connection.db.admin().ping();
    res.json({ result: true, db: 'up' });
  } catch {
    res.status(503).json({ result: false, db: 'down' });
  }
});

// Aucune requête n'est traitée avant que la base soit connectée.
app.use(async (req, res, next) => {
  await connect();
  next();
});

app.use('/auth', authRouter);
app.use('/liens', checkToken, liensRouter);
app.use('/rubriques', checkToken, rubriquesRouter);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
