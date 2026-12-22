import express from 'express';
import config from './config/index.js';
import erregistroa from './middleware/erregistroa.js';
import { bideaEzAurkitua, erroreKudeatzailea } from './middleware/erroreak.js';
import itemsBideak from './items/items.bideak.js';

// Express aplikazioaren konfigurazioa. Zerbitzaria server.js-k abiarazten du
// (0. urratsa, 2. puntua: B aukera), testetan app hau zuzenean erabili ahal izateko.
const app = express();

app.disable('x-powered-by');

app.use(erregistroa);
app.use(express.json());

// Katalogoaren irudiak (publikoak). fallthrough: existitzen ez den irudiak 404 JSON bat jasotzen du.
app.use('/images', express.static(config.bideak.irudiak, { maxAge: '7d' }));

// REST APIa
app.use('/api/items', itemsBideak);
app.use('/api', bideaEzAurkitua);

// Front-enda (A aukera): Expressek zerbitzatzen du, jatorri berean, CORSik gabe
app.use(express.static(config.bideak.frontend));

app.use(bideaEzAurkitua);
app.use(erroreKudeatzailea);

export default app;
