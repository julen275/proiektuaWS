import mongoose from 'mongoose';

const itemEskema = new mongoose.Schema(
  {
    apiId: {
      type: String,
      required: [true, 'apiId eremua derrigorrezkoa da'],
      unique: true,
      index: true,
      trim: true,
      minlength: [1, 'apiId eremuak gutxienez karaktere 1 izan behar du'],
      maxlength: [50, 'apiId eremuak gehienez 50 karaktere izan ditzake']
    },
    izena: {
      type: String,
      required: [true, 'izena eremua derrigorrezkoa da'],
      trim: true,
      minlength: [1, 'izena eremuak gutxienez karaktere 1 izan behar du'],
      maxlength: [200, 'izena eremuak gehienez 200 karaktere izan ditzake']
    },
    irudia: {
      type: String,
      default: null,
      trim: true,
      maxlength: [300, 'irudia bideak gehienez 300 karaktere izan ditzake']
    },
    generoak: {
      type: [String],
      default: []
    },
    data: {
      type: String,
      default: '-',
      trim: true,
      minlength: [1, 'data eremuak gutxienez karaktere 1 izan behar du'],
      maxlength: [30, 'data eremuak gehienez 30 karaktere izan ditzake']
    },
    puntuazioa: {
      type: Number,
      default: null,
      min: [0, 'Puntuazioa ezin da 0 baino txikiagoa izan'],
      max: [10, 'Puntuazioa ezin da 10 baino handiagoa izan']
    },
    sinopsia: {
      type: String,
      default: '',
      trim: true,
      maxlength: [2000, 'sinopsia eremuak gehienez 2000 karaktere izan ditzake']
    }
  },
  {
    timestamps: true
  }
);

const Item = mongoose.models.Item || mongoose.model('Item', itemEskema);

export default Item;