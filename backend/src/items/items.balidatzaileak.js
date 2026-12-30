import { body, param, query } from 'express-validator';
import balidatu from '../middleware/balidatu.js';

export const BILAKETA_EREMUAK = ['izena', 'generoa', 'id'];
export const ORDENA_EREMUAK = ['izena', 'data', 'puntuazioa'];

// GET /api/items?q=&eremua=&generoa=&minPuntuazioa=&ordena=&dir=&limit=&orria=
export const bilatuArauak = [
  query('q')
    .optional()
    .isString().withMessage('q testua izan behar da')
    .trim()
    .isLength({ max: 100 }).withMessage('q eremuak gehienez 100 karaktere izan ditzake'),
  query('eremua')
    .optional()
    .isIn(BILAKETA_EREMUAK).withMessage(`eremua hauetako bat izan behar da: ${BILAKETA_EREMUAK.join(', ')}`),
  query('generoa')
    .optional()
    .isString().withMessage('generoa testua izan behar da')
    .trim()
    .isLength({ min: 1, max: 50 }).withMessage('generoa eremuak 1 eta 50 karaktere artean izan behar ditu'),
  query('minPuntuazioa')
    .optional()
    .isFloat({ min: 0, max: 10 }).withMessage('minPuntuazioa 0 eta 10 arteko zenbakia izan behar da')
    .toFloat(),
  query('ordena')
    .optional()
    .isIn(ORDENA_EREMUAK).withMessage(`ordena hauetako bat izan behar da: ${ORDENA_EREMUAK.join(', ')}`),
  query('dir')
    .optional()
    .isIn(['asc', 'desc']).withMessage('dir asc edo desc izan behar da'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 500 }).withMessage('limit 1 eta 500 arteko zenbaki osoa izan behar da')
    .toInt(),
  query('orria')
    .optional()
    .isInt({ min: 1 }).withMessage('orria 1 edo handiagoa den zenbaki osoa izan behar da')
    .toInt(),
  balidatu
];

// GET /api/items/:id — MongoDBko _id-a edo APIaren apiId-a onartzen ditu
export const idArauak = [
  param('id')
    .trim()
    .isLength({ min: 1, max: 50 }).withMessage('id-ak 1 eta 50 karaktere artean izan behar ditu')
    .matches(/^[\w-]+$/).withMessage('id-ak letrak, zenbakiak, _ eta - soilik izan ditzake'),
  balidatu
];

// --- 5. milestonea: katalogoaren kudeaketa (POST, PUT, PATCH) ---

// multipart/form-data-n generoak testu gisa iristen dira ("Drama, Comedia") edo eremu
// errepikatu gisa (array). JSONean array bat. Hemen beti array batera bihurtzen dira.
function prestatuGeneroak(req, res, next) {
  const balioa = req.body?.generoak;
  if (balioa === undefined) return next();
  const zerrenda = Array.isArray(balioa) ? balioa : String(balioa).split(',');
  req.body.generoak = zerrenda.map((g) => String(g).trim()).filter(Boolean);
  next();
}

// osoa=true (POST, PUT): izena derrigorrezkoa. osoa=false (PATCH): eremu guztiak aukerakoak.
// apiId eta irudia ez daude hemen: zerbitzariak esleitzen ditu (matchedData-k ez ditu pasatzen).
function idatziArauak(osoa) {
  const izena = body('izena');
  return [
    prestatuGeneroak,
    (osoa ? izena.exists({ values: 'falsy' }).withMessage('izena derrigorrezkoa da').bail() : izena.optional())
      .isString().withMessage('izena testua izan behar da')
      .trim()
      .isLength({ min: 1, max: 200 }).withMessage('izena eremuak 1 eta 200 karaktere artean izan behar ditu'),
    body('generoak')
      .optional()
      .isArray({ max: 20 }).withMessage('generoak: gehienez 20'),
    body('generoak.*')
      .isLength({ min: 1, max: 50 }).withMessage('genero bakoitzak 1 eta 50 karaktere artean izan behar ditu'),
    body('data')
      .optional()
      .isString().withMessage('data testua izan behar da')
      .trim()
      .matches(/^(-|\d{4}(-\d{2}(-\d{2})?)?)?$/).withMessage('data UUUU-HH-EE formatuan izan behar da')
      .customSanitizer((d) => d || '-'),
    body('puntuazioa')
      .optional()
      .custom((p) => p === null || String(p).trim() === '' || (Number.isFinite(Number(p)) && Number(p) >= 0 && Number(p) <= 10))
      .withMessage('puntuazioa 0 eta 10 arteko zenbakia izan behar da (edo hutsik)')
      .customSanitizer((p) => (p === null || String(p).trim() === '' ? null : Number(p))),
    body('sinopsia')
      .optional()
      .isString().withMessage('sinopsia testua izan behar da')
      .trim()
      .isLength({ max: 2000 }).withMessage('sinopsia eremuak gehienez 2000 karaktere izan ditzake'),
    // Irudia ordezkatu gabe kentzeko (PUT/PATCH)
    body('irudiaKendu')
      .optional()
      .isBoolean().withMessage('irudiaKendu true edo false izan behar da')
      .toBoolean(),
    balidatu
  ];
}

export const sortuArauak = idatziArauak(true);
export const ordezkatuArauak = idatziArauak(true);
export const eguneratuArauak = idatziArauak(false);
