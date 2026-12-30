import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const testua = { type: String, required: true, trim: true, maxlength: 60 };
const userEskema = new mongoose.Schema({
  name: testua,
  lastName: testua,
  email: { type: String, required: true, unique: true, trim: true, lowercase: true, maxlength: 120 },
  password: { type: String, required: true, select: false }, // beti hash-a
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  // 6. milestonea: bilduma publikoki partekatzeko ausazko tokena (null = desaktibatuta)
  shareToken: { type: String, default: null }
}, { timestamps: true });

// Indize bakarra balio aktiboetan soilik (null duten erabiltzaileek ez dezaten talka egin)
userEskema.index({ shareToken: 1 }, { unique: true, partialFilterExpression: { shareToken: { $type: 'string' } } });

userEskema.statics.hashPasahitza = (pasahitza) => bcrypt.hash(pasahitza, 12);
userEskema.methods.pasahitzaZuzena = function (pasahitza) { return bcrypt.compare(pasahitza, this.password); };

export default mongoose.models.User || mongoose.model('User', userEskema);
