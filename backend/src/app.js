import path from 'node:path';
import express from 'express';
import session from 'express-session';
import MongoStore from 'connect-mongo';
import authBideak from './auth/auth.bideak.js';
import usersBideak from './users/users.bideak.js';
import bildumaBideak from './bilduma/bilduma.bideak.js';
import { kargatuErabiltzailea, apiSaioa, orriSaioa, adminBaimena } from './middleware/autentifikazioa.js';
import { arrakasta } from './utils/erantzuna.js';
import config from './config/index.js';
import erregistroa from './middleware/erregistroa.js';
import { bideaEzAurkitua, erroreKudeatzailea } from './middleware/erroreak.js';
import itemsBideak from './items/items.bideak.js';

const app = express();

app.disable('x-powered-by');
app.set('view engine', 'ejs');
app.set('views', path.join(import.meta.dirname, 'views'));

app.use(erregistroa);
app.use(express.json());
app.use('/images', express.static(config.bideak.irudiak, { maxAge: '7d' }));
app.use(express.urlencoded({ extended: false }));

app.use(session({
  secret: config.saioSekretua,
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({ mongoUrl: config.mongoUri }),
  cookie: { httpOnly: true, sameSite: 'lax', maxAge: 24 * 60 * 60 * 1000 }
}));
app.use(kargatuErabiltzailea);
app.use(authBideak);

app.use('/api', apiSaioa);
app.get('/api/ni', (req, res) => arrakasta(res, { name: req.user.name, role: req.user.role }));
app.use('/api/bilduma', bildumaBideak);
app.use('/api/users', adminBaimena, usersBideak);
app.use('/api/items', itemsBideak);
app.use('/api', bideaEzAurkitua);

app.use('/admin', orriSaioa, adminBaimena);
app.get(['/admin', '/admin/users'], (req, res) => res.render('admin'));
app.get('/admin/items', (req, res) => res.render('adminItems'));
app.get(['/', '/index.html'], orriSaioa);
app.use(express.static(config.bideak.frontend));

app.use(bideaEzAurkitua);
app.use(erroreKudeatzailea);

export default app;