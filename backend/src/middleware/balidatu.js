import { validationResult } from 'express-validator';
import ApiErrorea from '../utils/ApiErrorea.js';

// 2. middleware-a: express-validator-en arauen ondoren jartzen da. Errorerik badago,
// 400 errore bat sortzen du xehetasunekin, eta errore-middleware-ak erantzuten du.
export default function balidatu(req, res, next) {
  const erroreak = validationResult(req);
  if (erroreak.isEmpty()) return next();

  const xehetasunak = erroreak.array().map((e) => ({
    eremua: e.path,
    kokapena: e.location,
    mezua: e.msg,
    balioa: e.value
  }));

  next(ApiErrorea.baliogabea('Datu baliogabeak', xehetasunak));
}
