import { Schema, model } from 'mongoose';

const auditLogSchema = new Schema({
  actorId:   { type: Schema.Types.ObjectId, ref: 'User', required: true },
  action:    { type: String, required: true },
  receiptId: { type: Schema.Types.ObjectId, ref: 'Receipt' },
  at:        { type: Date, default: Date.now },
  details:   { type: Schema.Types.Mixed },
}, { timestamps: false });

export default model('AuditLog', auditLogSchema);
