// Configuration centralisée : dotenv est chargé une seule fois ici,
// et l'application refuse de démarrer si une variable obligatoire manque.
require('dotenv').config({ quiet: true });

const isProduction = process.env.NODE_ENV === 'production';

function required(name, fallbackName) {
  const value = process.env[name] ?? (fallbackName && process.env[fallbackName]);
  if (!value) {
    throw new Error(`Variable d'environnement manquante : ${name}`);
  }
  return value;
}

function list(value) {
  return (value || '')
    .split(',')
    .map((v) => v.trim().toLowerCase().replace(/^\./, ''))
    .filter(Boolean);
}

const jwtSecret = required('JWT_SECRET');
if (jwtSecret.length < 32) {
  const message = 'JWT_SECRET doit faire au moins 32 caractères (openssl rand -base64 32).';
  if (isProduction) throw new Error(message);
  console.warn(`[config] ${message}`);
}

const config = {
  isProduction,
  port: process.env.PORT || '3001',
  // MONGODB_URI est le nom injecté par l'intégration Vercel / Atlas ;
  // CONNECTION_STRING est conservé pour compatibilité.
  mongoUri: required('MONGODB_URI', 'CONNECTION_STRING'),
  jwtSecret,
  accessTokenTtl: process.env.ACCESS_TOKEN_TTL || '12h',
  resetTokenTtlMinutes: Number(process.env.RESET_TOKEN_TTL_MINUTES) || 15,
  allowedTlds: list(required('ALLOWED_TLDS')),
  frontendUrl: (process.env.FRONTEND_URL || 'http://localhost:3000').replace(/\/$/, ''),
  corsOrigins: list(process.env.CORS_ORIGIN),
  mail: {
    host: process.env.MAIL_HOST || 'smtp.gmail.com',
    port: Number(process.env.MAIL_PORT) || 465,
    user: process.env.MAIL_ADDRESS || process.env.Mail_address,
    pass: process.env.MAIL_PASSWORD || process.env.Mail_Password,
  },
};

if (config.allowedTlds.length === 0) {
  throw new Error('ALLOWED_TLDS doit contenir au moins un domaine (ex : fr,com,org).');
}

module.exports = config;
