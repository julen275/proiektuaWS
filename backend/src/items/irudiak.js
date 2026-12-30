import crypto from 'node:crypto';
import fsp from 'node:fs/promises';
import path from 'node:path';
import multer from 'multer';
import config from '../config/index.js';
import ApiErrorea from '../utils/ApiErrorea.js';

// 5. milestonea: administratzaileak igotzen dituen irudiak.
// Katalogoko gainerako irudien karpeta berean gordetzen dira (backend/public/images),
// beraz /images/... bidetik zerbitzatzen dira eta Dockerren `images` bolumenean irauten dute.

export const IRUDI_MAX_TAMAINA = 2 * 1024 * 1024; // 2 MB
const URL_AURRIZKIA = '/images/';

// Onartutako motak: MIME mota → luzapena. Luzapena guk jartzen dugu, ez erabiltzaileak.
const MOTAK = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp'
};

// Fitxategiaren lehen byteak ("magic numbers"): Content-Type-a bezeroak aldatu dezake,
// beraz edukia ere egiaztatzen da benetan irudi bat dela ziurtatzeko.
const SINADURAK = {
  'image/jpeg': (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/png': (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  'image/webp': (b) => b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP'
};

const biltegia = multer.diskStorage({
  destination: config.bideak.irudiak,
  // Izen bakarra eta aurreikusezina: ez da jatorrizko izena erabiltzen (path traversal, talkak)
  filename: (req, file, cb) => {
    cb(null, `admin-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${MOTAK[file.mimetype]}`);
  }
});

const multerIgoera = multer({
  storage: biltegia,
  limits: { fileSize: IRUDI_MAX_TAMAINA, files: 1, fields: 20 },
  fileFilter: (req, file, cb) => {
    if (MOTAK[file.mimetype]) return cb(null, true);
    cb(ApiErrorea.baliogabea('Irudiak JPG, PNG edo WEBP formatuan egon behar du', [
      { eremua: 'irudia', kokapena: 'body', mezua: `Mota ez onartua: ${file.mimetype}` }
    ]));
  }
});

// `irudia` eremuko fitxategi bakarra jasotzen du (multipart/form-data). JSON eskaerak
// aldatu gabe pasatzen dira. Igo ondoren, fitxategiaren edukia egiaztatzen da.
export function igoIrudia(req, res, next) {
  multerIgoera.single('irudia')(req, res, async (errorea) => {
    if (errorea) return next(errorea);
    if (!req.file) return next();
    try {
      const fitxategia = await fsp.open(req.file.path, 'r');
      const buffer = Buffer.alloc(12);
      try { await fitxategia.read(buffer, 0, 12, 0); } finally { await fitxategia.close(); }
      if (!SINADURAK[req.file.mimetype](buffer)) {
        throw ApiErrorea.baliogabea('Fitxategiaren edukia ez dator bat irudi-motarekin', [
          { eremua: 'irudia', kokapena: 'body', mezua: 'Fitxategia ez da baliozko irudi bat' }
        ]);
      }
      req.file.url = URL_AURRIZKIA + req.file.filename;
      next();
    } catch (e) {
      next(e);
    }
  });
}

// URL publikoa (/images/izena.jpg) → diskoko bidea. Irudien karpetatik kanpoko
// biderik ez da inoiz itzultzen (adib. '/images/../../.env').
function diskokoBidea(url) {
  if (typeof url !== 'string' || !url.startsWith(URL_AURRIZKIA)) return null;
  const izena = path.basename(url);
  if (!izena || izena !== url.slice(URL_AURRIZKIA.length)) return null;
  return path.join(config.bideak.irudiak, izena);
}

// Irudi bat diskotik ezabatzen du. Huts egiten badu, ez du errorerik jaurtitzen:
// datu-basea da egiaren iturria, eta fitxategi umezurtz bat kaltegabea da (log-ean geratzen da).
export async function ezabatuIrudia(url) {
  const bidea = diskokoBidea(url);
  if (!bidea) return false;
  try {
    await fsp.unlink(bidea);
    return true;
  } catch (errorea) {
    if (errorea.code !== 'ENOENT') console.error(`Ezin izan da ${url} irudia ezabatu:`, errorea.message);
    return false;
  }
}

// Errore-middleware-a: eskaerak huts egiten badu (balidazioa, 404, 409...), igotako fitxategia
// ezabatzen da, diskoan irudi umezurtzik ez geratzeko. Gero errorea aurrera pasatzen da.
export async function garbituIgoera(err, req, res, next) {
  if (req.file?.path) await fsp.unlink(req.file.path).catch(() => {});
  next(err);
}
