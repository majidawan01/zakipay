import { Schema, model } from 'mongoose';

const money = {
  type: Number,
  required: true,
  min: 0,
  validate: { validator: Number.isSafeInteger, message: '{VALUE} is not a safe integer' },
};

const party = {
  name:  { type: String, required: true },
  phone: { type: String, required: true },
};

const receiptSchema = new Schema({
  ownerId:          { type: Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  receiptNo:        { type: String, required: true, immutable: true },
  clientRequestId:  { type: String, required: true, immutable: true },
  receiptDate:      { type: String, required: true },
  sender:           party,
  receiver:         { ...party, tazkiraNo: String },
  province:         { type: String, required: true },
  amountMinor:      money,
  currency:         { type: String, enum: ['AFN', 'USD', 'PKR'], required: true },
  commissionMinor:  money,
  amountInWords:    { type: String, required: true },
  status:           { type: String, enum: ['issued', 'voided'], default: 'issued' },
  voidReason:       String,
  voidedAt:         Date,
  voidedBy:         { type: Schema.Types.ObjectId, ref: 'User' },
  replacesReceiptId: { type: Schema.Types.ObjectId, ref: 'Receipt' },
}, { timestamps: true });

receiptSchema.index({ ownerId: 1, receiptNo: 1 },        { unique: true });
receiptSchema.index({ ownerId: 1, clientRequestId: 1 },   { unique: true });
receiptSchema.index({ ownerId: 1, createdAt: -1 });
receiptSchema.index({ ownerId: 1, 'sender.phone': 1 });
receiptSchema.index({ ownerId: 1, 'receiver.phone': 1 });
receiptSchema.index({ createdAt: -1 });
receiptSchema.index(
  { replacesReceiptId: 1 },
  { unique: true, partialFilterExpression: { replacesReceiptId: { $exists: true } } },
);

export default model('Receipt', receiptSchema);
