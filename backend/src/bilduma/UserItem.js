import mongoose from 'mongoose';

const eskema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  item: { type: mongoose.Schema.Types.ObjectId, ref: 'Item', required: true },
  rating: { type: Number, min: 1, max: 5 },
  comment: { type: String, maxlength: 500, default: '' },
  dateSaved: { type: Date, default: Date.now }
});
eskema.index({ user: 1, item: 1 }, { unique: true });

export default mongoose.models.UserItem || mongoose.model('UserItem', eskema);
