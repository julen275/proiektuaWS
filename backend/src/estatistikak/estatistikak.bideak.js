import { Router } from 'express';
import Item from '../items/Item.js';
import UserItem from '../bilduma/UserItem.js';
import User from '../users/User.js';
import { arrakasta } from '../utils/erantzuna.js';

// 6. milestonea: plataformaren estatistika orokorrak eta komunitatearen rankingak,
// MongoDB-ren Aggregation Pipeline ($group, $lookup, $unwind, $sort) erabiliz kalkulatuak.
const router = Router();

router.get('/', async (req, res) => {
  const [katalogokoItemak, erabiltzaileak, bildumaOrokorra, ezagunenak, onenak, generoak] = await Promise.all([
    Item.countDocuments(),
    User.countDocuments(),
    UserItem.aggregate([
      {
        $group: {
          _id: null,
          gordetzeakGuztira: { $sum: 1 },
          batezbestekoa: { $avg: '$rating' }
        }
      }
    ]),
    UserItem.aggregate([
      { $group: { _id: '$item', gordetzeak: { $sum: 1 }, batezbestekoa: { $avg: '$rating' } } },
      { $sort: { gordetzeak: -1, batezbestekoa: -1 } },
      { $limit: 5 },
      { $lookup: { from: 'items', localField: '_id', foreignField: '_id', as: 'item' } },
      { $unwind: '$item' },
      {
        $project: {
          _id: '$item._id',
          apiId: '$item.apiId',
          izena: '$item.izena',
          irudia: '$item.irudia',
          data: '$item.data',
          gordetzeak: 1,
          batezbestekoa: {
            $cond: [{ $ne: ['$batezbestekoa', null] }, { $round: ['$batezbestekoa', 1] }, null]
          }
        }
      }
    ]),
    UserItem.aggregate([
      { $match: { rating: { $ne: null } } },
      { $group: { _id: '$item', balorazioak: { $sum: 1 }, batezbestekoa: { $avg: '$rating' } } },
      { $sort: { batezbestekoa: -1, balorazioak: -1 } },
      { $limit: 5 },
      { $lookup: { from: 'items', localField: '_id', foreignField: '_id', as: 'item' } },
      { $unwind: '$item' },
      {
        $project: {
          _id: '$item._id',
          apiId: '$item.apiId',
          izena: '$item.izena',
          irudia: '$item.irudia',
          data: '$item.data',
          balorazioak: 1,
          batezbestekoa: { $round: ['$batezbestekoa', 1] }
        }
      }
    ]),
    Item.aggregate([
      { $unwind: '$generoak' },
      { $group: { _id: '$generoak', kopurua: { $sum: 1 } } },
      { $sort: { kopurua: -1, _id: 1 } },
      { $limit: 8 },
      { $project: { _id: 0, generoa: '$_id', kopurua: 1 } }
    ])
  ]);

  const laburpena = bildumaOrokorra[0] ?? { gordetzeakGuztira: 0, batezbestekoa: null };
  const balorazioBatezbestekoa = laburpena.batezbestekoa !== null && laburpena.batezbestekoa !== undefined
    ? Math.round(laburpena.batezbestekoa * 10) / 10
    : null;

  return arrakasta(res, {
    orokorra: {
      katalogokoItemak,
      erabiltzaileak,
      gordetzeakGuztira: laburpena.gordetzeakGuztira,
      balorazioBatezbestekoa
    },
    ezagunenak,
    onenak,
    generoak
  }, 'Estatistikak lortuta');
});

export default router;
