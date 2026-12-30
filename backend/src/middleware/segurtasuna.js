import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import config from '../config/index.js';
import ApiErrorea from '../utils/ApiErrorea.js';
import { arrakasta } from '../utils/erantzuna.js';

// 6. milestonea: HTTP segurtasun-goiburuak, eskaera-mugak (brute-force eta API babesa)
// eta zerbitzariaren osasun-kontrola (/api/health).

// EJS ikuspegiek, Swagger UI-k eta HTTP lokaleko Docker edukiontziek ondo funtziona dezaten
// egokitutako Content-Security-Policy (upgrade-insecure-requests gabe, HTTP ez apurtzeko).
export const segurtasunGoiburuak = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'blob:'],
      upgradeInsecureRequests: null
    }
  },
  crossOriginEmbedderPolicy: false
});

// Indar gordinaren (brute-force) aurkako muga /login eta /register bideetan.
// skipSuccessfulRequests: saio-haste zuzenek ez dute muga agortzen; huts egindakoek bai.
export const saioMuga = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: config.segurtasuna.loginMaxSaiakerak,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  handler: (req, res, next) => {
    const mezua = 'Saiakera gehiegi. Itxaron minutu batzuk berriro saiatu aurretik.';
    if (req.accepts(['html', 'json']) === 'json') {
      return next(new ApiErrorea(429, 'TOO_MANY_REQUESTS', mezua));
    }
    const ikuspegia = req.path === '/register' ? 'register' : 'login';
    return res.status(429).render(ikuspegia, { erroreak: [mezua], mezua: '', balioak: req.body ?? {} });
  }
});

// REST APIaren babes orokorra eskaera masiboen aurka (/api/*).
export const apiMuga = rateLimit({
  windowMs: 60 * 1000,
  limit: config.segurtasuna.apiMaxMinutuko,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res, next) =>
    next(new ApiErrorea(429, 'TOO_MANY_REQUESTS', 'Eskaera gehiegi denbora gutxian. Saiatu berriro geroago.'))
});

// GET /api/health: saiorik gabe atzigarria, Docker healthcheck-ak erabiltzeko.
export async function osasunBidea(req, res, next) {
  try {
    if (mongoose.connection.readyState !== 1) {
      throw new Error('MongoDB ez dago konektatuta');
    }
    await mongoose.connection.db.admin().ping();
    return arrakasta(res, {
      egoera: 'ok',
      datuBasea: 'konektatuta',
      iraupenaSeg: Math.floor(process.uptime())
    }, 'Zerbitzaria prest');
  } catch {
    return next(new ApiErrorea(503, 'SERVICE_UNAVAILABLE', 'Datu-basea ez dago erabilgarri'));
  }
}
