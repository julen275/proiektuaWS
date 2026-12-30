import User from './User.js';
import config from '../config/index.js';

// Abiaraztean: admin bat ere ez badago, .env-eko kredentzialekin sortu
export default async function sortuHasierakoAdmina() {
  await User.init(); // indize bakarra prest
  if (await User.exists({ role: 'admin' })) return;
  const { email, pasahitza } = config.admin;
  if (!email || !pasahitza) {
    throw new Error('Ez dago administratzailerik: zehaztu ADMIN_EMAIL eta ADMIN_PASSWORD .env fitxategian.');
  }
  if (await User.exists({ email: email.toLowerCase() })) {
    throw new Error(`${email} erabiltzaile arrunt batena da: aukeratu beste ADMIN_EMAIL bat.`);
  }
  await User.create({ name: 'Admin', lastName: 'Admin', email, role: 'admin',
    password: await User.hashPasahitza(pasahitza) });
  console.log(`Hasierako administratzailea sortuta: ${email}`);
}
