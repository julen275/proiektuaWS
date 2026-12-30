import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const testua = { type: String, required: true, trim: true, maxlength: 60 };
const userEskema = new mongoose.Schema({
  name: testua,
  lastName: testua,
  email: { type: String, required: true, unique: true, trim: true, lowercase: true, maxlength: 120 },
  password: { type: String, required: true, select: false }, // beti hash-a
  role: { type: String, enum: ['user', 'admin'], default: 'user' }
}, { timestamps: true });

userEskema.statics.hashPasahitza = (pasahitza) => bcrypt.hash(pasahitza, 12);
userEskema.methods.pasahitzaZuzena = function (pasahitza) { return bcrypt.compare(pasahitza, this.password); };

export default mongoose.models.User || mongoose.model('User', userEskema);