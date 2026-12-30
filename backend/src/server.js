import config from './config/index.js';
import { konektatuDatuBasera, deskonektatuDatuBasetik } from './config/db.js';
import sortuHasierakoAdmina from './users/adminHasierakoa.js';
import app from './app.js';
import { garbituUmezurtzak } from './items/items.kontrolatzailea.js';

async function abiarazi() {
  await konektatuDatuBasera(config.mongoUri);
  await sortuHasierakoAdmina();
  await garbituUmezurtzak();

  const zerbitzaria = app.listen(config.portua, () => {
    console.log(`Zerbitzaria martxan: http://localhost:${config.portua} (${config.ingurunea})`);
  });

  // docker compose stop / Ctrl+C: konexioak txukun itxi
  const itzali = (seinalea) => {
    console.log(`${seinalea} jasota: zerbitzaria ixten...`);
    zerbitzaria.close(async () => {
      await deskonektatuDatuBasetik();
      process.exit(0);
    });
  };
  process.on('SIGINT', itzali);
  process.on('SIGTERM', itzali);
}

abiarazi().catch((errorea) => {
  console.error('Ezin izan da zerbitzaria abiarazi:', errorea.message);
  process.exit(1);
});
