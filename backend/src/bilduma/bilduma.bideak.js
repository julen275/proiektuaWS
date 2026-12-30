import crypto from 'node:crypto';
import { Router } from 'express';
import { body, param, query, matchedData } from 'express-validator';
import balidatu from '../middleware/balidatu.js';
import UserItem from './UserItem.js';
import Item from '../items/Item.js';
import User from '../users/User.js';
import ApiErrorea from '../utils/ApiErrorea.js';
import { arrakasta } from '../utils/erantzuna.js';

const router = Router();
const id = [param('id').isMongoId().withMessage('id baliogabea'), balidatu];
const balorazioa = [
  body('rating').optional().isInt({ min: 1, max: 5 }).withMessage('rating 1-5').toInt(),
  body('comment').optional().isString().trim().isLength({ max: 500 }).withMessage('comment: gehienez 500')
];
const ezDago = () => ApiErrorea.ezAurkitua('Ez da elementua zure bilduman aurkitu');

router.get('/', [
  query('minRating').optional().isInt({ min: 0, max: 5 }).toInt(),
  query('genre').optional().isString(),
  query('sort').optional().isIn(['izena', 'balorazioa', 'data']),
  query('dir').optional().isIn(['asc', 'desc']),
  balidatu
], async (req, res) => {
  const { minRating, genre, sort = 'izena', dir } = matchedData(req, { locations: ['query'] });
  const iragazkia = { user: req.user._id };
  if (minRating) iragazkia.rating = { $gte: minRating };
  const balioa = { izena: (u) => u.item.izena, data: (u) => u.item.data, balorazioa: (u) => u.rating ?? 0 }[sort];
  const zerrenda = (await UserItem.find(iragazkia).populate('item').lean())
    .filter((u) => u.item && (!genre || u.item.generoak.includes(genre)))
    .sort((a, b) => String(balioa(a)).localeCompare(String(balioa(b)), 'eu', { numeric: true }) * (dir === 'desc' ? -1 : 1));
  arrakasta(res, zerrenda, `${zerrenda.length} elementu`);
});

router.post('/', [body('itemId').isMongoId().withMessage('itemId baliogabea'), ...balorazioa, balidatu], async (req, res) => {
  const { itemId, ...datuak } = matchedData(req, { locations: ['body'] });
  if (!await Item.exists({ _id: itemId })) throw ApiErrorea.ezAurkitua('Elementua ez dago katalogoan');
  // Errepikatuta badago, indize bakarrak 11000 errorea ematen du -> 409
  const sortua = await UserItem.create({ ...datuak, user: req.user._id, item: itemId });
  arrakasta(res, await sortua.populate('item'), 'Bilduman gordeta', 201);
});

// 6. milestonea: bilduma partekatzeko esteka publikoa sortu/berritu eta desaktibatu
// (/:id bide parametrikoen AURRETIK, "partekatu" id gisa har ez dadin)
router.post('/partekatu', async (req, res) => {
  const shareToken = crypto.randomBytes(16).toString('hex');
  await User.findByIdAndUpdate(req.user._id, { shareToken });
  arrakasta(res, { shareToken, url: `/bilduma/${shareToken}` }, 'Partekatzeko esteka sortuta');
});

router.delete('/partekatu', async (req, res) => {
  await User.findByIdAndUpdate(req.user._id, { shareToken: null });
  arrakasta(res, { shareToken: null }, 'Partekatzeko esteka desaktibatuta');
});

router.patch('/:id', id, balorazioa, balidatu, async (req, res) => {
  const datuak = matchedData(req, { locations: ['body'] });
  const u = await UserItem.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, { $set: datuak },
    { returnDocument: 'after', runValidators: true }).populate('item');
  if (!u) throw ezDago();
  arrakasta(res, u, 'Eguneratuta');
});

router.delete('/:id', id, async (req, res) => {
  const u = await UserItem.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!u) throw ezDago();
  arrakasta(res, null, 'Elementua kenduta');
});

router.delete('/', async (req, res) => {
  const { deletedCount } = await UserItem.deleteMany({ user: req.user._id });
  arrakasta(res, { deletedCount }, 'Bilduma hustuta');
});

export default router;
