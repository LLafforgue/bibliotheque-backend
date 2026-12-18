// Crée / met à jour les index MongoDB définis dans les schémas.
// À lancer une fois par environnement, puis à chaque modification d'index :
//   npm run db:indexes
const { connect, mongoose } = require('../models/db');
const models = [
  require('../models/users'),
  require('../models/liens'),
  require('../models/rubriques'),
  require('../models/passwordResets'),
];

(async () => {
  await connect();
  for (const model of models) {
    const dropped = await model.syncIndexes();
    const indexes = Object.keys(await model.collection.indexInformation());
    console.log(`${model.collection.collectionName} : ${indexes.join(', ')}` +
      (dropped.length ? ` (supprimés : ${dropped.join(', ')})` : ''));
  }
  await mongoose.disconnect();
})().catch(async (err) => {
  console.error(err);
  await mongoose.disconnect();
  process.exit(1);
});
