import User from '../users/User.js';
import ApiErrorea from '../utils/ApiErrorea.js';

// Saioko erabiltzailea datu-basetik kargatzen du (ezabaketak eta rol-aldaketak berehala aplikatzeko)
export async function kargatuErabiltzailea(req, res, next) {
  if (req.session.userId) req.user = await User.findById(req.session.userId);
  next();
}
export function apiSaioa(req, res, next) {
  if (!req.user) return next(new ApiErrorea(401, 'UNAUTHORIZED', 'Saioa hasi behar duzu'));
  next();
}
export function orriSaioa(req, res, next) {
  if (!req.user) return res.redirect('/login');
  next();
}
export function adminBaimena(req, res, next) {
  if (req.user?.role !== 'admin') return next(new ApiErrorea(403, 'FORBIDDEN', 'Administratzaileentzat bakarrik'));
  next();
}
