import 'dotenv/config';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import User from '../backend/src/users/User.js';
import UserItem from '../backend/src/bilduma/UserItem.js';
import Item from '../backend/src/items/Item.js';

const fitxategiBidea = fileURLToPath(import.meta.url);
const karpetaBidea = path.dirname(fitxategiBidea);
const datuFitxategia = path.join(karpetaBidea, 'data', 'items.json');

function eraikiDokumentuDatuak(elementua) {
  return {
    apiId: elementua?.apiId !== undefined && elementua?.apiId !== null ? String(elementua.apiId) : '',
    izena: typeof elementua?.izena === 'string' ? elementua.izena.trim() : '',
    irudia: elementua?.irudia ?? null,
    generoak: Array.isArray(elementua?.generoak) ? elementua.generoak : [],
    data: elementua?.data ?? '-',
    puntuazioa: typeof elementua?.puntuazioa === 'number' ? elementua.puntuazioa : null,
    sinopsia: typeof elementua?.sinopsia === 'string' ? elementua.sinopsia.trim() : ''
  };
}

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

    const eragiketak = [];
    let balidatuGabeBaztertuak = 0;

    for (const elementua of elementuak) {
      const dokumentuDatuak = eraikiDokumentuDatuak(elementua);
      const instantzia = new Item(dokumentuDatuak);

      // Item.js-ko eskema eta balidazioak (required, minlength, maxlength, min, max, motak) egiaztatzen ditu
      await instantzia.validate();

      if (!instantzia.apiId || !instantzia.izena) {
        balidatuGabeBaztertuak++;
        continue;
      }

      eragiketak.push({
        updateOne: {
          filter: { apiId: instantzia.apiId },
          update: {
            $set: {
              apiId: instantzia.apiId,
              izena: instantzia.izena,
              irudia: instantzia.irudia,
              generoak: instantzia.generoak,
              data: instantzia.data,
              puntuazioa: instantzia.puntuazioa,
              sinopsia: instantzia.sinopsia
            }
          },
          upsert: true
        }
      });
    }

    if (eragiketak.length === 0) {
      throw new Error('Ez dago balidazioa gainditu duen elementurik kargatzeko.');
    }

    await Item.syncIndexes();
    const emaitza = await Item.bulkWrite(eragiketak, { ordered: false });
    // Adibideko erabiltzaileak eta bildumak (berriz exekutatuta ez du bikoizten)
    await Promise.all([User.syncIndexes(), UserItem.syncIndexes()]);
    const itemak = await Item.find().limit(5);
    const password = await User.hashPasahitza('Pasahitza123');
    for (const [i, name] of ['Ane', 'Jon'].entries()) {
      const email = `${name.toLowerCase()}@adibidea.eus`;
      const user = await User.findOneAndUpdate({ email },
        { $setOnInsert: { name, lastName: 'Adibidea', email, password, role: 'user' } },
        { upsert: true, returnDocument: 'after' });
      for (const item of itemak.slice(i, i + 3)) {
        await UserItem.updateOne({ user: user._id, item: item._id },
          { $setOnInsert: { rating: 4, comment: 'Adibidea', dateSaved: new Date() } }, { upsert: true });
      }
    }

    const guztiraDatubasean = await Item.countDocuments();

    console.log('Seed prozesua ondo amaitu da!');
    console.log(`- Balidatutako elementuak: ${eragiketak.length}`);
    console.log(`- Baztertutako elementuak: ${balidatuGabeBaztertuak}`);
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