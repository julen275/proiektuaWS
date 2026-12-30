import crypto from 'node:crypto';
import { Router } from 'express';
import { body, validationResult } from 'express-validator';
import User from '../users/User.js';
import UserItem from '../bilduma/UserItem.js';
import { datuArauak, pasahitzAraua } from '../users/users.arauak.js';
import { orriSaioa } from '../middleware/autentifikazioa.js';
import { saioMuga } from '../middleware/segurtasuna.js';

const router = Router();
const erroreak = (req) => validationResult(req).array().map((e) => e.msg);
const orria = (res, izena, datuak = {}, egoera = 200) =>
  res.status(egoera).render(izena, { erroreak: [], mezua: '', balioak: {}, ...datuak });

function saioaHasi(req, res, next, user) {
  req.session.regenerate((err) => { // session fixation saihesteko
    if (err) return next(err);
    req.session.userId = user.id;
    req.session.save((e) => (e ? next(e) : res.redirect('/')));
  });
}

router.get('/register', (req, res) => orria(res, 'register'));
router.post('/register', saioMuga, datuArauak(), pasahitzAraua(), async (req, res, next) => {
  const { name, lastName, email, password } = req.body;
  const zerrenda = erroreak(req);
  if (!zerrenda.length && await User.exists({ email })) zerrenda.push('Posta hori erregistratuta dago');
  if (zerrenda.length) return orria(res, 'register', { erroreak: zerrenda, balioak: req.body }, 400);
  const user = await User.create({ name, lastName, email, password: await User.hashPasahitza(password) });
  saioaHasi(req, res, next, user);
});

router.get('/login', (req, res) => orria(res, 'login'));
router.post('/login', saioMuga,
  body('email').isString().trim().toLowerCase().notEmpty(), body('password').isString().notEmpty(),
  async (req, res, next) => {
    const user = validationResult(req).isEmpty()
      && await User.findOne({ email: req.body.email }).select('+password');
    if (!user || !await user.pasahitzaZuzena(req.body.password)) {
      return orria(res, 'login', { erroreak: ['Posta edo pasahitz okerra'], balioak: req.body ?? {} }, 401);
    }
    saioaHasi(req, res, next, user);
  });

router.post('/logout', (req, res, next) => req.session.destroy((err) => {
  if (err) return next(err);
  res.clearCookie('connect.sid').redirect('/login');
}));

router.get('/profila', orriSaioa, (req, res) => {
  const shareUrl = req.user.shareToken
    ? `${req.protocol}://${req.get('host')}/bilduma/${req.user.shareToken}`
    : null;
  orria(res, 'profila', { balioak: req.user, shareUrl, mezua: req.query.ondo ? 'Aldaketak gordeta' : '' });
});

// 6. milestonea: saiorik gabe irakurtzeko soilik den bilduma partekatua (EJS)
router.get('/bilduma/:token', async (req, res) => {
  const { token } = req.params;
  const jabea = /^[a-f0-9]{32}$/i.test(token)
    ? await User.findOne({ shareToken: token }).select('name').lean()
    : null;
  if (!jabea) {
    return res.status(404).render('bildumaPublikoa', { jabea: null, bilduma: [], batezbestekoa: null });
  }
  const bilduma = (await UserItem.find({ user: jabea._id }).populate('item').sort({ dateSaved: -1 }).lean())
    .filter((b) => b.item);
  const baloratuak = bilduma.filter((b) => typeof b.rating === 'number');
  const batezbestekoa = baloratuak.length
    ? Math.round((baloratuak.reduce((s, b) => s + b.rating, 0) / baloratuak.length) * 10) / 10
    : null;
  return res.render('bildumaPublikoa', { jabea, bilduma, batezbestekoa });
});

// Bidalitako formularioari dagozkion arauak bakarrik exekutatzen dira
async function profilArauak(req, res, next) {
  const ekintza = req.body?.ekintza;
  if (ekintza === 'partekatu' || ekintza === 'desaktibatu') return next();
  const arauak = ekintza === 'pasahitza' ? [pasahitzAraua('berria')] : datuArauak();
  await Promise.all(arauak.map((araua) => araua.run(req)));
  next();
}

router.post('/profila', orriSaioa, profilArauak,
  async (req, res) => {
    const zerrenda = erroreak(req);
    const user = await User.findById(req.user._id).select('+password');
    const { ekintza, name, lastName, email, oraingoa, berria } = req.body;
    if (ekintza === 'partekatu') {
      user.shareToken = crypto.randomBytes(16).toString('hex');
    } else if (ekintza === 'desaktibatu') {
      user.shareToken = null;
    } else if (!zerrenda.length && ekintza === 'pasahitza') {
      if (!await user.pasahitzaZuzena(String(oraingoa ?? ''))) zerrenda.push('Oraingo pasahitza okerra da');
      else user.password = await User.hashPasahitza(berria);
    } else if (!zerrenda.length) {
      if (await User.exists({ email, _id: { $ne: user._id } })) zerrenda.push('Posta hori erabilita dago');
      else user.set({ name, lastName, email });
    }
    if (zerrenda.length) {
      const shareUrl = user.shareToken ? `${req.protocol}://${req.get('host')}/bilduma/${user.shareToken}` : null;
      return orria(res, 'profila', { erroreak: zerrenda, balioak: req.user, shareUrl }, 400);
    }
    await user.save();
    res.redirect('/profila?ondo=1');
  });

export default router;
