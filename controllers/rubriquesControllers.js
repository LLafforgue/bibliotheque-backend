const mongoose = require('mongoose');
const Rubrique = require('../models/rubriques');
const { HttpError, isNonEmptyString } = require('../lib/http');

const MAX_POSITIONS = 1000;

exports.addRubrique = async (req, res) => {
  const { name } = req.body || {};
  if (!isNonEmptyString(name, 100)) {
    throw new HttpError(400, "Champ 'name' manquant");
  }
  const user = req.user._id;

  try {
    const rub = await Rubrique.create({
      name,
      user,
      position: (await Rubrique.countDocuments({ user })) + 1,
      liens: [],
    });
    res.status(200).json({ result: true, data: rub });
  } catch (err) {
    if (err.code === 11000) throw new HttpError(409, `La rubrique '${name.trim()}' existe déjà`);
    throw err;
  }
};

exports.getRubriques = async (req, res) => {
  const rubriques = await Rubrique.aggregate([
    { $match: { user: req.user._id } },
    { $sort: { position: 1 } },
    {
      $lookup: {
        from: 'liens',
        localField: 'liens',
        foreignField: '_id',
        as: 'liens',
      },
    },
    { $addFields: { number: { $size: '$liens' } } },
    { $project: { __v: 0, 'liens.__v': 0 } },
  ]);
  res.status(200).json({ result: true, data: rubriques });
};

exports.upDateNameRubriques = async (req, res) => {
  const { id } = req.params;
  const { name } = req.body || {};
  if (!mongoose.isValidObjectId(id)) {
    throw new HttpError(400, 'ID de rubrique invalide');
  }
  if (!isNonEmptyString(name, 100)) {
    throw new HttpError(400, "Champ 'name' manquant");
  }

  try {
    const rub = await Rubrique.findOneAndUpdate(
      { _id: id, user: req.user._id },
      { $set: { name: name.trim() } },
      { returnDocument: 'after', runValidators: true }
    );
    if (!rub) throw new HttpError(404, 'Rubrique inexistante');
    res.status(200).json({ result: true, data: rub });
  } catch (err) {
    if (err.code === 11000) throw new HttpError(409, `La rubrique '${name.trim()}' existe déjà`);
    throw err;
  }
};

// Reçoit [{ _id, position }, …] et met à jour l'ordre des rubriques
exports.upDatePositions = async (req, res) => {
  const { data } = req.body || {};
  if (!Array.isArray(data) || data.length === 0) {
    throw new HttpError(400, "Le champ 'data' doit être un tableau [{ _id, position }]");
  }
  if (data.length > MAX_POSITIONS) {
    throw new HttpError(413, `Trop de données envoyées. La limite est fixée à ${MAX_POSITIONS} éléments.`);
  }
  const valide = data.every(
    (el) => el && mongoose.isValidObjectId(el._id) && Number.isInteger(el.position)
  );
  if (!valide) {
    throw new HttpError(400, 'Chaque élément doit avoir un _id valide et une position entière');
  }

  const user = req.user._id;
  const { matchedCount } = await Rubrique.bulkWrite(
    data.map(({ _id, position }) => ({
      updateOne: { filter: { user, _id }, update: { $set: { position } } },
    }))
  );

  if (matchedCount !== data.length) {
    return res.status(404).json({
      result: false,
      error: `${data.length - matchedCount} rubrique(s) sur ${data.length} introuvable(s)`,
    });
  }
  res.status(200).json({ result: true, data: 'Toutes les données ont bien été modifiées' });
};
