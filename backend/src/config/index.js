import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const karpetaBidea = path.dirname(fileURLToPath(import.meta.url));
const proiektuErroa = path.resolve(karpetaBidea, '..', '..', '..');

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
  bideak: Object.freeze({
    frontend: path.join(proiektuErroa, 'frontend'),
    irudiak: path.join(proiektuErroa, 'backend', 'public', 'images')
  })
});

export default config;