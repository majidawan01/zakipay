import { describe, it, expect, beforeAll } from 'vitest';
import mongoose from 'mongoose';
import { Receipt } from '../src/models/index.js';
import './setup.js';

const ownerId = new mongoose.Types.ObjectId();

function makeReceipt(overrides = {}) {
  return {
    ownerId,
    receiptNo: 'KBL-000001',
    clientRequestId: 'req-aaa',
    receiptDate: '2025-01-15',
    sender: { name: 'Ahmad', phone: '0700111111' },
    receiver: { name: 'Naeem', phone: '0770222222', tazkiraNo: '1234' },
    province: 'کابل',
    amountMinor: 150050,
    currency: 'AFN',
    commissionMinor: 5000,
    amountInWords: 'یو زر پنځه سوه افغانۍ او پنځوس پیسې',
    ...overrides,
  };
}

beforeAll(async () => {
  await Receipt.syncIndexes();
  await Receipt.deleteMany({});
});

describe('Receipt unique indexes', () => {
  it('allows the first receipt', async () => {
    const doc = await Receipt.create(makeReceipt());
    expect(doc.receiptNo).toBe('KBL-000001');
  });

  it('rejects duplicate ownerId + receiptNo', async () => {
    await expect(
      Receipt.create(makeReceipt({ clientRequestId: 'req-bbb' }))
    ).rejects.toThrow(/duplicate key|E11000/);
  });

  it('rejects duplicate ownerId + clientRequestId', async () => {
    await expect(
      Receipt.create(makeReceipt({ receiptNo: 'KBL-000002' }))
    ).rejects.toThrow(/duplicate key|E11000/);
  });

  it('allows same receiptNo for a different owner', async () => {
    const otherOwner = new mongoose.Types.ObjectId();
    const doc = await Receipt.create(makeReceipt({
      ownerId: otherOwner,
      clientRequestId: 'req-ccc',
    }));
    expect(doc.ownerId.toString()).toBe(otherOwner.toString());
  });
});
