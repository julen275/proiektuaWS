import mongoose from 'mongoose';

const itemEskema = new mongoose.Schema(
  {
    apiId: {
      type: String,
      required: [true, 'apiId eremua derrigorrezkoa da'],
      unique: true,
      index: true,
      trim: true
    },
    izena: {
      type: String,
      required: [true, 'izena eremua derrigorrezkoa da'],
      trim: true
    },
    irudia: {
      type: String,
      default: null,
      trim: true
    },
    generoak: {
      type: [String],
      default: []
    },
    data: {
      type: String,
      default: '-',
      trim: true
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
      trim: true
    }
  },
  {
    timestamps: true
  }
);

const Item = mongoose.models.Item || mongoose.model('Item', itemEskema);

export default Item;