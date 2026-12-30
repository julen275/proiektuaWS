import mongoose from 'mongoose';
import ApiErrorea from '../utils/ApiErrorea.js';

export function bideaEzAurkitua(req, res, next) {
  next(ApiErrorea.ezAurkitua(`Ez da bidea aurkitu: ${req.method} ${req.originalUrl}`));
}

// eslint-disable-next-line no-unused-vars
export function erroreKudeatzailea(err, req, res, next) {
  let errorea = err;

  if (!(errorea instanceof ApiErrorea)) {
    if (err.code === 11000) {
      errorea = new ApiErrorea(409, 'CONFLICT', 'Lehendik existitzen da');
    } else if (err instanceof mongoose.Error.CastError || err instanceof mongoose.Error.ValidationError) {
      errorea = ApiErrorea.baliogabea(err.message);
    } else if (err.type === 'entity.parse.failed') {
      errorea = ApiErrorea.baliogabea('Eskaeraren JSONa ez da baliozkoa');
    } else {
      console.error(err);
      errorea = new ApiErrorea(500, 'INTERNAL_ERROR', 'Zerbitzariaren barne-errorea');
    }
  }

  if (res.headersSent) return next(err);

  const gorputza = { code: errorea.kodea, message: errorea.message };
  if (errorea.xehetasunak !== undefined) gorputza.details = errorea.xehetasunak;

  res.status(errorea.egoera).json({ success: false, error: gorputza });
}