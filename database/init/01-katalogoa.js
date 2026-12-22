// MongoDB-ren hasieratze-scripta (Docker). mongo irudiak /docker-entrypoint-initdb.d-ko
// fitxategiak mongosh-ekin exekutatzen ditu, mongo-data bolumena LEHEN ALDIZ sortzen denean
// bakarrik. Katalogoa database/data/items.json-etik kargatzen du (/seed-data-n muntatua).
//
// Seed-scriptaren baliokidea da (database/seed.js), baina Node edukiontzirik gabe.
// Alternatiba: `npm run seed` exekutatu argitaratutako portuaren aurka
// (MONGODB_URI=mongodb://localhost:27017/katalogoa).

const fs = require('fs');

const DATU_BASEA = process.env.MONGO_INITDB_DATABASE || 'katalogoa';
const FITXATEGIA = '/seed-data/items.json';

const katalogoa = db.getSiblingDB(DATU_BASEA);
const elementuak = JSON.parse(fs.readFileSync(FITXATEGIA, 'utf8'));

if (!Array.isArray(elementuak) || elementuak.length === 0) {
  throw new Error(`${FITXATEGIA} hutsik dago edo ez da array bat`);
}

// Item ereduko indize bakarra (apiId): katalogoak ez du elementu errepikaturik izango
katalogoa.items.createIndex({ apiId: 1 }, { unique: true });

const orain = new Date();
const eragiketak = elementuak
  .filter((e) => e && e.apiId !== undefined && e.apiId !== null && e.izena)
  .map((e) => ({
    updateOne: {
      filter: { apiId: String(e.apiId) },
      update: {
        $set: {
          apiId: String(e.apiId),
          izena: String(e.izena).trim(),
          irudia: e.irudia ?? null,
          generoak: Array.isArray(e.generoak) ? e.generoak : [],
          data: e.data ?? '-',
          puntuazioa: typeof e.puntuazioa === 'number' ? e.puntuazioa : null,
          sinopsia: typeof e.sinopsia === 'string' ? e.sinopsia.trim() : '',
          updatedAt: orain
        },
        $setOnInsert: { createdAt: orain, __v: 0 }
      },
      upsert: true
    }
  }));

const emaitza = katalogoa.items.bulkWrite(eragiketak, { ordered: false });
print(`Katalogoa kargatuta "${DATU_BASEA}" datu-basean: ${emaitza.upsertedCount} berri, ${katalogoa.items.countDocuments()} guztira.`);
