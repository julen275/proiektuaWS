import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import dotenv from 'dotenv';
import mongoose from 'mongoose';

// 6. milestonea: REST APIaren integrazio-test automatizatuak (node:test, kanpoko liburutegirik gabe).
// Datu-base isolatu bat erabiltzen du (*_test), benetako katalogoa ez ukitzeko.

dotenv.config({ path: path.resolve(import.meta.dirname, '..', '..', '.env'), quiet: true });

function eraikiTestUri(oinarria) {
  const lehenetsia = 'mongodb://localhost:27017/katalogoa_test';
  if (process.env.MONGODB_TEST_URI) return process.env.MONGODB_TEST_URI;
  if (!oinarria) return lehenetsia;
  if (/\/([^/?]+)(\?|$)/.test(oinarria)) {
    return oinarria.replace(/\/([^/?]+)(\?|$)/, (_, izena, amaiera) =>
      `/${izena.endsWith('_test') ? izena : `${izena}_test`}${amaiera}`);
  }
  return `${oinarria.replace(/\/$/, '')}/katalogoa_test`;
}

process.env.NODE_ENV = 'test';
process.env.SESSION_SECRET ||= 'test-saio-sekretua-12345';
process.env.LOGIN_RATE_LIMIT = '3';
process.env.MONGODB_URI = eraikiTestUri(process.env.MONGODB_URI);

const [{ default: app }, { default: Item }, { default: User }, { default: UserItem }] = await Promise.all([
  import('../src/app.js'),
  import('../src/items/Item.js'),
  import('../src/users/User.js'),
  import('../src/bilduma/UserItem.js')
]);

// 1x1 PNG baliozkoa (irudien igoera eta magic-bytes balidazioa probatzeko)
const PNG_1X1 = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
  0x89, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9c, 0x63, 0xf8, 0xcf, 0xc0, 0xf0,
  0x1f, 0x00, 0x05, 0x00, 0x01, 0xff, 0x89, 0x99, 0x3d, 0x1d, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45,
  0x4e, 0x44, 0xae, 0x42, 0x60, 0x82
]);

// Saio-cookiea automatikoki gordetzen duen HTTP bezero arina
function sortuBezeroa(oinarria) {
  let cookie = '';
  return async function eskatu(bidea, { method = 'GET', json, form, formData, headers = {} } = {}) {
    const goiburuak = { ...headers };
    if (cookie) goiburuak.Cookie = cookie;
    let body;
    if (json !== undefined) {
      goiburuak['Content-Type'] = 'application/json';
      body = JSON.stringify(json);
    } else if (form !== undefined) {
      goiburuak['Content-Type'] = 'application/x-www-form-urlencoded';
      body = new URLSearchParams(form).toString();
    } else if (formData !== undefined) {
      body = formData;
    }

    const r = await fetch(`${oinarria}${bidea}`, { method, headers: goiburuak, body, redirect: 'manual' });
    const setCookie = r.headers.getSetCookie?.()[0] ?? r.headers.get('set-cookie');
    if (setCookie) cookie = setCookie.split(';')[0];

    const testua = await r.text();
    let datuak = null;
    try { datuak = JSON.parse(testua); } catch { /* HTML erantzuna */ }
    return { status: r.status, headers: r.headers, body: datuak, text: testua };
  };
}

