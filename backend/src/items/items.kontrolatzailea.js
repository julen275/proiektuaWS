import mongoose from 'mongoose';
import { matchedData } from 'express-validator';
import Item from './Item.js';
import UserItem from '../bilduma/UserItem.js';
import { ezabatuIrudia } from './irudiak.js';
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

// --- 5. milestonea: katalogoaren kudeaketa (administratzaileak soilik) ---

// Eremu editagarrien balio lehenetsiak (Item ereduarenak). PUT-ek bidali ez diren eremuak hauekin ordezkatzen ditu.
const LEHENETSIAK = Object.freeze({ generoak: [], data: '-', puntuazioa: null, sinopsia: '' });

// GET /:id-ren irizpide bera: _id-a edo apiId-a
async function bilatuEdo404(id) {
  const itema = /^[a-f\d]{24}$/i.test(id) && mongoose.isValidObjectId(id)
    ? await Item.findById(id)
    : await Item.findOne({ apiId: id });
  if (!itema) throw ApiErrorea.ezAurkitua(`Ez da ${id} id-a duen elementurik aurkitu`);
  return itema;
}

// POST /api/items (multipart/form-data edo JSON)
// apiId: "admin-<ObjectId>". Aurrizkiak TMDBko IDekin (zenbakiak) talka ezinezkoa egiten du,
// eta ObjectId-a bakarra da (dokumentuaren _id bera). Indize bakarrak bermatzen du azkenean.
export async function sortuItema(req, res) {
  const { irudiaKendu, ...datuak } = matchedData(req, { locations: ['body'] });
  const _id = new mongoose.Types.ObjectId();
  const itema = await Item.create({
    ...LEHENETSIAK,
    ...datuak,
    _id,
    apiId: `admin-${_id}`,
    irudia: req.file?.url ?? null
  });
  return arrakasta(res, itema, 'Elementua sortuta', 201);
}

// PUT eta PATCH-en logika komuna.
//  - PUT (osoa): elementuaren datu guztiak ordezkatzen ditu; bidali ez diren eremuak balio lehenetsira.
//  - PATCH: bidalitako eremuak soilik aldatzen ditu.
// Bietan, irudia aparteko fitxategia da: fitxategi berria badator ordezkatu egiten da,
// irudiaKendu=true bada kendu, eta bestela bere horretan geratzen da.
async function eguneratu(req, res, osoa) {
  const itema = await bilatuEdo404(req.params.id);
  const { irudiaKendu, ...datuak } = matchedData(req, { locations: ['body'] });
  const aurrekoIrudia = itema.irudia;

  itema.set(osoa ? { ...LEHENETSIAK, ...datuak } : datuak);
  if (req.file) itema.irudia = req.file.url;
  else if (irudiaKendu) itema.irudia = null;

  await itema.save();

  // Aurreko irudia datu-basea eguneratu ONDOREN ezabatzen da: save()-ek huts egiten badu,
  // elementuak bere irudi zaharra mantentzen du (eta igotako berria garbituIgoera-k ezabatzen du).
  if (aurrekoIrudia && aurrekoIrudia !== itema.irudia) await ezabatuIrudia(aurrekoIrudia);

  return arrakasta(res, itema, osoa ? 'Elementua ordezkatuta' : 'Elementua eguneratuta');
}

// PUT /api/items/:id
export const ordezkatuItema = (req, res) => eguneratu(req, res, true);
// PATCH /api/items/:id
export const eguneratuItema = (req, res) => eguneratu(req, res, false);

// DELETE /api/items/:id — kaskadako ezabaketa:
//  1. Elementua katalogotik (ondoren ezin da bildumetara gehitu).
//  2. Elementu hori duten UserItem guztiak (erabiltzaile guztien bildumetatik).
//  3. Irudia diskotik.
// MongoDB-ren Docker edukiontzia standalone da (transakziorik gabe), beraz ordena honek
// bermatzen du erdizka huts eginez gero ez dela daturik galtzen: 2. urratsak huts egiten badu,
// UserItem umezurtzak geratzen dira, bildumek ezkutatzen dituzte (item === null) eta
// garbituUmezurtzak()-ek ezabatzen ditu zerbitzaria abiaraztean. 3.ak huts egiten badu,
// fitxategi soil bat geratzen da (log-ean jasota).
export async function ezabatuItema(req, res) {
  const itema = await bilatuEdo404(req.params.id);
  await itema.deleteOne();
  const { deletedCount } = await UserItem.deleteMany({ item: itema._id });
  const irudiaEzabatuta = await ezabatuIrudia(itema.irudia);
  return arrakasta(res, { _id: itema._id, apiId: itema.apiId, bildumetatikKenduak: deletedCount, irudiaEzabatuta },
    `Elementua ezabatuta (${deletedCount} bildumatik kenduta)`);
}

// GET /api/items/:id/iruzkinak — 6. milestonea: komunitatearen balorazioak eta iruzkinak.
// Erabiltzaileen izena soilik erakusten da (ez posta elektronikoa ez _id-a, pribatutasunagatik).
export async function lortuItemIruzkinak(req, res) {
  const itema = await bilatuEdo404(req.params.id);

  const [laburpena, zerrenda] = await Promise.all([
    UserItem.aggregate([
      { $match: { item: itema._id } },
      {
        $group: {
          _id: null,
          gordetzeak: { $sum: 1 },
          baloratuak: { $sum: { $cond: [{ $ne: ['$rating', null] }, 1, 0] } },
          batezbestekoa: { $avg: '$rating' }
        }
      }
    ]),
    UserItem.find({ item: itema._id })
      .sort({ dateSaved: -1 })
      .limit(20)
      .populate('user', 'name')
      .lean()
  ]);

  const estat = laburpena[0] ?? { gordetzeak: 0, baloratuak: 0, batezbestekoa: null };
  const batezbestekoa = estat.batezbestekoa !== null && estat.batezbestekoa !== undefined
    ? Math.round(estat.batezbestekoa * 10) / 10
    : null;

  const iruzkinak = zerrenda.map((u) => ({
    erabiltzailea: u.user?.name ?? 'Erabiltzailea',
    rating: u.rating ?? null,
    comment: u.comment ?? '',
    dateSaved: u.dateSaved
  }));

  return arrakasta(res, {
    itemId: itema._id,
    apiId: itema.apiId,
    gordetzeak: estat.gordetzeak,
    baloratuak: estat.baloratuak,
    batezbestekoa,
    iruzkinak
  }, 'Komunitatearen balorazioak lortuta');
}

// Abiaraztean: existitzen ez den elementu bati lotutako UserItem-ak ezabatzen ditu
// (kaskadako ezabaketa bat erdizka geratu bada).
export async function garbituUmezurtzak() {
  const idak = await Item.distinct('_id');
  const { deletedCount } = await UserItem.deleteMany({ item: { $nin: idak } });
  if (deletedCount > 0) console.log(`${deletedCount} UserItem umezurtz ezabatuta.`);
}
