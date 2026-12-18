const express = require('express');
const {
  addRubrique,
  getRubriques,
  upDateNameRubriques,
  upDatePositions,
} = require('../controllers/rubriquesControllers');

const router = express.Router();

router.post('/', addRubrique);
router.get('/', getRubriques);
router.put('/newname/:id', upDateNameRubriques);
router.put('/', upDatePositions);

module.exports = router;
