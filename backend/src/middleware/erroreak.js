import mongoose from 'mongoose';
import multer from 'multer';
import ApiErrorea from '../utils/ApiErrorea.js';

// Existitzen ez diren bideak: 404 errore bat sortu eta errore-middleware-ari pasatu.
export function bideaEzAurkitua(req, res, next) {
  next(ApiErrorea.ezAurkitua(`Ez da bidea aurkitu: ${req.method} ${req.originalUrl}`));
}

// 3. middleware-a: errore-middleware zentralizatua (lau parametro). Errore guztiak
// formatu berarekin itzultzen ditu: { success: false, error: { code, message, details } }
// eslint-disable-next-line no-unused-vars
export function erroreKudeatzailea(err, req, res, next) {
  let errorea = err;

  if (!(errorea instanceof ApiErrorea)) {
    if (err.code === 11000) {
      errorea = new ApiErrorea(409, 'CONFLICT', 'Lehendik existitzen da');
    } else if (err instanceof multer.MulterError) {
      // Irudien igoera (5. milestonea): tamaina handiegia, eremu okerra...
      const mezuak = {
        LIMIT_FILE_SIZE: 'Irudiak gehienez 2 MB izan ditzake',
        LIMIT_UNEXPECTED_FILE: 'Irudi bakarra onartzen da, "irudia" eremuan',
        LIMIT_FILE_COUNT: 'Irudi bakarra onartzen da, "irudia" eremuan'
      };
      errorea = ApiErrorea.baliogabea(mezuak[err.code] ?? err.message,
        [{ eremua: err.field ?? 'irudia', kokapena: 'body', mezua: mezuak[err.code] ?? err.message }]);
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
