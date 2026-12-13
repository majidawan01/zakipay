import { Schema, model } from 'mongoose';

const counterSchema = new Schema({
  _id: { type: Schema.Types.ObjectId, ref: 'User' },
  seq: { type: Number, default: 0 },
});

export default model('Counter', counterSchema);
