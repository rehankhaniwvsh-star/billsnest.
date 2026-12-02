import { describe, it } from 'node:test';
import assert from 'node:assert';
import { calculateInvoiceMath } from './invoiceCalculations';
import { InvoiceData } from '../types';

describe('Invoice Math Calculations', () => {
  it('calculates simple subtotal and tax addition correctly', () => {
    const inv: InvoiceData = {
      id: 'test-1',
      invoiceNumber: 'INV-001',
      issueDate: '2026-12-02',
      dueDate: '2026-12-09',
      currency: '₹',
      businessName: 'Test Business',
      businessLogoLetter: 'T',
      businessEmail: 'test@biz.com',
      clientName: 'Client Co',
      clientEmail: 'client@co.com',
      status: 'Draft',
      items: [
        { id: '1', description: 'Web Development', quantity: 10, rate: 1000 },
        { id: '2', description: 'Hosting', quantity: 1, rate: 5000 },
      ],
      taxRate: 18,
      taxType: 'add',
      discountAmount: 0,
      discountType: 'amount',
      notes: '',
      themeColor: '#FF5238',
      templateStyle: 'Modern',
    };

    const math = calculateInvoiceMath(inv);
    assert.strictEqual(math.subtotal, 15000);
    assert.strictEqual(math.discountValue, 0);
    assert.strictEqual(math.taxableAmount, 15000);
    assert.strictEqual(math.taxAmount, 2700); // 18% of 15000
    assert.strictEqual(math.grandTotal, 17700); // 15000 + 2700
  });

  it('correctly applies fixed discount and proportional tax', () => {
    const inv: InvoiceData = {
      id: 'test-2',
      invoiceNumber: 'INV-002',
      issueDate: '2026-12-02',
      dueDate: '2026-12-09',
      currency: '₹',
      businessName: 'Test Business',
      businessLogoLetter: 'T',
      businessEmail: 'test@biz.com',
      clientName: 'Client Co',
      clientEmail: 'client@co.com',
      status: 'Draft',
      items: [{ id: '1', description: 'Consulting', quantity: 2, rate: 5000 }],
      taxRate: 10,
      taxType: 'add',
      discountAmount: 2000,
      discountType: 'amount',
      notes: '',
      themeColor: '#FF5238',
      templateStyle: 'Modern',
    };

    const math = calculateInvoiceMath(inv);
    assert.strictEqual(math.subtotal, 10000);
    assert.strictEqual(math.discountValue, 2000);
    assert.strictEqual(math.taxableAmount, 8000);
    assert.strictEqual(math.taxAmount, 800); // 10% of 8000
    assert.strictEqual(math.grandTotal, 8800);
  });

  it('correctly applies percentage discount and tax deduction (TDS)', () => {
    const inv: InvoiceData = {
      id: 'test-3',
      invoiceNumber: 'INV-003',
      issueDate: '2026-12-02',
      dueDate: '2026-12-09',
      currency: '₹',
      businessName: 'Test Business',
      businessLogoLetter: 'T',
      businessEmail: 'test@biz.com',
      clientName: 'Client Co',
      clientEmail: 'client@co.com',
      status: 'Draft',
      items: [{ id: '1', description: 'Design Services', quantity: 1, rate: 20000 }],
      taxRate: 10, // TDS deduction
      taxType: 'deduct',
      discountAmount: 10, // 10%
      discountType: 'percentage',
      notes: '',
      themeColor: '#FF5238',
      templateStyle: 'Modern',
    };

    const math = calculateInvoiceMath(inv);
    assert.strictEqual(math.subtotal, 20000);
    assert.strictEqual(math.discountValue, 2000); // 10% of 20000
    assert.strictEqual(math.taxableAmount, 18000);
    assert.strictEqual(math.taxAmount, 1800); // 10% TDS of 18000
    assert.strictEqual(math.grandTotal, 16200); // 18000 - 1800
  });
});
