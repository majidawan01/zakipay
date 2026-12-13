import { Schema, model } from 'mongoose';

const userSchema = new Schema({
  name:         { type: String, required: true, trim: true },
  username:     { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  role:         { type: String, enum: ['admin', 'operator'], default: 'operator' },
  code:         { type: String, required: true, unique: true },
  active:       { type: Boolean, default: true },
  tokenVersion: { type: Number, default: 0 },
}, { timestamps: true });

export default model('User', userSchema);
