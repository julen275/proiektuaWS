import { Router } from 'express';
import {
  bilatuItemak, lortuItema, lortuItemIruzkinak, sortuItema, ordezkatuItema, eguneratuItema, ezabatuItema
} from './items.kontrolatzailea.js';
import {
  bilatuArauak, idArauak, sortuArauak, ordezkatuArauak, eguneratuArauak
} from './items.balidatzaileak.js';
import { igoIrudia, garbituIgoera } from './irudiak.js';
import { adminBaimena } from '../middleware/autentifikazioa.js';

// Express 5-ek async kontrolatzaileen erroreak berez pasatzen dizkio errore-middleware-ari.
const router = Router();

// Irakurketa: saioa duen edozein erabiltzailek (apiSaioa app.js-n)
router.get('/', bilatuArauak, bilatuItemak);
router.get('/:id/iruzkinak', idArauak, lortuItemIruzkinak);
router.get('/:id', idArauak, lortuItema);

// Idazketa (5. milestonea): administratzaileak soilik. adminBaimena fitxategia jaso AURRETIK
// egiaztatzen da, baimenik gabeko erabiltzaileek diskoan ezer idatzi ez dezaten.
router.post('/', adminBaimena, igoIrudia, sortuArauak, sortuItema);
router.put('/:id', adminBaimena, idArauak, igoIrudia, ordezkatuArauak, ordezkatuItema);
router.patch('/:id', adminBaimena, idArauak, igoIrudia, eguneratuArauak, eguneratuItema);
router.delete('/:id', adminBaimena, idArauak, ezabatuItema);

// Eskaerak huts egin badu, igotako irudia ezabatu (ondoren errore-middleware orokorra)
router.use(garbituIgoera);

export default router;
