import { body } from 'express-validator';

// Funtzioa: .if()-ek katea aldatzen du, beraz bide bakoitzak bere kopia behar du
export const datuArauak = () => [
  body('name').isString().trim().isLength({ min: 1, max: 60 }).withMessage('Izena derrigorrezkoa da (gehienez 60)'),
  body('lastName').isString().trim().isLength({ min: 1, max: 60 }).withMessage('Abizena derrigorrezkoa da (gehienez 60)'),
  body('email').isString().trim().toLowerCase().isEmail().withMessage('Posta elektroniko baliogabea')
];
export const pasahitzAraua = (eremua = 'password') => body(eremua)
  .isString().isLength({ min: 8, max: 72 }).withMessage('Pasahitzak 8 eta 72 karaktere artean izan behar ditu');
