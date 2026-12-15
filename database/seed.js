import 'dotenv/config';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import Item from '../backend/src/items/Item.js';

const fitxategiBidea = fileURLToPath(import.meta.url);
const karpetaBidea = path.dirname(fitxategiBidea);
const datuFitxategia = path.join(karpetaBidea, 'data', 'items.json');

async function abiaraziSeed() {
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri) {
    throw new Error('Ez da MONGODB_URI ingurune-aldagaia aurkitu (.env fitxategian zehaztu behar da).');
  }

  console.log('2. urratsa abian: MongoDBra konektatzen...');
  await mongoose.connect(mongoUri);

  try {
    const jsonEdukia = await fsp.readFile(datuFitxategia, 'utf-8');
    const elementuak = JSON.parse(jsonEdukia);

    if (!Array.isArray(elementuak) || elementuak.length === 0) {
      throw new Error('items.json fitxategia hutsik dago edo ez da array baliozko bat.');
    }

    const eragiketak = elementuak
      .filter((elementua) => elementua && elementua.apiId && elementua.izena)
      .map((elementua) => ({
        updateOne: {
          filter: { apiId: String(elementua.apiId) },
          update: {
            $set: {
              apiId: String(elementua.apiId),
              izena: String(elementua.izena).trim(),
              irudia: elementua.irudia ?? null,
              generoak: Array.isArray(elementua.generoak) ? elementua.generoak : [],
              data: elementua.data ?? '-',
              puntuazioa: typeof elementua.puntuazioa === 'number' ? elementua.puntuazioa : null,
              sinopsia: elementua.sinopsia ?? ''
            }
          },
          upsert: true
        }
      }));

    await Item.syncIndexes();
    const emaitza = await Item.bulkWrite(eragiketak, { ordered: false });
    const guztiraDatubasean = await Item.countDocuments();

    console.log('Seed prozesua ondo amaitu da!');
    console.log(`- Dokumentu berriak (upserted): ${emaitza.upsertedCount}`);
    console.log(`- Eguneratutako dokumentuak (modified): ${emaitza.modifiedCount}`);
    console.log(`- Guztira "items" bilduman: ${guztiraDatubasean}`);
  } finally {
    await mongoose.disconnect();
    console.log('MongoDB konexioa itxita.');
  }
}

abiaraziSeed().catch((errorea) => {
  console.error('Errorea seed prozesuan:', errorea.message);
  process.exit(1);
});