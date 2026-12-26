import * as XLSX from 'xlsx';
import type { IndicatorType, PaymentType, RiskLevel } from '../types';

export interface ExtractedIndicatorCandidate {
  type: IndicatorType;
  value: string;
  normalizedValue: string;
  sourceField: string;
  occurrences: number;
  riskScore: number;
  riskLevel: RiskLevel;
}

export interface RiskWeightsConfig {
  urlWeight: number;
  upiWeight: number;
  suspiciousKeywordWeight: number;
  highAbuseTldWeight: number;
  telegramWhatsappWeight: number;
  ipLiteralWeight: number;
  highThreshold: number;
  criticalThreshold: number;
}

export const DEFAULT_RISK_WEIGHTS: RiskWeightsConfig = {
  urlWeight: 18,
  upiWeight: 22,
  suspiciousKeywordWeight: 16,
  highAbuseTldWeight: 20,
  telegramWhatsappWeight: 14,
  ipLiteralWeight: 18,
  highThreshold: 60,
  criticalThreshold: 80,
};

export function riskLevelFromScore(
  score: number,
  weights: RiskWeightsConfig = DEFAULT_RISK_WEIGHTS
): RiskLevel {
  if (score >= weights.criticalThreshold) return 'critical';
  if (score >= weights.highThreshold) return 'high';
  if (score >= 30) return 'medium';
  return 'low';
}

const SUSPICIOUS_KEYWORDS = [
  'kyc',
  'verify',
  'urgent',
  'refund',
  'reward',
  'bonus',
  'loan',
  'task',
  'investment',
  'double',
  'telegram',
  'customs',
  'arrest',
  'otp',
  'update',
  'block',
  'suspended',
];

const HIGH_ABUSE_TLDS = ['.xyz', '.top', '.vip', '.click', '.loan', '.work', '.shop', '.buzz', '.tk', '.ml', '.gq', '.cf', '.icu'];

function scoreIndicator(
  type: IndicatorType,
  value: string,
  weights: RiskWeightsConfig = DEFAULT_RISK_WEIGHTS
): number {
  let score = 20;
  const lower = value.toLowerCase();
  if (type === 'payment_link') score += weights.upiWeight + 15;
  if (type === 'upi') score += weights.upiWeight;
  if (type === 'url' || type === 'domain') score += weights.urlWeight;
  if (type === 'ip') score += weights.ipLiteralWeight;
  if (type === 'telegram' || type === 'whatsapp') score += weights.telegramWhatsappWeight;
  if (SUSPICIOUS_KEYWORDS.some((kw) => lower.includes(kw))) {
    score += weights.suspiciousKeywordWeight;
  }
  if (HIGH_ABUSE_TLDS.some((tld) => lower.includes(tld))) {
    score += weights.highAbuseTldWeight;
  }
  return Math.min(100, score);
}

