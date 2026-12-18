const mongoose = require('mongoose');
const config = require('../config');
const Lien = require('../models/liens');
const Rubrique = require('../models/rubriques');
const { checkUrl } = require('../lib/url');
const { fetchPage } = require('../lib/fetchPage');
const { pageInfo } = require('../lib/pageInfo');
const { HttpError, isNonEmptyString } = require('../lib/http');

const MAX_LIENS_PAR_REQUETE = 20;
const CONCURRENCE = 5;

const asStringArray = (value, max) =>
  Array.isArray(value) ? value.filter((v) => isNonEmptyString(v, max)).map((v) => v.trim()) : [];

// Exécute `worker` sur chaque élément, au plus `limit` à la fois.
async function mapWithLimit(items, limit, worker) {
  const results = new Array(items.length);
  let next = 0;
  async function run() {
    while (next < items.length) {
      const i = next++;
      results[i] = await worker(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return results;
}

async function traiterLien(lien, user) {
  const href = typeof lien?.href === 'string' ? lien.href.trim() : '';
  const check = checkUrl(href, config.allowedTlds);
  if (!check.ok) {
    // URL refusée AVANT tout appel réseau (protection SSRF)
    return { error: true, href, message: `URL refusée : ${check.reason}` };
  }

  let info = { video: false, favicon: null };
  try {
    const { html, finalUrl } = await fetchPage(check.url.href);
    info = pageInfo(html, finalUrl);
  } catch (err) {
    // La page est inaccessible : on enregistre quand même le lien, sans vidéo ni favicon.
    console.warn(`Analyse impossible pour ${href} : ${err.message}`);
  }

  try {
    const saved = await Lien.create({
      href,
      description: isNonEmptyString(lien.description) ? lien.description : '',
      motsClefs: asStringArray(lien.motsClefs, 50),
      user,
      video: info.video,
      favicon: info.favicon,
    });
    return { saved, salles: asStringArray(lien.salles, 100) };
  } catch (err) {
    const message = err.code === 11000 ? 'Lien déjà enregistré' : err.message;
    return { error: true, href, message };
  }
}

// Ajouter un ou plusieurs liens, et les ranger dans leurs rubriques ("salles")
exports.ajoutLiens = async (req, res) => {
  const { data } = req.body || {};
  if (!Array.isArray(data) || data.length === 0) {
    throw new HttpError(400, "Le champ 'data' doit être un tableau de liens");
  }
  if (data.length > MAX_LIENS_PAR_REQUETE) {
    throw new HttpError(413, `${MAX_LIENS_PAR_REQUETE} liens maximum par requête`);
  }

  const user = req.user._id;
  const resultats = await mapWithLimit(data, CONCURRENCE, (lien) => traiterLien(lien, user));

  const liensSauvegardes = resultats.filter((r) => !r.error);
  const erreurs = resultats.filter((r) => r.error);

  // Regroupe les _id des liens par rubrique
  const liensParSalle = new Map();
  for (const { saved, salles } of liensSauvegardes) {
    for (const salle of salles) {
      if (!liensParSalle.has(salle)) liensParSalle.set(salle, []);
      liensParSalle.get(salle).push(saved._id);
    }
  }

  if (liensParSalle.size > 0) {
    // Les rubriques créées à la volée sont placées à la fin.
    const base = await Rubrique.countDocuments({ user });
    const operations = [...liensParSalle].map(([salle, lienIds], i) => ({
      updateOne: {
        filter: { name: salle, user },
        update: {
          $addToSet: { liens: { $each: lienIds } },
          $setOnInsert: { position: base + i + 1 },
        },
        upsert: true,
      },
    }));
    await Rubrique.bulkWrite(operations);
  }

  res.status(200).json({
    result: true,
    data: {
      liensSauvegardes: liensSauvegardes.length,
      erreurs: erreurs.length,
      sallesMisesAJour: liensParSalle.size,
    },
    erreurs,
    message: 'Liens traités',
  });
};

// Inverse le statut favori d'un lien
exports.favoris = async (req, res) => {
  const { lienId } = req.params;
  if (!mongoose.isValidObjectId(lienId)) {
    throw new HttpError(400, 'ID de lien invalide');
  }

  const lien = await Lien.findOneAndUpdate(
    { user: req.user._id, _id: lienId },
    [{ $set: { favoris: { $not: ['$favoris'] } } }],
    { returnDocument: 'after', updatePipeline: true, projection: { favoris: 1 } }
  );
  if (!lien) {
    throw new HttpError(404, 'Lien non trouvé');
  }

  res.json({ result: true, data: { matched: true, modified: true, favoris: lien.favoris } });
};

// Récupérer l'ensemble des liens favoris d'un utilisateur (tableau vide si aucun)
exports.allFavoris = async (req, res) => {
  const fav = await Lien.find({ user: req.user._id, favoris: true }).sort({ createdAt: -1 });
  res.json({ result: true, data: fav });
};
