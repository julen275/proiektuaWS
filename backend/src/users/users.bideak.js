import { Router } from 'express';
import { body, param, query, matchedData } from 'express-validator';
import balidatu from '../middleware/balidatu.js';
import User from './User.js';
import UserItem from '../bilduma/UserItem.js';
import { datuArauak, pasahitzAraua } from './users.arauak.js';
import ApiErrorea from '../utils/ApiErrorea.js';
import { arrakasta } from '../utils/erantzuna.js';

const router = Router();
const id = [param('id').isMongoId().withMessage('id baliogabea'), balidatu];
const rola = body('role').isIn(['user', 'admin']).withMessage('role: user edo admin');

async function bilatu(userId) {
  const user = await User.findById(userId);
  if (!user) throw ApiErrorea.ezAurkitua('Erabiltzailea ez da aurkitu');
  return user;
}

router.get('/', [query('q').optional().isString().trim(), query('role').optional({ values: 'falsy' }).isIn(['user', 'admin']), balidatu],
  async (req, res) => {
    const { q, role } = matchedData(req, { locations: ['query'] });
    const iragazkia = role ? { role } : {};
    if (q) {
      const regex = { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
      iragazkia.$or = [{ name: regex }, { lastName: regex }, { email: regex }];
    }
    arrakasta(res, await User.find(iragazkia).sort({ lastName: 1, name: 1 }));
  });

router.get('/:id', id, async (req, res) => {
  const user = await bilatu(req.params.id);
  const bilduma = await UserItem.find({ user: user._id }).populate('item');
  arrakasta(res, { user, bilduma });
});

router.post('/', datuArauak(), pasahitzAraua(), rola.optional(), balidatu, async (req, res) => {
  const datuak = matchedData(req, { locations: ['body'] });
  datuak.password = await User.hashPasahitza(datuak.password);
  const user = await User.create(datuak);
  const { password, ...publikoa } = user.toObject();
  arrakasta(res, publikoa, 'Erabiltzailea sortuta', 201);
});

// PUT: datu guztiak eta rola. Pasahitza aukerakoa (hutsik = aldatu gabe)
router.put('/:id', id, datuArauak(), rola, pasahitzAraua().optional({ values: 'falsy' }), balidatu, async (req, res) => {
  const { password, id: _, ...datuak } = matchedData(req);
  const user = await bilatu(req.params.id);
  if (user.id === req.user.id && datuak.role !== 'admin') {
    throw ApiErrorea.baliogabea('Ezin duzu zure admin rola kendu');
  }
  user.set(datuak);
  if (password) user.password = await User.hashPasahitza(password);
  await user.save();
  const { password: __, ...publikoa } = user.toObject();
  arrakasta(res, publikoa, 'Erabiltzailea eguneratuta');
});

router.delete('/:id', id, async (req, res) => {
  const user = await bilatu(req.params.id);
  if (user.id === req.user.id) throw ApiErrorea.baliogabea('Ezin duzu zure burua ezabatu');
  await UserItem.deleteMany({ user: user._id });
  await user.deleteOne();
  arrakasta(res, null, 'Erabiltzailea eta bere bilduma ezabatuta');
});

export default router;
