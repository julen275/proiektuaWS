import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

// Konfigurazio zentralizatua (0. urratseko erabakia, 4. puntua: B aukera).
// Ingurune-aldagaiak kargatu, balidatu eta balio lehenetsiak ematen ditu,
// eta config objektu bakar bat esportatzen du. Gainerako kodeak ez du process.env irakurtzen.

const karpetaBidea = path.dirname(fileURLToPath(import.meta.url));
const proiektuErroa = path.resolve(karpetaBidea, '..', '..', '..');

// .env proiektuaren erroan dago. Dockerren ez dago fitxategirik: aldagaiak
// docker-compose.yml-k ematen ditu, eta dotenv-ek ez ditu gainidazten.
dotenv.config({ path: path.join(proiektuErroa, '.env'), quiet: true });

function zenbakiOsoa(izena, lehenetsia) {
  const balioa = process.env[izena];
  if (balioa === undefined || balioa === '') return lehenetsia;
  const zenbakia = Number(balioa);
  if (!Number.isInteger(zenbakia) || zenbakia <= 0) {
    throw new Error(`${izena} ingurune-aldagaiak zenbaki oso positiboa izan behar du (orain: "${balioa}").`);
  }
  return zenbakia;
}

function derrigorrezkoa(izena) {
  const balioa = process.env[izena];
  if (!balioa) {
    throw new Error(`${izena} ingurune-aldagaia falta da. Zehaztu .env fitxategian (ikus .env.example).`);
  }
  return balioa;
}

const config = Object.freeze({
  ingurunea: process.env.NODE_ENV || 'development',
  portua: zenbakiOsoa('PORT', 3000),
  mongoUri: derrigorrezkoa('MONGODB_URI'),
  saioSekretua: derrigorrezkoa('SESSION_SECRET'),
  admin: Object.freeze({ email: process.env.ADMIN_EMAIL, pasahitza: process.env.ADMIN_PASSWORD }),
  segurtasuna: Object.freeze({
    loginMaxSaiakerak: zenbakiOsoa('LOGIN_RATE_LIMIT', 10),
    apiMaxMinutuko: zenbakiOsoa('API_RATE_LIMIT', 300)
  }),
  bideak: Object.freeze({
    frontend: path.join(proiektuErroa, 'frontend'),
    irudiak: path.join(proiektuErroa, 'backend', 'public', 'images')
  })
});

export default config;
