export type UserRole =
  | 'admin'
  | 'senior_officer'
  | 'patrolling_officer'
  | 'analyst'
  | 'reviewer';

export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';

export type CaseStatus =
  | 'open'
  | 'pending_verification'
  | 'under_review'
  | 'verified'
  | 'rejected'
  | 'further_examination'
  | 'benign'
  | 'closed';

export type IndicatorType =
  | 'url'
  | 'domain'
  | 'ip'
  | 'phone'
  | 'email'
  | 'upi'
  | 'payment_link'
  | 'whatsapp'
  | 'telegram'
  | 'social';

export type PaymentType =
  | 'UPI'
  | 'UPI QR'
  | 'Bank Transfer'
  | 'IMPS'
  | 'NEFT'
  | 'RTGS'
  | 'Card'
  | 'Payment Gateway'
  | 'Digital Wallet'
  | 'Cryptocurrency'
  | 'Gift Card'
  | 'Payment Link';

export type NavSection =
  | 'overview'
  | 'indicators'
  | 'risk'
  | 'domains'
  | 'payments'
  | 'evidence'
  | 'verification'
  | 'notices'
  | 'map'
  | 'assistant'
  | 'graph'
  | 'monitoring'
  | 'cases'
  | 'analytics'
  | 'reports'
  | 'audit'
  | 'settings';

export type Language = 'en' | 'ta';
export type ThemeMode = 'light' | 'dark';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  department?: string;
  theme: ThemeMode;
  language: Language;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InvestigationCase {
  id: string;
  caseCode: string;
  title: string;
  category: string;
  district: string;
  riskLevel: RiskLevel;
  riskScore: number;
  status: CaseStatus;
  description: string;
  assignedToUid?: string;
  assignedToName?: string;
  createdByUid: string;
  isSampleData: boolean;
  indicatorCount: number;
  evidenceCount: number;
  detectionDate: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Complaint {
  id: string;
  caseId: string;
  acknowledgementNo: string;
  category: string;
  district: string;
  description: string;
  additionalInfo?: string;
  suspectDetails?: string;
  amountLost?: number;
  complaintDate?: string;
  sourceFile?: string;
  isSampleData: boolean;
  createdByUid: string;
  createdAt?: unknown;
}

export interface Indicator {
  id: string;
  caseId: string;
  complaintId?: string;
  type: IndicatorType;
  value: string;
  normalizedValue: string;
  riskScore: number;
  riskLevel: RiskLevel;
  occurrences: number;
  sourceField: string;
  isSampleData: boolean;
  createdByUid: string;
  createdAt?: unknown;
}

export interface RiskAssessment {
  id: string;
  caseId: string;
  indicatorValue?: string;
  riskScore: number;
  riskLevel: RiskLevel;
  confidence: number;
  redFlags: string[];
  evidenceRefs?: string[];
  explanation: string;
  aiAssisted: boolean;
  createdByUid: string;
  createdAt?: unknown;
}

export interface DomainAnalysis {
  id: string;
  domain: string;
  caseId?: string;
  resolvedIps: string[];
  nameservers: string[];
  mxRecords?: string[];
  txtRecords?: string[];
  sslIssuer?: string;
  sslValidFrom?: string;
  sslValidTo?: string;
  sslAuthorized?: boolean;
  httpStatus?: number;
  redirectUrl?: string;
  similarityTarget?: string;
  similarityScore?: number;
  suspiciousFlags: string[];
  riskScore: number;
  riskLevel: RiskLevel;
  notes?: string;
  createdByUid: string;
  createdAt?: unknown;
}

export interface PaymentAnalysis {
  id: string;
  caseId?: string;
  indicatorValue: string;
  paymentType: PaymentType;
  provider?: string;
  riskScore: number;
  riskLevel: RiskLevel;
  redFlags: string[];
  explanation: string;
  createdByUid: string;
  createdAt?: unknown;
}

export interface EvidenceItem {
  id: string;
  caseId: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  sha256Hash: string;
  originalUrl?: string;
  finalUrl?: string;
  verificationStatus: 'verified' | 'pending' | 'mismatch';
  notes?: string;
  uploadedByUid: string;
  uploadedByName: string;
  createdAt?: unknown;
}

export interface VerificationDecision {
  id: string;
  caseId: string;
  decision: 'accepted' | 'rejected' | 'modified' | 'further_examination' | 'benign';
  previousClassification?: string;
  newClassification?: string;
  remarks: string;
  confirmedRedFlags: string[];
  reviewerUid: string;
  reviewerName: string;
  reviewerRole: string;
  createdAt?: unknown;
}

export interface DraftNotice {
  id: string;
  caseId: string;
  recipientType: 'bank' | 'psp' | 'registrar' | 'telecom';
  recipientName: string;
  legalReference: string;
  subject: string;
  body: string;
  verifiedIndicators: string[];
  status: 'draft' | 'approved';
  approvedByUid?: string;
  approvedByName?: string;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MonitoringTarget {
  id: string;
  domain: string;
  caseId?: string;
  intervalMinutes: number;
  lastStatus: string;
  lastDnsSummary?: string;
  lastSslExpiry?: string;
  lastHttpStatus?: number;
  alertSeverity: 'none' | 'low' | 'medium' | 'high' | 'critical';
  alertMessage?: string;
  active: boolean;
  lastCheckedAt?: string;
  createdByUid: string;
  updatedAt?: unknown;
}

export interface ReportRecord {
  id: string;
  caseId: string;
  title: string;
  format: 'pdf' | 'docx';
  summary?: string;
  generatedByUid: string;
  generatedByName: string;
  createdAt?: unknown;
}

export interface NotificationItem {
  id: string;
  recipientUid: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'critical';
  read: boolean;
  caseId?: string;
  createdAt?: unknown;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId: string;
  details: string;
  createdAt?: unknown;
}

export interface IntelligenceRule {
  id: string;
  ruleKey: string;
  label: string;
  category: 'weight' | 'threshold' | 'detection' | 'monitoring';
  value: number;
  description?: string;
  updatedByUid: string;
  updatedByName: string;
  updatedAt?: unknown;
}

export interface TimelineEvent {
  id: string;
  caseId: string;
  eventType: string;
  title: string;
  details: string;
  actorName: string;
  actorUid: string;
  createdAt?: unknown;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Administrator',
  senior_officer: 'Senior Officer',
  patrolling_officer: 'Cyber Patrolling Officer',
  analyst: 'Analyst',
  reviewer: 'Reviewer',
};

export const FRAUD_CATEGORIES = [
  'UPI & Payment Fraud',
  'Investment & Task Scam',
  'Phishing / KYC Spoofing',
  'Part-Time Job Fraud',
  'Digital Arrest / Impersonation',
  'Loan App Harassment',
  'Crypto Fraud',
  'Social Media Account Takeover',
  'E-Commerce Refund Scam',
  'OTP / Banking Compromise',
];

export const TAMIL_NADU_DISTRICTS = [
  'Chennai',
  'Coimbatore',
  'Madurai',
  'Tiruchirappalli',
  'Salem',
  'Tirunelveli',
  'Erode',
  'Vellore',
  'Thoothukudi',
  'Dindigul',
  'Thanjavur',
  'Kanchipuram',
  'Chengalpattu',
  'Tiruppur',
  'Cuddalore',
  'Kanyakumari',
  'Krishnagiri',
  'Namakkal',
  'Karur',
  'Villupuram',
  'Ramanathapuram',
  'Sivaganga',
  'Virudhunagar',
  'Pudukkottai',
  'Nagapattinam',
  'Nilgiris',
  'Dharmapuri',
  'Ariyalur',
];