const URL_REGEX = /\bhttps?:\/\/[^\s"'<>)\]]+/gi;
const PAYMENT_LINK_REGEX = /\b(?:upi:\/\/pay\?[^\s"'<>]+|https?:\/\/(?:rzp\.io|paytm\.me|phon\.pe|gpay\.app\.goo\.gl|billdesk\.com|cashfree\.com|payu\.in)[^\s"'<>]*)/gi;
const EMAIL_REGEX = /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g;
const UPI_REGEX = /\b[a-zA-Z0-9._-]{2,64}@(?:ybl|ibl|axl|okaxis|okhdfcbank|okicici|oksbi|paytm|upi|apl|fbl|kotak|barodampay|sbi|icici|hdfcbank|cnrb|unionbank|indus|airtel|jio)\b/gi;
const IP_REGEX = /\b(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\b/g;
const DOMAIN_REGEX = /\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:com|in|co\.in|org|net|xyz|top|vip|click|loan|work|shop|buzz|tk|ml|gq|cf|icu|info|site|online|app|me|io|pro)\b/gi;
const PHONE_REGEX = /(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g;
const TELEGRAM_REGEX = /(?:https?:\/\/)?t\.me\/[a-zA-Z0-9_]{4,40}|(?:telegram\s*[:@-]\s*@?[a-zA-Z0-9_]{4,40})/gi;
const WHATSAPP_REGEX = /(?:https?:\/\/)?(?:wa\.me\/|chat\.whatsapp\.com\/)[a-zA-Z0-9+_/-]{4,60}/gi;
const SOCIAL_REGEX = /(?:https?:\/\/)?(?:instagram\.com|facebook\.com|fb\.com|x\.com|twitter\.com|linkedin\.com\/in)\/[a-zA-Z0-9._-]{2,60}/gi;

export function extractIndicatorsFromFields(
  fields: Array<{ sourceField: string; text: string }>,
  weights: RiskWeightsConfig = DEFAULT_RISK_WEIGHTS
): ExtractedIndicatorCandidate[] {
  const map = new Map<string, ExtractedIndicatorCandidate>();

  const add = (type: IndicatorType, raw: string, sourceField: string) => {
    const value = raw.trim().replace(/[.,;]+$/, '');
    if (value.length < 3 || value.length > 900) return;
    const normalizedValue = value.toLowerCase();
    const key = `${type}:${normalizedValue}`;
    const existing = map.get(key);
    if (existing) {
      existing.occurrences += 1;
      existing.riskScore = Math.min(100, existing.riskScore + 4);
      existing.riskLevel = riskLevelFromScore(existing.riskScore, weights);
    } else {
      const score = scoreIndicator(type, value, weights);
      map.set(key, {
        type,
        value,
        normalizedValue,
        sourceField,
        occurrences: 1,
        riskScore: score,
        riskLevel: riskLevelFromScore(score, weights),
      });
    }
  };

  for (const { sourceField, text } of fields) {
    if (!text) continue;
    (text.match(PAYMENT_LINK_REGEX) || []).forEach((m) => add('payment_link', m, sourceField));
    (text.match(WHATSAPP_REGEX) || []).forEach((m) => add('whatsapp', m, sourceField));
    (text.match(TELEGRAM_REGEX) || []).forEach((m) => add('telegram', m, sourceField));
    (text.match(SOCIAL_REGEX) || []).forEach((m) => add('social', m, sourceField));
    (text.match(URL_REGEX) || []).forEach((m) => {
      if (!/rzp\.io|paytm\.me|phon\.pe|wa\.me|t\.me|instagram\.com|facebook\.com|x\.com|twitter\.com/i.test(m)) {
        add('url', m, sourceField);
      }
    });
    (text.match(UPI_REGEX) || []).forEach((m) => add('upi', m, sourceField));
    (text.match(EMAIL_REGEX) || []).forEach((m) => {
      if (!UPI_REGEX.test(m)) add('email', m, sourceField);
      UPI_REGEX.lastIndex = 0;
    });
    (text.match(IP_REGEX) || []).forEach((m) => add('ip', m, sourceField));
    (text.match(DOMAIN_REGEX) || []).forEach((m) => {
      const lower = m.toLowerCase();
      if (!lower.includes('@') && !['gmail.com', 'yahoo.com', 'outlook.com', 'hotmail.com'].includes(lower)) {
        add('domain', m, sourceField);
      }
    });
    (text.match(PHONE_REGEX) || []).forEach((m) => {
      const digits = m.replace(/\D/g, '');
      if (digits.length >= 10 && digits.length <= 12) {
        add('phone', m.replace(/\s+/g, ''), sourceField);
      }
    });
  }

  return Array.from(map.values()).sort((a, b) => b.riskScore - a.riskScore);
}

export interface ExplainableRiskResult {
  riskScore: number;
  riskLevel: RiskLevel;
  confidence: number;
  redFlags: Array<{ label: string; contribution: number; evidence: string }>;
  explanation: string;
}

export function evaluateExplainableRisk(
  input: {
    description: string;
    additionalInfo?: string;
    indicators: ExtractedIndicatorCandidate[];
    amountLost?: number;
  },
  weights: RiskWeightsConfig = DEFAULT_RISK_WEIGHTS
): ExplainableRiskResult {
  const combined = `${input.description} ${input.additionalInfo || ''}`.toLowerCase();
  const redFlags: Array<{ label: string; contribution: number; evidence: string }> = [];
  let score = 8;

  const urlCount = input.indicators.filter((i) => i.type === 'url' || i.type === 'domain').length;
  if (urlCount > 0) {
    const c = Math.min(28, weights.urlWeight + (urlCount - 1) * 5);
    redFlags.push({ label: 'External URL / domain artifact present', contribution: c, evidence: `${urlCount} indicator(s) detected` });
    score += c;
  }

  const upiCount = input.indicators.filter((i) => i.type === 'upi' || i.type === 'payment_link').length;
  if (upiCount > 0) {
    const c = Math.min(30, weights.upiWeight + (upiCount - 1) * 4);
    redFlags.push({ label: 'Direct payment/UPI collection channel', contribution: c, evidence: `${upiCount} payment handle(s)/link(s)` });
    score += c;
  }

  const msgCount = input.indicators.filter((i) => i.type === 'telegram' || i.type === 'whatsapp').length;
  if (msgCount > 0) {
    const c = weights.telegramWhatsappWeight;
    redFlags.push({ label: 'Off-platform messaging channel (Telegram/WhatsApp)', contribution: c, evidence: `${msgCount} handle(s) linked` });
    score += c;
  }

  const kwMatches = SUSPICIOUS_KEYWORDS.filter((kw) => combined.includes(kw));
  if (kwMatches.length > 0) {
    const c = Math.min(26, weights.suspiciousKeywordWeight + Math.max(0, kwMatches.length - 1) * 4);
    redFlags.push({
      label: 'Social-engineering / urgency phrasing',
      contribution: c,
      evidence: kwMatches.slice(0, 5).join(', '),
    });
    score += c;
  }

  if (input.indicators.some((i) => HIGH_ABUSE_TLDS.some((t) => i.normalizedValue.includes(t)))) {
    redFlags.push({
      label: 'High-abuse top-level domain detected',
      contribution: weights.highAbuseTldWeight,
      evidence: 'Observed TLD associated with elevated abuse reports',
    });
    score += weights.highAbuseTldWeight;
  }

  if (input.indicators.some((i) => i.type === 'ip')) {
    redFlags.push({
      label: 'Raw IP address reference',
      contribution: weights.ipLiteralWeight,
      evidence: 'Direct IP literal used instead of verified domain',
    });
    score += weights.ipLiteralWeight;
  }

  if ((input.amountLost || 0) >= 50000) {
    redFlags.push({
      label: 'Elevated reported financial loss',
      contribution: 15,
      evidence: `Reported loss: INR ${(input.amountLost || 0).toLocaleString('en-IN')}`,
    });
    score += 15;
  }

  const finalScore = Math.min(100, Math.max(0, score));
  const riskLevel = riskLevelFromScore(finalScore, weights);
  const confidence = Math.min(94, 52 + redFlags.length * 7 + Math.min(12, input.indicators.length * 2));

  const explanation =
    redFlags.length > 0
      ? `Weighted assessment produced a ${finalScore}% (${riskLevel.toUpperCase()}) risk score based on ${redFlags.length} observable indicator(s). This score represents an analytical signal requiring human reviewer confirmation, not proof of malicious intent.`
      : 'Minimal automated risk indicators were observed. Manual analyst review is recommended if contextual suspicion exists.';

  return { riskScore: finalScore, riskLevel, confidence, redFlags, explanation };
}

export function classifyPaymentIndicator(raw: string): {
  paymentType: PaymentType;
  provider: string;
  riskScore: number;
  riskLevel: RiskLevel;
  redFlags: string[];
  explanation: string;
} {
  const value = raw.trim();
  const lower = value.toLowerCase();
  const redFlags: string[] = [];
  let paymentType: PaymentType = 'Bank Transfer';
  let provider = 'Unidentified';
  let riskScore = 24;

  if (lower.startsWith('upi://') || lower.includes('qr')) {
    paymentType = 'UPI QR';
    provider = 'NPCI UPI Deep Link / QR';
    riskScore = 58;
    redFlags.push('Direct UPI QR/deep-link collect intent detected');
  } else if (/@(?:ybl|ibl|axl|okaxis|okhdfcbank|okicici|oksbi|paytm|upi|apl|fbl|kotak|sbi|icici|hdfcbank|airtel|jio)/i.test(lower)) {
    paymentType = 'UPI';
    const handle = lower.split('@')[1] || '';
    provider = handle.toUpperCase();
    riskScore = 48;
    if (/(?:kyc|verify|refund|help|care|support|loan|task|job|vip|bonus)/.test(lower)) {
      riskScore += 32;
      redFlags.push('UPI handle contains impersonation or lure keywords');
    }
  } else if (/rzp\.io|paytm\.me|phon\.pe|cashfree|payu|razorpay|billdesk/.test(lower)) {
    paymentType = 'Payment Link';
    provider = 'Hosted Payment Link';
    riskScore = 62;
    redFlags.push('Shortened or third-party payment link requires merchant verification');
  } else if (/\b(?:bc1[a-z0-9]{20,}|0x[a-f0-9]{40}|t[a-z0-9]{33}|usdt|btc|eth|crypto|binance|trc20|erc20)\b/i.test(lower)) {
    paymentType = 'Cryptocurrency';
    provider = lower.startsWith('0x') ? 'EVM / Ethereum' : lower.startsWith('bc1') ? 'Bitcoin' : 'Crypto Wallet';
    riskScore = 76;
    redFlags.push('Pseudonymous cryptocurrency transfer reduces chargeback traceability');
  } else if (/gift\s*card|voucher|amazon\s*pay\s*code|google\s*play\s*code|apple\s*card/.test(lower)) {
    paymentType = 'Gift Card';
    provider = 'Prepaid Voucher / Gift Card';
    riskScore = 74;
    redFlags.push('Gift card payment demands are a frequent fraud typology');
  } else if (/imps/.test(lower)) {
    paymentType = 'IMPS';
    provider = 'NPCI IMPS';
    riskScore = 42;
  } else if (/neft/.test(lower)) {
    paymentType = 'NEFT';
    provider = 'RBI NEFT';
    riskScore = 36;
  } else if (/rtgs/.test(lower)) {
    paymentType = 'RTGS';
    provider = 'RBI RTGS (High Value)';
    riskScore = 52;
    redFlags.push('High-value RTGS rail noted');
  } else if (/wallet|mobikwik|freecharge|amazonpay|airtel\s*money|paytm\s*wallet/.test(lower)) {
    paymentType = 'Digital Wallet';
    provider = 'Digital Wallet';
    riskScore = 46;
  } else if (/card|visa|mastercard|rupay|cvv|debit|credit/.test(lower)) {
    paymentType = 'Card';
    provider = 'Payment Card';
    riskScore = 64;
    redFlags.push('Card channel reference; never store full PAN/CVV numbers');
  } else if (/gateway|stripe|paypal|ccavenue/.test(lower)) {
    paymentType = 'Payment Gateway';
    provider = 'Payment Gateway';
    riskScore = 40;
  } else if (/^\d{9,18}$/.test(value.replace(/\s/g, ''))) {
    paymentType = 'Bank Transfer';
    provider = 'Account Number Pattern';
    riskScore = 44;
    redFlags.push('Bank account reference warrants ownership verification with nodal officer');
  }

  riskScore = Math.min(100, riskScore);
  const riskLevel = riskLevelFromScore(riskScore);
  return {
    paymentType,
    provider,
    riskScore,
    riskLevel,
    redFlags: redFlags.length ? redFlags : ['No acute lure tokens detected; verify merchant context'],
    explanation: `Classified as ${paymentType} (${provider}) with an indicative ${riskScore}% (${riskLevel}) risk score. Passive analysis only; no payment action was initiated.`,
  };
}

export async function parseSpreadsheetFile(file: File): Promise<Array<Record<string, string>>> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) return [];
  const sheet = workbook.Sheets[sheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  return rawRows.map((row) => {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(row)) {
      out[k.trim()] = String(v ?? '').trim();
    }
    return out;
  });
}

export function exportRowsToCsv(filename: string, rows: Array<Record<string, unknown>>) {
  if (!rows.length) return;
  const ws = XLSX.utils.json_to_sheet(rows);
  const csv = XLSX.utils.sheet_to_csv(ws);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportRowsToXlsx(filename: string, rows: Array<Record<string, unknown>>, sheetName = 'Data') {
  if (!rows.length) return;
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

export async function computeFileSha256(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function computeTextSha256(text: string): Promise<string> {
  const encoded = new TextEncoder().encode(text);
  const hashBuffer = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
