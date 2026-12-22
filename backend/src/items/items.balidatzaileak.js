import { param, query } from 'express-validator';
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
