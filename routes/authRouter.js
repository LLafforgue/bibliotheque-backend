const express = require('express');
const { checkToken } = require('../middlewares/auth');
const { authLimiter, mailLimiter } = require('../middlewares/rateLimit');
const users = require('../controllers/usersControllers');

const router = express.Router();

// Utilisateur connecté
router.get('/', checkToken, users.me);

router.post('/users/register', authLimiter, users.register);
router.post('/users/login', authLimiter, users.login);

// Mot de passe oublié : envoie un lien à usage unique
router.post('/forgotPassword', mailLimiter, users.forgotPassword);

// Nouveau mot de passe : { token, password } dans le corps.
// L'ancienne forme PUT /users/:token reste acceptée pour ne pas casser le front.
router.put('/users/reset-password', authLimiter, users.resetPassword);
router.put('/users/:token', authLimiter, users.resetPassword);

module.exports = router;
