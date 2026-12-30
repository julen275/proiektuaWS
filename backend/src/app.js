import path from 'node:path';
import express from 'express';
import session from 'express-session';
import MongoStore from 'connect-mongo';
import swaggerUi from 'swagger-ui-express';
import authBideak from './auth/auth.bideak.js';
import usersBideak from './users/users.bideak.js';
import bildumaBideak from './bilduma/bilduma.bideak.js';
import estatistikakBideak from './estatistikak/estatistikak.bideak.js';
import openapiDokumentua from './docs/openapi.js';
import { kargatuErabiltzailea, apiSaioa, orriSaioa, adminBaimena } from './middleware/autentifikazioa.js';
import { segurtasunGoiburuak, apiMuga, osasunBidea } from './middleware/segurtasuna.js';
import { arrakasta } from './utils/erantzuna.js';
import config from './config/index.js';
import erregistroa from './middleware/erregistroa.js';
import { bideaEzAurkitua, erroreKudeatzailea } from './middleware/erroreak.js';
import itemsBideak from './items/items.bideak.js';

// Express aplikazioaren konfigurazioa. Zerbitzaria server.js-k abiarazten du
// (0. urratsa, 2. puntua: B aukera), testetan app hau zuzenean erabili ahal izateko.
const app = express();

app.disable('x-powered-by');
if (config.ingurunea === 'production') app.set('trust proxy', 1);
app.set('view engine', 'ejs');
app.set('views', path.join(import.meta.dirname, 'views'));

app.use(segurtasunGoiburuak);
app.use(erregistroa);
app.use(express.json());

// Katalogoaren irudiak (publikoak). fallthrough: existitzen ez den irudiak 404 JSON bat jasotzen du.
app.use('/images', express.static(config.bideak.irudiak, { maxAge: '7d' }));

app.use(express.urlencoded({ extended: false }));
// Saioak MongoDBn gordetzen dira. sameSite=lax: beste gune batetik datorren POSTak ez du cookiea bidaltzen
app.use(session({
  secret: config.saioSekretua,
  resave: false,
  saveUninitialized: false,
  store: config.ingurunea === 'test' ? undefined : MongoStore.create({ mongoUrl: config.mongoUri }),
  cookie: { httpOnly: true, sameSite: 'lax', maxAge: 24 * 60 * 60 * 1000 }
}));
app.use(kargatuErabiltzailea);
app.use(authBideak);

// Osasun-egoera (publikoa, Docker healthcheck-erako) eta OpenAPI dokumentazioa (6. milestonea)
app.get('/api/health', osasunBidea);
app.get('/api-docs.json', apiSaioa, (req, res) => res.json(openapiDokumentua));
app.use('/api-docs', orriSaioa, swaggerUi.serve, swaggerUi.setup(openapiDokumentua, {
  customSiteTitle: 'bildumakWS — API Dokumentazioa'
}));

// REST APIa: dena saioaren eta eskaera-mugaren atzean
app.use('/api', apiMuga, apiSaioa);
app.get('/api/ni', (req, res) => arrakasta(res, { name: req.user.name, role: req.user.role }));
app.use('/api/estatistikak', estatistikakBideak);
app.use('/api/bilduma', bildumaBideak);
app.use('/api/users', adminBaimena, usersBideak);
app.use('/api/items', itemsBideak);
app.use('/api', bideaEzAurkitua);

// Front-enda (A aukera): Expressek zerbitzatzen du, jatorri berean, CORSik gabe
app.use('/admin', orriSaioa, adminBaimena);
app.get(['/admin', '/admin/users'], (req, res) => res.render('admin'));
app.get('/admin/items', (req, res) => res.render('adminItems'));
app.get(['/', '/index.html'], orriSaioa);
app.use(express.static(config.bideak.frontend));

app.use(bideaEzAurkitua);
app.use(erroreKudeatzailea);

export default app;
