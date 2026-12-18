const express = require('express');
const { ajoutLiens, favoris, allFavoris } = require('../controllers/liensControllers');

const router = express.Router();

// Ajouter un ou plusieurs liens
router.post('/', ajoutLiens);

// Inverser le statut favori d'un lien
router.put('/favoris/:lienId', favoris);

// Récupérer l'ensemble des liens favoris de l'utilisateur
router.get('/favoris', allFavoris);

module.exports = router;
