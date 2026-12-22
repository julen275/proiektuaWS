import { Router } from 'express';
import { bilatuItemak, lortuItema } from './items.kontrolatzailea.js';
import { bilatuArauak, idArauak } from './items.balidatzaileak.js';

// Express 5-ek async kontrolatzaileen erroreak berez pasatzen dizkio errore-middleware-ari.
const router = Router();

router.get('/', bilatuArauak, bilatuItemak);
router.get('/:id', idArauak, lortuItema);

export default router;
