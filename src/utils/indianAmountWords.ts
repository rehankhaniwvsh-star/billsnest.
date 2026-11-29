const ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];

const TENS = [
  '',
  '',
  'Twenty',
  'Thirty',
  'Forty',
  'Fifty',
  'Sixty',
  'Seventy',
  'Eighty',
  'Ninety',
];

function twoDigitWords(n: number): string {
  if (n === 0) return '';
  if (n < 20) return ONES[n];
  const t = Math.floor(n / 10);
  const o = n % 10;
  return o > 0 ? `${TENS[t]}-${ONES[o]}` : TENS[t];
}

function threeDigitWords(n: number): string {
  if (n === 0) return '';
  const h = Math.floor(n / 100);
  const rem = n % 100;
  if (h > 0 && rem > 0) return `${ONES[h]} Hundred ${twoDigitWords(rem)}`;
  if (h > 0) return `${ONES[h]} Hundred`;
  return twoDigitWords(rem);
}

/**
 * Converts a non-negative integer into Indian Numbering System words
 * (Crore, Lakh, Thousand, Hundred).
 */
export function numberToIndianWords(num: number): string {
  const safe = Math.floor(Math.abs(Number(num) || 0));
  if (safe === 0) return 'Zero';

  const parts: string[] = [];

  const crore = Math.floor(safe / 10000000);
  const remAfterCrore = safe % 10000000;
  if (crore > 0) {
    // Support numbers beyond 99 Crore recursively
    parts.push(`${crore >= 100 ? numberToIndianWords(crore) : twoDigitWords(crore)} Crore`);
  }

  const lakh = Math.floor(remAfterCrore / 100000);
  const remAfterLakh = remAfterCrore % 100000;
  if (lakh > 0) {
    parts.push(`${twoDigitWords(lakh)} Lakh`);
  }

  const thousand = Math.floor(remAfterLakh / 1000);
  const remAfterThousand = remAfterLakh % 1000;
  if (thousand > 0) {
    parts.push(`${twoDigitWords(thousand)} Thousand`);
  }

  if (remAfterThousand > 0) {
    parts.push(threeDigitWords(remAfterThousand));
  }

  return parts.join(' ').trim();
}

const CURRENCY_LABELS: Record<string, { major: string; minor: string }> = {
  '₹': { major: 'Rupees', minor: 'Paise' },
  INR: { major: 'Rupees', minor: 'Paise' },
  '$': { major: 'Dollars', minor: 'Cents' },
  USD: { major: 'Dollars', minor: 'Cents' },
  '€': { major: 'Euros', minor: 'Cents' },
  EUR: { major: 'Euros', minor: 'Cents' },
  '£': { major: 'Pounds', minor: 'Pence' },
  GBP: { major: 'Pounds', minor: 'Pence' },
};

/**
 * Formats an invoice grand total in Indian Numbering System words.
 * Example (INR): 35400 -> "Rupees Thirty-Five Thousand Four Hundred Only"
 * Example (INR): 125450.5 -> "Rupees One Lakh Twenty-Five Thousand Four Hundred Fifty and Fifty Paise Only"
 */
export function formatAmountInWords(amount: number, currencySymbol: string = '₹'): string {
  const clean = Math.max(0, Number(amount) || 0);
  const rounded = Math.round(clean * 100) / 100;
  const whole = Math.floor(rounded);
  const fraction = Math.round((rounded - whole) * 100);

  const label = CURRENCY_LABELS[currencySymbol] || CURRENCY_LABELS['₹'];
  const wholeWords = numberToIndianWords(whole);

  if (fraction > 0) {
    const fractionWords = twoDigitWords(fraction);
    return `${label.major} ${wholeWords} and ${fractionWords} ${label.minor} Only`;
  }

  return `${label.major} ${wholeWords} Only`;
}
