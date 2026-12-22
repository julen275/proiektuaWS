import mongoose from 'mongoose';
import { matchedData } from 'express-validator';
import Item from './Item.js';
import ApiErrorea from '../utils/ApiErrorea.js';
import { arrakasta } from '../utils/erantzuna.js';

// Bilaketa-eremua (URLan) → MongoDBko eremua
const BILAKETA_EREMUA = { izena: 'izena', generoa: 'generoak', id: 'apiId' };
const ORDENA_EREMUA = { izena: 'izena', data: 'data', puntuazioa: 'puntuazioa' };

function ihesRegex(testua) {
  return testua.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function eraikiIragazkia({ q, eremua = 'izena', generoa, minPuntuazioa }) {
  const iragazkia = {};

  if (q) {
    const mongoEremua = BILAKETA_EREMUA[eremua];
    iragazkia[mongoEremua] = eremua === 'id'
      ? q
      : { $regex: ihesRegex(q), $options: 'i' };
  }

  if (generoa) {
    // Bilaketa-eremuko generoarekin batera erabil daiteke: biak bete behar dira
    iragazkia.$and = [{ generoak: { $regex: `^${ihesRegex(generoa)}$`, $options: 'i' } }];
  }

  if (minPuntuazioa !== undefined) {
    iragazkia.puntuazioa = { $gte: minPuntuazioa };
  }

  return iragazkia;
}

// GET /api/items
export async function bilatuItemak(req, res) {
  const parametroak = matchedData(req, { locations: ['query'] });
  const iragazkia = eraikiIragazkia(parametroak);

  const ordenaEremua = ORDENA_EREMUA[parametroak.ordena] ?? 'izena';
  const norabidea = parametroak.dir === 'desc' ? -1 : 1;

  // Orrikatzea aukerakoa da: limit gabe, emaitza guztiak itzultzen dira
  let kontsulta = Item.find(iragazkia)
    .sort({ [ordenaEremua]: norabidea, _id: 1 })
    .collation({ locale: 'es', strength: 1 })
    .lean();

  if (parametroak.limit) {
    const orria = parametroak.orria ?? 1;
    kontsulta = kontsulta.skip((orria - 1) * parametroak.limit).limit(parametroak.limit);
  }

  const itemak = await kontsulta;
  const mezua = itemak.length === 0
    ? 'Ez da emaitzarik aurkitu'
    : `Bilaketa eginda: ${itemak.length} elementu`;

  return arrakasta(res, itemak, mezua);
}

// GET /api/items/:id — 24 karaktere hamaseitarreko id-a bada, _id gisa bilatzen da;
// bestela, apiId gisa (adibidez, TMDBko IDa: /api/items/603).
export async function lortuItema(req, res) {
  const { id } = req.params;

  const itema = /^[a-f\d]{24}$/i.test(id) && mongoose.isValidObjectId(id)
    ? await Item.findById(id).lean()
    : await Item.findOne({ apiId: id }).lean();

  if (!itema) {
    throw ApiErrorea.ezAurkitua(`Ez da ${id} id-a duen elementurik aurkitu`);
  }

  return arrakasta(res, itema, 'Elementua aurkituta');
}
