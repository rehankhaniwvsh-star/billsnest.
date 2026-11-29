import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  QrCode,
  Sparkles,
  User,
} from 'lucide-react';
import {
  FOUNDER_NAME,
  FOUNDER_ROLE,
  FREE_TOOLS,
  FreeToolDefinition,
  GST_DISCLAIMER,
  LAST_UPDATED_DISPLAY,
  LAST_UPDATED_ISO,
  getTemplateBySlug,
} from '../../data/seoPages';
import { formatAmountInWords } from '../../utils/indianAmountWords';
import { buildUpiUri, generateUpiQrDataUrl, isValidUpiId } from '../../utils/upi';

interface FreeToolPageProps {
  tool: FreeToolDefinition;
  onNavigate: (path: string) => void;
}

/* -------------------------------------------------------------------------- */
/* 1. Interactive Indian GST Calculator                                       */
/* -------------------------------------------------------------------------- */
const GstCalculatorWidget: React.FC = () => {
  const [mode, setMode] = useState<'exclusive' | 'inclusive'>('exclusive');
  const [amountInput, setAmountInput] = useState<string>('25000');
  const [gstRate, setGstRate] = useState<number>(18);
  const [supplyType, setSupplyType] = useState<'intra' | 'inter'>('intra');
  const [copied, setCopied] = useState(false);

  const rawAmount = Math.max(0, parseFloat(amountInput.replace(/,/g, '')) || 0);
  const safeRate = Math.max(0, Math.min(100, Number(gstRate) || 0));

  const result = useMemo(() => {
    if (mode === 'exclusive') {
      const taxable = rawAmount;
      const totalTax = (taxable * safeRate) / 100;
      const grandTotal = taxable + totalTax;
      return { taxable, totalTax, grandTotal, halfTax: totalTax / 2 };
    }
    const taxable = safeRate > 0 ? rawAmount / (1 + safeRate / 100) : rawAmount;
    const totalTax = rawAmount - taxable;
    return { taxable, totalTax, grandTotal: rawAmount, halfTax: totalTax / 2 };
  }, [mode, rawAmount, safeRate]);

  const fmt = (n: number) =>
    n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const handleCopySummary = () => {
    const taxLines =
      supplyType === 'intra'
        ? `CGST (${safeRate / 2}%): ₹${fmt(result.halfTax)}\nSGST (${safeRate / 2}%): ₹${fmt(result.halfTax)}`
        : `IGST (${safeRate}%): ₹${fmt(result.totalTax)}`;
    const summary = [
      `GST Calculation (${mode === 'exclusive' ? 'GST Exclusive' : 'GST Inclusive'})`,
      `Taxable Amount: ₹${fmt(result.taxable)}`,
      taxLines,
      `Total GST (${safeRate}%): ₹${fmt(result.totalTax)}`,
      `Grand Total: ₹${fmt(result.grandTotal)}`,
      `In Words: ${formatAmountInWords(result.grandTotal, '₹')}`,
    ].join('\n');
    try {
      navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] gap-6 items-start">
      {/* Left Inputs */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 sm:p-6 space-y-5 shadow-sm">
        <div className="space-y-2">
          <label className="block text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
            Calculation Type
          </label>
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl border border-[var(--border)] bg-[var(--background)]">
            <button
              type="button"
              onClick={() => setMode('exclusive')}
              className={`py-2 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                mode === 'exclusive'
                  ? 'bg-[var(--primary)] text-white'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              }`}
            >
              Add GST (Exclusive)
            </button>
            <button
              type="button"
              onClick={() => setMode('inclusive')}
              className={`py-2 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                mode === 'inclusive'
                  ? 'bg-[var(--primary)] text-white'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              }`}
            >
              Remove GST (Inclusive)
            </button>
          </div>
        </div>

        <div className="space-y-2">
          <label
            htmlFor="gst-amount-input"
            className="block text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]"
          >
            {mode === 'exclusive' ? 'Net Base Amount (₹)' : 'Total Bill Amount Including GST (₹)'}
          </label>
          <div className="relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono font-bold text-[var(--muted-foreground)]">
              ₹
            </span>
            <input
              id="gst-amount-input"
              type="number"
              min="0"
              step="any"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder="25000"
              className="w-full pl-8 pr-4 py-3 rounded-xl border border-[var(--border)] bg-[var(--background)] font-mono text-base font-bold text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/25 focus:border-[var(--primary)]"
            />
          </div>
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {['5000', '10000', '25000', '50000', '118000'].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setAmountInput(preset)}
                className="px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--background)] hover:border-orange-500/40 text-[11px] font-mono text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer transition-colors"
              >
                ₹{Number(preset).toLocaleString('en-IN')}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="gst-custom-rate"
              className="text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]"
            >
              GST Rate (%)
            </label>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-[var(--muted-foreground)]">Custom %:</span>
              <input
                id="gst-custom-rate"
                type="number"
                min="0"
                max="100"
                step="0.25"
                value={gstRate}
                onChange={(e) => setGstRate(Math.max(0, Math.min(100, parseFloat(e.target.value) || 0)))}
                className="w-20 px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--background)] font-mono text-xs font-bold text-right text-[var(--foreground)]"
              />
            </div>
          </div>
          <div className="grid grid-cols-5 gap-2">
            {[0, 5, 12, 18, 28].map((slab) => (
              <button
                key={slab}
                type="button"
                onClick={() => setGstRate(slab)}
                className={`py-2 rounded-xl border text-xs font-mono font-bold transition-colors cursor-pointer ${
                  gstRate === slab
                    ? 'border-[var(--primary)] bg-orange-500/10 text-orange-600'
                    : 'border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] hover:bg-[var(--muted)]'
                }`}
              >
                {slab}%
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
            Tax Breakup Type
          </label>
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl border border-[var(--border)] bg-[var(--background)]">
            <button
              type="button"
              onClick={() => setSupplyType('intra')}
              className={`py-2 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                supplyType === 'intra'
                  ? 'bg-[#1E3A8A] text-white'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              }`}
            >
              Intra-State (CGST + SGST)
            </button>
            <button
              type="button"
              onClick={() => setSupplyType('inter')}
              className={`py-2 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                supplyType === 'inter'
                  ? 'bg-[#1E3A8A] text-white'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
              }`}
            >
              Inter-State (IGST)
            </button>
          </div>
        </div>
      </div>

      {/* Right Live Breakdown Card */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 sm:p-6 space-y-4 shadow-sm">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border)]">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-orange-600">
              Live GST Breakdown
            </p>
            <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
              {mode === 'exclusive' ? 'Adding' : 'Extracting'} {safeRate}% GST (
              {supplyType === 'intra' ? 'Same State' : 'Inter-State'})
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopySummary}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--background)] hover:bg-[var(--muted)] text-xs font-semibold text-[var(--foreground)] cursor-pointer transition-colors"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Breakdown</span>
              </>
            )}
          </button>
        </div>

        <div className="space-y-2.5 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-[var(--muted-foreground)]">Taxable Value (Pre-GST)</span>
            <span className="font-mono font-bold text-[var(--foreground)]">
              ₹{fmt(result.taxable)}
            </span>
          </div>

          {supplyType === 'intra' ? (
            <>
              <div className="flex items-center justify-between">
                <span className="text-[var(--muted-foreground)]">CGST ({safeRate / 2}%)</span>
                <span className="font-mono font-semibold text-[var(--foreground)]">
                  ₹{fmt(result.halfTax)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--muted-foreground)]">SGST ({safeRate / 2}%)</span>
                <span className="font-mono font-semibold text-[var(--foreground)]">
                  ₹{fmt(result.halfTax)}
                </span>
              </div>
            </>
          ) : (
            <div className="flex items-center justify-between">
              <span className="text-[var(--muted-foreground)]">IGST ({safeRate}%)</span>
              <span className="font-mono font-semibold text-[var(--foreground)]">
                ₹{fmt(result.totalTax)}
              </span>
            </div>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-[var(--border)]">
            <span className="font-semibold text-[var(--foreground)]">Total GST ({safeRate}%)</span>
            <span className="font-mono font-bold text-orange-600">
              ₹{fmt(result.totalTax)}
            </span>
          </div>

          <div className="flex items-baseline justify-between pt-3 border-t border-[var(--border)]">
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
              Grand Total
            </span>
            <span className="text-2xl font-black font-mono text-[var(--foreground)]">
              ₹{fmt(result.grandTotal)}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-3.5 text-xs">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--muted-foreground)] mb-1">
            Amount in Words (Indian Format)
          </span>
          <p className="font-semibold text-[var(--foreground)] leading-relaxed">
            {formatAmountInWords(result.grandTotal, '₹')}
          </p>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. Interactive Indian Rupees Amount to Words Converter                     */
/* -------------------------------------------------------------------------- */
const AmountToWordsWidget: React.FC = () => {
  const [rawInput, setRawInput] = useState<string>('125450.50');
  const [currency, setCurrency] = useState<'₹' | '$' | '€' | '£'>('₹');
  const [copied, setCopied] = useState(false);

  const numericValue = Math.max(
    0,
    Math.min(999999999999, parseFloat(rawInput.replace(/,/g, '')) || 0)
  );
  const wordsOutput = useMemo(
    () => formatAmountInWords(numericValue, currency),
    [numericValue, currency]
  );

  const formattedFigure = useMemo(() => {
    const locale = currency === '₹' ? 'en-IN' : 'en-US';
    return `${currency}${numericValue.toLocaleString(locale, {
      minimumFractionDigits: numericValue % 1 !== 0 ? 2 : 0,
      maximumFractionDigits: 2,
    })}`;
  }, [numericValue, currency]);

  const handleCopy = () => {
    try {
      navigator.clipboard.writeText(wordsOutput);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 sm:p-7 space-y-6 shadow-sm">
      <div className="grid grid-cols-1 md:grid-cols-[1fr_180px] gap-4">
        <div className="space-y-2">
          <label
            htmlFor="words-amount-input"
            className="block text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]"
          >
            Enter Numeric Amount
          </label>
          <input
            id="words-amount-input"
            type="text"
            inputMode="decimal"
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value.replace(/[^0-9.,]/g, ''))}
            placeholder="e.g., 125450.50"
            className="w-full px-4 py-3 rounded-xl border border-[var(--border)] bg-[var(--background)] font-mono text-lg font-bold text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/25 focus:border-[var(--primary)]"
          />
        </div>

        <div className="space-y-2">
          <label
            htmlFor="words-currency-select"
            className="block text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]"
          >
            Currency
          </label>
          <select
            id="words-currency-select"
            value={currency}
            onChange={(e) => setCurrency(e.target.value as '₹' | '$' | '€' | '£')}
            className="w-full px-3.5 py-3 rounded-xl border border-[var(--border)] bg-[var(--background)] text-sm font-bold text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/25 focus:border-[var(--primary)]"
          >
            <option value="₹">₹ INR (Rupees &amp; Paise)</option>
            <option value="$">$ USD (Dollars &amp; Cents)</option>
            <option value="€">€ EUR (Euros &amp; Cents)</option>
            <option value="£">£ GBP (Pounds &amp; Pence)</option>
          </select>
        </div>
      </div>

      {/* Quick Indian Example Chips */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-semibold text-[var(--muted-foreground)]">Examples:</span>
        {[
          { label: '₹35,400', value: '35400' },
          { label: '₹1,25,000 (1.25 Lakh)', value: '125000' },
          { label: '₹12,50,750.50', value: '1250750.50' },
          { label: '₹1,05,00,000 (1.05 Crore)', value: '10500000' },
        ].map((ex) => (
          <button
            key={ex.value}
            type="button"
            onClick={() => {
              setCurrency('₹');
              setRawInput(ex.value);
            }}
            className="px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--background)] hover:border-orange-500/40 text-[11px] font-mono text-[var(--muted-foreground)] hover:text-[var(--foreground)] cursor-pointer transition-colors"
          >
            {ex.label}
          </button>
        ))}
      </div>

      {/* Output Box */}
      <div className="rounded-2xl border border-orange-500/25 bg-orange-500/5 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-orange-600">
              Spelled-Out Amount (Indian Numbering System)
            </p>
            <p className="text-xs font-mono text-[var(--muted-foreground)] mt-0.5">
              Figure: {formattedFigure}
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-xs font-bold cursor-pointer transition-colors"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Copied Words</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Words</span>
              </>
            )}
          </button>
        </div>

        <p className="text-base sm:text-xl font-extrabold text-[var(--foreground)] leading-snug">
          {wordsOutput}
        </p>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. Interactive UPI QR Code Generator                                       */
/* -------------------------------------------------------------------------- */
const UpiQrGeneratorWidget: React.FC = () => {
  const [upiId, setUpiId] = useState<string>('yourshop@okhdfcbank');
  const [payeeName, setPayeeName] = useState<string>('Meera Boutique & Tailors');
  const [amountStr, setAmountStr] = useState<string>('1500');
  const [note, setNote] = useState<string>('Invoice INV-2026-014');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedUri, setCopiedUri] = useState(false);

  const validVpa = isValidUpiId(upiId);
  const parsedAmount = parseFloat(amountStr) > 0 ? parseFloat(amountStr) : undefined;

  const upiUri = useMemo(() => {
    if (!validVpa) return '';
    return buildUpiUri({
      upiId,
      payeeName: payeeName || 'Merchant',
      amount: parsedAmount,
      currency: 'INR',
      transactionNote: note || 'Payment',
    });
  }, [upiId, payeeName, parsedAmount, note, validVpa]);

  useEffect(() => {
    let active = true;
    if (!upiUri) {
      setQrDataUrl('');
      return;
    }
    generateUpiQrDataUrl(upiUri, 360).then((url) => {
      if (active) setQrDataUrl(url);
    });
    return () => {
      active = false;
    };
  }, [upiUri]);

  const handleDownloadPng = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    const safeName = (payeeName || 'upi-qr')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    link.download = `${safeName || 'invobill'}-upi-qr.png`;
    link.click();
  };

  const handleCopyLink = () => {
    if (!upiUri) return;
    try {
      navigator.clipboard.writeText(upiUri);
      setCopiedUri(true);
      setTimeout(() => setCopiedUri(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] gap-6 items-start">
      {/* Left Inputs */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 sm:p-6 space-y-4 shadow-sm">
        <div className="space-y-1.5">
          <label
            htmlFor="upi-vpa-input"
            className="block text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]"
          >
            Your UPI ID (VPA) *
          </label>
          <input
            id="upi-vpa-input"
            type="text"
            value={upiId}
            onChange={(e) => setUpiId(e.target.value)}
            placeholder="name@okhdfcbank or phone@ybl"
            className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] font-mono text-sm font-semibold text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/25 focus:border-[var(--primary)]"
          />
          {!validVpa && upiId.trim().length > 0 && (
            <p className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>Enter a valid UPI ID in username@bank format (e.g., name@okaxis).</span>
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="upi-payee-input"
            className="block text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]"
          >
            Payee / Shop / Business Name *
          </label>
          <input
            id="upi-payee-input"
            type="text"
            value={payeeName}
            onChange={(e) => setPayeeName(e.target.value)}
            placeholder="Your Business or Name"
            maxLength={80}
            className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-sm font-semibold text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/25 focus:border-[var(--primary)]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label
              htmlFor="upi-amount-input"
              className="block text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]"
            >
              Fixed Amount in ₹ (Optional)
            </label>
            <input
              id="upi-amount-input"
              type="number"
              min="0"
              step="any"
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value)}
              placeholder="Leave blank for open QR"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] font-mono text-sm font-semibold text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/25 focus:border-[var(--primary)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="upi-note-input"
              className="block text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]"
            >
              Bill / Reference Note
            </label>
            <input
              id="upi-note-input"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Invoice # or Order Ref"
              maxLength={60}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-sm text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/25 focus:border-[var(--primary)]"
            />
          </div>
        </div>

        <p className="text-[11px] text-[var(--muted-foreground)] leading-relaxed pt-1">
          Privacy note: Your UPI QR code is generated 100% locally in your browser. Always test-scan with your own UPI app before printing or sharing.
        </p>
      </div>

      {/* Right Live Scannable QR Preview */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6 flex flex-col items-center text-center gap-4 shadow-sm">
        <div className="space-y-1">
          <p className="text-[11px] font-bold uppercase tracking-wider text-orange-600">
            Scan &amp; Pay via UPI
          </p>
          <p className="text-sm font-extrabold text-[var(--foreground)]">
            {payeeName || 'Your Business Name'}
          </p>
          <p className="text-xs font-mono text-[var(--muted-foreground)]">
            {validVpa ? upiId.trim() : 'Enter a valid UPI ID to generate QR'}
          </p>
        </div>

        <div className="w-56 h-56 rounded-2xl border border-[var(--border)] bg-white p-3 flex items-center justify-center shadow-inner">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`Scannable UPI QR code for ${payeeName || upiId}`}
              width={200}
              height={200}
              className="w-full h-full object-contain"
            />
          ) : (
            <div className="flex flex-col items-center gap-2 text-zinc-400 text-xs px-4">
              <QrCode className="w-10 h-10 opacity-40" />
              <span>Enter a valid UPI ID (e.g., name@okaxis)</span>
            </div>
          )}
        </div>

        {parsedAmount && validVpa ? (
          <p className="text-sm font-mono font-extrabold text-[var(--foreground)]">
            Locked Amount: ₹{parsedAmount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </p>
        ) : (
          <p className="text-xs text-[var(--muted-foreground)]">
            Open QR · Customer enters amount in GPay, PhonePe, Paytm or BHIM
          </p>
        )}

        <div className="flex flex-wrap items-center justify-center gap-2.5 w-full pt-1">
          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={!qrDataUrl}
            className="flex-1 min-w-[150px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] disabled:opacity-40 text-white text-xs font-bold cursor-pointer transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Download PNG</span>
          </button>

          <button
            type="button"
            onClick={handleCopyLink}
            disabled={!upiUri}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] hover:bg-[var(--muted)] disabled:opacity-40 text-xs font-semibold text-[var(--foreground)] cursor-pointer transition-colors"
          >
            {copiedUri ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span>Copied URI</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy UPI URI</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. Interactive Invoice Number Generator (Indian FY & GST ≤16 Chars)        */
/* -------------------------------------------------------------------------- */
const InvoiceNumberGeneratorWidget: React.FC = () => {
  const [prefix, setPrefix] = useState<string>('INV');
  const [separator, setSeparator] = useState<'/' | '-'>('/');
  const [periodSegment, setPeriodSegment] = useState<string>('26-27');
  const [startNum, setStartNum] = useState<number>(1);
  const [padLength, setPadLength] = useState<number>(3);
  const [batchCount, setBatchCount] = useState<number>(8);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const generatedNumbers = useMemo(() => {
    const cleanPrefix = prefix.trim().toUpperCase();
    const cleanPeriod = periodSegment.trim().toUpperCase();
    const safeStart = Math.max(1, Math.floor(Number(startNum) || 1));
    const safePad = Math.max(1, Math.min(6, Math.floor(Number(padLength) || 3)));
    const safeCount = Math.max(1, Math.min(20, Math.floor(Number(batchCount) || 5)));

    return Array.from({ length: safeCount }, (_, idx) => {
      const seq = String(safeStart + idx).padStart(safePad, '0');
      const parts = [cleanPrefix, cleanPeriod, seq].filter(Boolean);
      return parts.join(separator);
    });
  }, [prefix, separator, periodSegment, startNum, padLength, batchCount]);

  const sampleLongest = generatedNumbers[generatedNumbers.length - 1] || '';
  const isGstLengthOk = sampleLongest.length > 0 && sampleLongest.length <= 16;
  const isGstCharsOk = /^[A-Za-z0-9/-]+$/.test(sampleLongest);
  const isGstCompliantFormat = isGstLengthOk && isGstCharsOk;

  const copyText = (text: string, key: string) => {
    try {
      navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] gap-6 items-start">
      {/* Left Configuration */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 sm:p-6 space-y-5 shadow-sm">
        <div className="space-y-2">
          <span className="block text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]">
            Indian Numbering Presets
          </span>
          <div className="flex flex-wrap gap-2">
            {[
              { label: 'Indian FY (INV/26-27/001)', p: 'INV', sep: '/' as const, per: '26-27', pad: 3 },
              { label: 'GST Tax (GST/26-27/001)', p: 'GST', sep: '/' as const, per: '26-27', pad: 3 },
              { label: 'Monthly (INV-202611-001)', p: 'INV', sep: '-' as const, per: '202611', pad: 3 },
              { label: 'Simple (BILL-0001)', p: 'BILL', sep: '-' as const, per: '', pad: 4 },
            ].map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setPrefix(preset.p);
                  setSeparator(preset.sep);
                  setPeriodSegment(preset.per);
                  setPadLength(preset.pad);
                }}
                className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--background)] hover:border-orange-500/40 text-[11px] font-semibold text-[var(--foreground)] cursor-pointer transition-colors"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label
              htmlFor="invnum-prefix"
              className="block text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]"
            >
              Prefix
            </label>
            <input
              id="invnum-prefix"
              type="text"
              maxLength={8}
              value={prefix}
              onChange={(e) => setPrefix(e.target.value)}
              placeholder="INV"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] font-mono text-sm font-bold text-[var(--foreground)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="invnum-period"
              className="block text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]"
            >
              FY / Date Segment (Optional)
            </label>
            <input
              id="invnum-period"
              type="text"
              maxLength={8}
              value={periodSegment}
              onChange={(e) => setPeriodSegment(e.target.value)}
              placeholder="26-27"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] font-mono text-sm font-bold text-[var(--foreground)]"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="space-y-1.5">
            <label
              htmlFor="invnum-sep"
              className="block text-[11px] font-bold uppercase tracking-wider text-[var(--muted-foreground)]"
            >
              Separator
            </label>
            <select
              id="invnum-sep"
              value={separator}
              onChange={(e) => setSeparator(e.target.value as '/' | '-')}
              className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] font-mono text-sm font-bold text-[var(--foreground)]"
            >
              <option value="/">Slash (/)</option>
              <option value="-">Hyphen (-)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="invnum-start"
              className="block text-[11px] font-bold uppercase tracking-wider text-[var(--muted-foreground)]"
            >
              Start #
            </label>
            <input
              id="invnum-start"
              type="number"
              min="1"
              max="999999"
              value={startNum}
              onChange={(e) => setStartNum(Math.max(1, parseInt(e.target.value, 10) || 1))}
              className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] font-mono text-sm font-bold text-[var(--foreground)]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="invnum-pad"
              className="block text-[11px] font-bold uppercase tracking-wider text-[var(--muted-foreground)]"
            >
              Digits
            </label>
            <select
              id="invnum-pad"
              value={padLength}
              onChange={(e) => setPadLength(parseInt(e.target.value, 10))}
              className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] font-mono text-sm font-bold text-[var(--foreground)]"
            >
              <option value={3}>3 (001)</option>
              <option value={4}>4 (0001)</option>
              <option value={5}>5 (00001)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="invnum-batch"
              className="block text-[11px] font-bold uppercase tracking-wider text-[var(--muted-foreground)]"
            >
              Count
            </label>
            <input
              id="invnum-batch"
              type="number"
              min="1"
              max="20"
              value={batchCount}
              onChange={(e) =>
                setBatchCount(Math.max(1, Math.min(20, parseInt(e.target.value, 10) || 1)))
              }
              className="w-full px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] font-mono text-sm font-bold text-[var(--foreground)]"
            />
          </div>
        </div>

        {/* GST 16-char Compliance Check */}
        <div
          className={`rounded-xl border p-3.5 text-xs flex items-start gap-2.5 ${
            isGstCompliantFormat
              ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-800 dark:text-emerald-300'
              : 'border-amber-500/30 bg-amber-500/5 text-amber-800 dark:text-amber-300'
          }`}
        >
          {isGstCompliantFormat ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
          )}
          <div>
            <p className="font-bold">
              {isGstCompliantFormat
                ? `GST Format Ready (${sampleLongest.length}/16 characters)`
                : `Check GST Format (${sampleLongest.length}/16 characters)`}
            </p>
            <p className="opacity-90 mt-0.5">
              {isGstCompliantFormat
                ? 'Within the 16-character Indian GST limit using only A–Z, 0–9, hyphen (-), or slash (/).'
                : 'Keep invoice numbers ≤16 characters and use only letters, digits, hyphens (-), or slashes (/).'}
            </p>
          </div>
        </div>
      </div>

      {/* Right Generated Sequential List */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 sm:p-6 space-y-4 shadow-sm">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border)]">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-orange-600">
              Sequential Batch ({generatedNumbers.length})
            </p>
            <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
              Click any number to copy it instantly
            </p>
          </div>
          <button
            type="button"
            onClick={() => copyText(generatedNumbers.join('\n'), 'all')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-xs font-bold cursor-pointer transition-colors"
          >
            {copiedKey === 'all' ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Copied All</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy All</span>
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-72 overflow-y-auto pr-1">
          {generatedNumbers.map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => copyText(code, code)}
              className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] hover:border-orange-500/40 text-left cursor-pointer transition-colors"
            >
              <span className="font-mono text-xs sm:text-sm font-bold text-[var(--foreground)] truncate">
                {code}
              </span>
              {copiedKey === code ? (
                <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-[var(--muted-foreground)] shrink-0" />
              )}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Reusable Page Shell for all /tools/:slug Routes                            */
/* -------------------------------------------------------------------------- */
export const FreeToolPage: React.FC<FreeToolPageProps> = ({ tool, onNavigate }) => {
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const relatedTemplate = getTemplateBySlug(tool.relatedTemplateSlug);
  const otherTools = FREE_TOOLS.filter((t) => t.slug !== tool.slug);

  useEffect(() => {
    setOpenFaqIdx(0);
  }, [tool.slug]);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <main className="min-h-[75vh] bg-[var(--background)] text-[var(--foreground)]">
      {/* Breadcrumb + Hero + Interactive Tool Widget */}
      <section className="px-5 sm:px-6 pt-8 pb-14 border-b border-[var(--border)] bg-grid-mesh">
        <div className="max-w-6xl mx-auto space-y-8">
          <nav aria-label="Breadcrumb" className="text-xs text-[var(--muted-foreground)]">
            <ol className="flex items-center gap-1.5 flex-wrap">
              {tool.meta.breadcrumbs.map((crumb, idx) => {
                const isLast = idx === tool.meta.breadcrumbs.length - 1;
                return (
                  <React.Fragment key={crumb.path}>
                    {idx > 0 && (
                      <li aria-hidden="true">
                        <ChevronRight className="w-3.5 h-3.5" />
                      </li>
                    )}
                    <li aria-current={isLast ? 'page' : undefined}>
                      {isLast ? (
                        <span className="font-semibold text-[var(--foreground)]">{crumb.name}</span>
                      ) : (
                        <a
                          href={crumb.path}
                          onClick={(e) => handleLinkClick(e, crumb.path)}
                          className="hover:text-[var(--foreground)] transition-colors"
                        >
                          {crumb.name}
                        </a>
                      )}
                    </li>
                  </React.Fragment>
                );
              })}
            </ol>
          </nav>

          <div className="max-w-3xl space-y-4">
            <p className="text-xs font-bold uppercase tracking-wider text-orange-600">
              {tool.badge} · Free Online Utility · No Signup
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-[2.65rem] font-extrabold tracking-tight leading-[1.14] text-[#1A202C] dark:text-white">
              {tool.meta.h1}
            </h1>
            <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--muted-foreground)]">
              <span className="inline-flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-orange-600" />
                <span>
                  By <strong className="text-[var(--foreground)]">{FOUNDER_NAME}</strong> ·{' '}
                  {FOUNDER_ROLE}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-orange-600" />
                <span>
                  Last updated:{' '}
                  <time
                    dateTime={LAST_UPDATED_ISO}
                    className="font-semibold text-[var(--foreground)]"
                  >
                    {LAST_UPDATED_DISPLAY}
                  </time>
                </span>
              </span>
            </div>
            <p className="text-sm sm:text-base text-[var(--muted-foreground)] leading-relaxed">
              {tool.summary}
            </p>
          </div>

          {/* Interactive Client-Side Tool */}
          {tool.slug === 'gst-calculator' && <GstCalculatorWidget />}
          {tool.slug === 'amount-to-words' && <AmountToWordsWidget />}
          {tool.slug === 'upi-qr-generator' && <UpiQrGeneratorWidget />}
          {tool.slug === 'invoice-number-generator' && <InvoiceNumberGeneratorWidget />}
        </div>
      </section>

      {/* AEO Direct Question + 3-Step Guide + CTA */}
      <section className="px-5 sm:px-6 py-12 sm:py-16">
        <div className="max-w-4xl mx-auto space-y-10">
          <div className="space-y-3">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--foreground)]">
              {tool.introQuestion}
            </h2>
            <p className="text-sm sm:text-base text-[var(--foreground)]/90 leading-relaxed">
              {tool.introAnswer}
            </p>
          </div>

          <div className="space-y-5">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--foreground)]">
              How to use {tool.shortTitle} in 3 steps
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {tool.howItWorksSteps.map((step, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 space-y-2.5"
                >
                  <span className="inline-flex w-8 h-8 rounded-xl bg-orange-500/10 text-orange-600 font-mono font-bold text-xs items-center justify-center">
                    0{idx + 1}
                  </span>
                  <h3 className="text-sm sm:text-base font-bold text-[var(--foreground)]">
                    {step.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[var(--muted-foreground)] leading-relaxed">
                    {step.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* CTA into Full Invoice Generator / Related Template */}
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-extrabold text-[var(--foreground)]">
                Ready to send a clean PDF invoice?
              </p>
              <p className="text-xs sm:text-sm text-[var(--muted-foreground)]">
                Create an invoice with automatic GST math, Indian Amount in Words, and UPI QR—no signup required.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <a
                href="/invoice-generator"
                onClick={(e) => handleLinkClick(e, '/invoice-generator')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-xs font-bold transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Open Invoice Generator</span>
              </a>
              {relatedTemplate && (
                <a
                  href={relatedTemplate.path}
                  onClick={(e) => handleLinkClick(e, relatedTemplate.path)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] hover:bg-[var(--muted)] text-xs font-semibold text-[var(--foreground)] transition-colors"
                >
                  <span>{relatedTemplate.shortTitle}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>

          <div className="p-4 sm:p-5 rounded-2xl border border-amber-500/25 bg-amber-500/5 text-xs sm:text-sm text-[var(--muted-foreground)] leading-relaxed">
            <strong className="text-[var(--foreground)]">Important GST note:</strong>{' '}
            {GST_DISCLAIMER}
          </div>
        </div>
      </section>

      {/* Tool FAQs */}
      <section className="px-5 sm:px-6 py-12 sm:py-16 border-t border-[var(--border)] bg-[var(--card)]">
        <div className="max-w-4xl mx-auto space-y-6">
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--foreground)]">
            {tool.shortTitle} FAQs
          </h2>
          <div className="divide-y divide-[var(--border)] border border-[var(--border)] rounded-2xl bg-[var(--background)] overflow-hidden">
            {tool.faqs.map((faq, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div key={idx}>
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 cursor-pointer hover:bg-[var(--muted)]/50 transition-colors"
                  >
                    <h3 className="text-sm sm:text-base font-bold text-[var(--foreground)]">
                      {faq.question}
                    </h3>
                    <ChevronDown
                      className={`w-4 h-4 text-[var(--muted-foreground)] shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-xs sm:text-sm text-[var(--muted-foreground)] leading-relaxed">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Related Free Tools */}
      <section className="px-5 sm:px-6 py-12 border-t border-[var(--border)]">
        <div className="max-w-6xl mx-auto space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-extrabold text-[var(--foreground)]">
              More Free Indian Billing &amp; GST Tools
            </h2>
            <a
              href="/tools"
              onClick={(e) => handleLinkClick(e, '/tools')}
              className="text-xs font-bold text-orange-600 hover:underline inline-flex items-center gap-1"
            >
              <span>View all free tools</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </a>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {otherTools.map((other) => (
              <a
                key={other.slug}
                href={other.path}
                onClick={(e) => handleLinkClick(e, other.path)}
                className="p-4 rounded-xl border border-[var(--border)] bg-[var(--card)] hover:border-orange-500/40 transition-colors flex flex-col justify-between gap-2"
              >
                <div>
                  <span className="text-[11px] font-mono font-bold text-orange-600">
                    {other.badge}
                  </span>
                  <p className="text-sm font-bold text-[var(--foreground)] mt-0.5">
                    {other.name}
                  </p>
                </div>
                <span className="text-xs text-orange-600 font-semibold inline-flex items-center gap-1">
                  <span>Open free tool</span>
                  <ArrowRight className="w-3 h-3" />
                </span>
              </a>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
};