describe('bildumakWS REST API — Integrazio-testak', () => {
  let zerbitzaria;
  let oinarria;
  let matrixItem;

  before(async () => {
    await mongoose.connect(process.env.MONGODB_URI);
    await mongoose.connection.dropDatabase();
    await Promise.all([Item.syncIndexes(), User.syncIndexes(), UserItem.syncIndexes()]);

    matrixItem = await Item.create({
      apiId: '603',
      izena: 'Matrix',
      generoak: ['Ciencia ficción', 'Acción'],
      data: '1999-03-31',
      puntuazioa: 8.7,
      sinopsia: 'Errealitate simulatua.'
    });
    await Item.create({
      apiId: '550',
      izena: 'El club de la lucha',
      generoak: ['Drama'],
      data: '1999-10-15',
      puntuazioa: 8.4
    });

    await User.create({
      name: 'Admin',
      lastName: 'Test',
      email: 'admin@test.eus',
      password: await User.hashPasahitza('AdminPasahitza1'),
      role: 'admin'
    });

    await new Promise((ebatzi) => {
      zerbitzaria = app.listen(0, () => {
        oinarria = `http://127.0.0.1:${zerbitzaria.address().port}`;
        ebatzi();
      });
    });
  });

  after(async () => {
    if (zerbitzaria) await new Promise((ebatzi) => zerbitzaria.close(ebatzi));
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
  });

  it('GET /api/health publikoa da eta Helmet segurtasun-goiburuak itzultzen ditu', async () => {
    const anon = sortuBezeroa(oinarria);
    const r = await anon('/api/health');
    assert.equal(r.status, 200);
    assert.equal(r.body.success, true);
    assert.equal(r.body.data.egoera, 'ok');
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  });

  it('Saiorik gabe /api/* bideek 401 UNAUTHORIZED itzultzen dute', async () => {
    const anon = sortuBezeroa(oinarria);
    const r = await anon('/api/items');
    assert.equal(r.status, 401);
    assert.equal(r.body.error.code, 'UNAUTHORIZED');
  });

  it('Erregistroa, saioa, katalogoaren bilaketa eta bilduma pertsonalaren isolamendua', async () => {
    const ane = sortuBezeroa(oinarria);
    const jon = sortuBezeroa(oinarria);

    // Erregistratu bi erabiltzaile
    const reg1 = await ane('/register', {
      method: 'POST',
      form: { name: 'Ane', lastName: 'Proba', email: 'ane@test.eus', password: 'Pasahitza123' }
    });
    assert.equal(reg1.status, 302);

    const reg2 = await jon('/register', {
      method: 'POST',
      form: { name: 'Jon', lastName: 'Proba', email: 'jon@test.eus', password: 'Pasahitza123' }
    });
    assert.equal(reg2.status, 302);

    const ni = await ane('/api/ni');
    assert.equal(ni.status, 200);
    assert.equal(ni.body.data.name, 'Ane');
    assert.equal(ni.body.data.role, 'user');

    // Katalogoan bilatu
    const bilaketa = await ane('/api/items?q=matrix&minPuntuazioa=8');
    assert.equal(bilaketa.status, 200);
    assert.equal(bilaketa.body.data.length, 1);
    assert.equal(bilaketa.body.data[0].apiId, '603');

    // Anek filma bere bilduman gordetzen du
    const gorde = await ane('/api/bilduma', {
      method: 'POST',
      json: { itemId: String(matrixItem._id), rating: 5, comment: 'Bikaina!' }
    });
    assert.equal(gorde.status, 201);
    const userItemId = gorde.body.data._id;

    // Errepikatzean 409 CONFLICT
    const bikoiztua = await ane('/api/bilduma', {
      method: 'POST',
      json: { itemId: String(matrixItem._id), rating: 4 }
    });
    assert.equal(bikoiztua.status, 409);

    // Jonek ezin du Aneren sarrera ukitu (404)
    const lapurreta = await jon(`/api/bilduma/${userItemId}`, { method: 'DELETE' });
    assert.equal(lapurreta.status, 404);

    // Erabiltzaile arruntak ezin du administraziora edo katalogoaren idazketara sartu (403)
    assert.equal((await ane('/api/users')).status, 403);
    assert.equal((await ane('/api/items', { method: 'POST', json: { izena: 'Debekatua' } })).status, 403);
  });

  it('Komunitatearen iruzkinak, estatistika orokorrak eta OpenAPI espezifikazioa (6. milestonea)', async () => {
    const ane = sortuBezeroa(oinarria);
    await ane('/login', { method: 'POST', form: { email: 'ane@test.eus', password: 'Pasahitza123' } });

    const iruzkinak = await ane('/api/items/603/iruzkinak');
    assert.equal(iruzkinak.status, 200);
    assert.equal(iruzkinak.body.data.gordetzeak, 1);
    assert.equal(iruzkinak.body.data.batezbestekoa, 5);
    assert.equal(iruzkinak.body.data.iruzkinak[0].erabiltzailea, 'Ane');
    assert.equal(iruzkinak.body.data.iruzkinak[0].email, undefined); // pribatutasuna

    const estat = await ane('/api/estatistikak');
    assert.equal(estat.status, 200);
    assert.equal(estat.body.data.orokorra.katalogokoItemak, 2);
    assert.equal(estat.body.data.ezagunenak[0].izena, 'Matrix');

    const docs = await ane('/api-docs.json');
    assert.equal(docs.status, 200);
    assert.equal(docs.body.openapi, '3.0.3');
    assert.ok(docs.body.paths['/api/items/{id}/iruzkinak']);

    // Bilduma partekatzea: esteka sortu, saiorik gabe ikusi, desaktibatu -> 404
    const partekatu = await ane('/api/bilduma/partekatu', { method: 'POST' });
    assert.equal(partekatu.status, 200);
    const url = partekatu.body.data.url;
    assert.match(url, /^\/bilduma\/[a-f0-9]{32}$/);

    const anon = sortuBezeroa(oinarria);
    const publikoa = await anon(url);
    assert.equal(publikoa.status, 200);
    assert.match(publikoa.text, /Matrix/);
    assert.doesNotMatch(publikoa.text, /ane@test\.eus/);

    assert.equal((await ane('/api/bilduma/partekatu', { method: 'DELETE' })).status, 200);
    assert.equal((await anon(url)).status, 404);
  });

  it('Katalogoaren CRUD osoa, irudien balidazioa eta kaskadako ezabaketa (5. milestonea)', async () => {
    const admin = sortuBezeroa(oinarria);
    const ane = sortuBezeroa(oinarria);
    await admin('/login', { method: 'POST', form: { email: 'admin@test.eus', password: 'AdminPasahitza1' } });
    await ane('/login', { method: 'POST', form: { email: 'ane@test.eus', password: 'Pasahitza123' } });

    // 1. Irudi faltsua (testua .png gisa) baztertu behar da (magic bytes)
    const faltsua = new FormData();
    faltsua.set('izena', 'Irudi faltsua');
    faltsua.set('irudia', new Blob(['hau ez da png bat'], { type: 'image/png' }), 'faltsua.png');
    const rFaltsua = await admin('/api/items', { method: 'POST', formData: faltsua });
    assert.equal(rFaltsua.status, 400);

    // 2. POST baliozko PNG irudiarekin
    const berria = new FormData();
    berria.set('izena', ' Handia ');
    berria.set('generoak', 'Drama, Historia');
    berria.set('data', '2017-10-20');
    berria.set('puntuazioa', '7.5');
    berria.set('sinopsia', 'Altzoko erraldoia.');
    berria.set('irudia', new Blob([PNG_1X1], { type: 'image/png' }), 'handia.png');

    const sortua = await admin('/api/items', { method: 'POST', formData: berria });
    assert.equal(sortua.status, 201);
    assert.match(sortua.body.data.apiId, /^admin-[a-f0-9]{24}$/);
    assert.deepEqual(sortua.body.data.generoak, ['Drama', 'Historia']);
    const itemId = sortua.body.data._id;
    const lehenIrudia = sortua.body.data.irudia;
    assert.equal((await admin(lehenIrudia)).status, 200);

    // Anek bere bilduman gordetzen du kaskada probatzeko
    assert.equal((await ane('/api/bilduma', { method: 'POST', json: { itemId, rating: 4 } })).status, 201);

    // 3. PATCH: puntuazioa soilik aldatu, gainerako eremuak mantenduz
    const patch = await admin(`/api/items/${itemId}`, { method: 'PATCH', json: { puntuazioa: 8.1 } });
    assert.equal(patch.status, 200);
    assert.equal(patch.body.data.puntuazioa, 8.1);
    assert.equal(patch.body.data.sinopsia, 'Altzoko erraldoia.');

    // 4. PUT: ordezkapen osoa eta irudi berria (irudi zaharra ezabatu behar da)
    const putData = new FormData();
    putData.set('izena', 'Handia (Zuzendariaren bertsioa)');
    putData.set('irudia', new Blob([PNG_1X1], { type: 'image/png' }), 'handia2.png');
    const put = await admin(`/api/items/${itemId}`, { method: 'PUT', formData: putData });
    assert.equal(put.status, 200);
    assert.equal(put.body.data.sinopsia, '');
    assert.deepEqual(put.body.data.generoak, []);
    assert.equal((await admin(lehenIrudia)).status, 404);
    const bigarrenIrudia = put.body.data.irudia;
    assert.equal((await admin(bigarrenIrudia)).status, 200);

    // 5. DELETE: kaskadako ezabaketa (Item + UserItem + irudia)
    const ezabatua = await admin(`/api/items/${itemId}`, { method: 'DELETE' });
    assert.equal(ezabatua.status, 200);
    assert.equal(ezabatua.body.data.bildumetatikKenduak, 1);
    assert.equal((await admin(`/api/items/${itemId}`)).status, 404);
    assert.equal((await admin(bigarrenIrudia)).status, 404);
  });

  it('Brute-force babesa: huts egindako login saiakera gehiegik 429 itzultzen dute', async () => {
    const erasotzailea = sortuBezeroa(oinarria);
    for (let i = 0; i < 3; i++) {
      const r = await erasotzailea('/login', {
        method: 'POST',
        headers: { Accept: 'application/json' },
        form: { email: 'admin@test.eus', password: 'okerra' }
      });
      assert.equal(r.status, 401);
    }
    const blokeatua = await erasotzailea('/login', {
      method: 'POST',
      headers: { Accept: 'application/json' },
      form: { email: 'admin@test.eus', password: 'okerra' }
    });
    assert.equal(blokeatua.status, 429);
    assert.equal(blokeatua.body.error.code, 'TOO_MANY_REQUESTS');
  });
});
