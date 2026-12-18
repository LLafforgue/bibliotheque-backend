// Tests d'intégration : nécessitent un MongoDB local (docker run -p 27017:27017 mongo:8)
// ou MONGODB_URI_TEST. Ils sont ignorés si aucune base n'est joignable.
require('../test-utils/setup');
const test = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const mongoose = require('mongoose');

const app = require('../app');
const { connect } = require('../models/db');
const PasswordReset = require('../models/passwordResets');
const { createResetToken } = require('../lib/tokens');

let dbOk = true;
test.before(async () => {
  try {
    await connect();
    await mongoose.connection.dropDatabase();
    await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
  } catch {
    dbOk = false;
  }
});
test.after(() => mongoose.disconnect());

const user = { username: 'ludo', firstname: 'Ludovic', email: 'Ludo@Exemple.fr', password: 'Motdepasse1#' };
let token;

test('inscription : jeton utilisable et pas de hash renvoyé', async (t) => {
  if (!dbOk) return t.skip('MongoDB indisponible');
  const res = await request(app).post('/auth/users/register').send(user).expect(201);
  assert.equal(res.body.data.password, undefined);
  assert.equal(res.body.data.email, 'ludo@exemple.fr');
  const me = await request(app).get('/auth').set('Authorization', `Bearer ${res.body.token}`).expect(200);
  assert.equal(me.body.data.username, 'ludo');
  assert.equal(me.body.data.password, undefined);
});

test('inscription en double : 409', async (t) => {
  if (!dbOk) return t.skip('MongoDB indisponible');
  await request(app).post('/auth/users/register').send({ ...user, email: 'ludo@exemple.fr' }).expect(409);
});

test('connexion : ok, sans hash ; mauvais mot de passe : 401 ; injection : 400', async (t) => {
  if (!dbOk) return t.skip('MongoDB indisponible');
  const res = await request(app).post('/auth/users/login').send({ email: user.email, password: user.password }).expect(200);
  assert.equal(res.body.data.password, undefined);
  token = res.body.token;
  await request(app).post('/auth/users/login').send({ email: user.email, password: 'faux' }).expect(401);
  await request(app).post('/auth/users/login').send({ email: { $ne: null }, password: user.password }).expect(400);
  await request(app).post('/auth/users/login').send({}).expect(400);
});

test('jeton absent ou invalide : 401', async (t) => {
  if (!dbOk) return t.skip('MongoDB indisponible');
  await request(app).get('/rubriques').expect(401);
  await request(app).get('/rubriques').set('Authorization', 'Bearer nimportequoi').expect(401);
});

test('le jeton d’accès ne permet pas de changer le mot de passe', async (t) => {
  if (!dbOk) return t.skip('MongoDB indisponible');
  await request(app).put(`/auth/users/${token}`).send({ password: 'Nouveau1#pass' }).expect(400);
});

test('mot de passe oublié : même réponse que le compte existe ou non', async (t) => {
  if (!dbOk) return t.skip('MongoDB indisponible');
  const a = await request(app).post('/auth/forgotPassword').send({ email: user.email }).expect(200);
  const b = await request(app).post('/auth/forgotPassword').send({ email: 'inconnu@exemple.fr' }).expect(200);
  assert.deepEqual(a.body, b.body);
  assert.equal(await PasswordReset.countDocuments(), 1);
});

test('réinitialisation : jeton à usage unique', async (t) => {
  if (!dbOk) return t.skip('MongoDB indisponible');
  const me = await request(app).get('/auth').set('Authorization', `Bearer ${token}`);
  const { token: reset, tokenHash } = createResetToken();
  await PasswordReset.create({ user: me.body.data._id, tokenHash, expiresAt: new Date(Date.now() + 60000) });

  await request(app).put('/auth/users/reset-password').send({ token: reset, password: 'Nouveau1#pass' }).expect(200);
  await request(app).put('/auth/users/reset-password').send({ token: reset, password: 'Autre1#pass' }).expect(400);
  await request(app).post('/auth/users/login').send({ email: user.email, password: 'Nouveau1#pass' }).expect(200);
});

test('rubriques : création, doublon, renommage, positions', async (t) => {
  if (!dbOk) return t.skip('MongoDB indisponible');
  const auth = { Authorization: `Bearer ${token}` };
  const a = await request(app).post('/rubriques').set(auth).send({ name: 'Cuisine' }).expect(200);
  const b = await request(app).post('/rubriques').set(auth).send({ name: 'Sport' }).expect(200);
  await request(app).post('/rubriques').set(auth).send({ name: 'Cuisine' }).expect(409);
  await request(app).post('/rubriques').set(auth).send({}).expect(400);
  await request(app).put(`/rubriques/newname/${a.body.data._id}`).set(auth).send({ name: 'Recettes' }).expect(200);
  await request(app).put('/rubriques/newname/pasunid').set(auth).send({ name: 'X' }).expect(400);

  await request(app).put('/rubriques').set(auth)
    .send({ data: [{ _id: a.body.data._id, position: 2 }, { _id: b.body.data._id, position: 1 }] })
    .expect(200);
  await request(app).put('/rubriques').set(auth).send({}).expect(400);
  const list = await request(app).get('/rubriques').set(auth).expect(200);
  assert.deepEqual(list.body.data.map((r) => r.name), ['Sport', 'Recettes']);
});

test('liens : URL interne refusée sans appel réseau, favoris', async (t) => {
  if (!dbOk) return t.skip('MongoDB indisponible');
  const auth = { Authorization: `Bearer ${token}` };
  const res = await request(app).post('/liens').set(auth).send({
    data: [
      { href: 'http://169.254.169.254/latest/meta-data/a.com', salles: ['Sport'] },
      { href: 'https://site-de-test.invalid.fr/page', salles: ['Nouvelle'] },
    ],
  }).expect(200);
  assert.equal(res.body.data.erreurs, 1);
  assert.equal(res.body.data.liensSauvegardes, 1);
  assert.equal(res.body.data.sallesMisesAJour, 1);

  await request(app).post('/liens').set(auth).send({ data: 'x' }).expect(400);

  const empty = await request(app).get('/liens/favoris').set(auth).expect(200);
  assert.deepEqual(empty.body.data, []);

  const rubs = await request(app).get('/rubriques').set(auth);
  const nouvelle = rubs.body.data.find((r) => r.name === 'Nouvelle');
  assert.equal(nouvelle.position, 3);
  const lienId = nouvelle.liens[0]._id;

  const fav = await request(app).put(`/liens/favoris/${lienId}`).set(auth).expect(200);
  assert.equal(fav.body.data.favoris, true);
  const favs = await request(app).get('/liens/favoris').set(auth).expect(200);
  assert.equal(favs.body.data.length, 1);
  await request(app).put('/liens/favoris/pasunid').set(auth).expect(400);
});
