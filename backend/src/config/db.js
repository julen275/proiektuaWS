import mongoose from 'mongoose';

const SAIAKERAK = 5;
const ITXARONALDIA_MS = 3000;

const itxaron = (ms) => new Promise((ebatzi) => setTimeout(ebatzi, ms));

function ezkutatuKredentzialak(uri) {
  return uri.replace(/\/\/([^@/]+)@/, '//***@');
}

mongoose.connection.on('connected', () => console.log('MongoDB konektatuta.'));
mongoose.connection.on('disconnected', () => console.warn('MongoDB deskonektatuta.'));
mongoose.connection.on('error', (errorea) => console.error('MongoDB errorea:', errorea.message));

// Konexioa saiakera batzuekin: Dockerren MongoDB-ren edukiontziak segundo batzuk
// behar ditu prest egoteko (lehen abiaraztean hasierako datuak kargatzen ditu).
export async function konektatuDatuBasera(uri) {
  for (let saiakera = 1; saiakera <= SAIAKERAK; saiakera++) {
    try {
      console.log(`MongoDBra konektatzen (${saiakera}/${SAIAKERAK}): ${ezkutatuKredentzialak(uri)}`);
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
      return mongoose.connection;
    } catch (errorea) {
      console.error(`Ezin izan da MongoDBra konektatu: ${errorea.message}`);
      // Kredentzial okerrekin ez du merezi berriro saiatzea
      const kredentzialOkerrak = errorea.code === 18 || /auth/i.test(errorea.message);
      if (kredentzialOkerrak) {
        throw new Error(`Autentifikazioak huts egin du: egiaztatu MONGODB_URI-ko erabiltzailea eta pasahitza (${errorea.message})`);
      }
      if (saiakera === SAIAKERAK) throw errorea;
      await itxaron(ITXARONALDIA_MS);
    }
  }
}

export async function deskonektatuDatuBasetik() {
  await mongoose.disconnect();
}
