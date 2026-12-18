// Variables d'environnement pour les tests (avant tout require de config.js)
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET_TEST || 'secret-de-test-suffisamment-long-0123456789';
process.env.ALLOWED_TLDS = 'fr,com,org';
process.env.MONGODB_URI = process.env.MONGODB_URI_TEST || 'mongodb://127.0.0.1:27017/biblio_test';
