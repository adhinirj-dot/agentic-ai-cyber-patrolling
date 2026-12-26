import {
  collection,
  doc,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';

/**
 * Seeds a compact, clearly labelled SAMPLE DATA dataset into Firestore
 * ONLY when explicitly invoked by an authenticated user.
 */
export async function seedSampleDataset(userUid: string, displayName: string): Promise<number> {
  const batch = writeBatch(db);
  const now = serverTimestamp();

  const sampleCases = [
    {
      id: 'sample_case_001',
      caseCode: 'CP-TN-2026-0101',
      title: 'Suspicious KYC Renewal Phishing Campaign',
      category: 'Phishing / KYC Spoofing',
      district: 'Chennai',
      riskLevel: 'critical',
      riskScore: 91,
      status: 'pending_verification',
      description: 'Multiple complainants reported SMS lures directing banking customers to a lookalike KYC portal collecting UPI credentials and OTP redirects.',
      detectionDate: '2026-12-20',
      indicatorCount: 3,
      evidenceCount: 1,
    },
    {
      id: 'sample_case_002',
      caseCode: 'CP-TN-2026-0102',
      title: 'Telegram Part-Time Task & UPI Fraud Ring',
      category: 'Investment & Task Scam',
      district: 'Coimbatore',
      riskLevel: 'high',
      riskScore: 78,
      status: 'under_review',
      description: 'Complainants recruited via WhatsApp were shifted to Telegram channels requesting prepaid UPI transfers for purported rating tasks.',
      detectionDate: '2026-12-21',
      indicatorCount: 3,
      evidenceCount: 0,
    },
    {
      id: 'sample_case_003',
      caseCode: 'CP-TN-2026-0103',
      title: 'Fake E-Commerce Refund Payment Link',
      category: 'E-Commerce Refund Scam',
      district: 'Madurai',
      riskLevel: 'high',
      riskScore: 72,
      status: 'open',
      description: 'Caller posing as courier support sent a shortened payment link purporting to credit a parcel refund.',
      detectionDate: '2026-12-22',
      indicatorCount: 2,
      evidenceCount: 0,
    },
    {
      id: 'sample_case_004',
      caseCode: 'CP-TN-2026-0104',
      title: 'Loan App Harassment & Contact Abuse',
      category: 'Loan App Harassment',
      district: 'Tiruchirappalli',
      riskLevel: 'medium',
      riskScore: 54,
      status: 'pending_verification',
      description: 'Unregistered instant-loan APK distributed through social links demanded repeated UPI repayments.',
      detectionDate: '2026-12-23',
      indicatorCount: 2,
      evidenceCount: 0,
    },
    {
      id: 'sample_case_005',
      caseCode: 'CP-TN-2026-0105',
      title: 'Digital Arrest Impersonation Alert',
      category: 'Digital Arrest / Impersonation',
      district: 'Salem',
      riskLevel: 'critical',
      riskScore: 88,
      status: 'verified',
      description: 'Video-call impersonation claiming customs parcel seizure requested immediate IMPS transfer to a mule account.',
      detectionDate: '2026-12-24',
      indicatorCount: 2,
      evidenceCount: 0,
    },
  ];

  for (const c of sampleCases) {
    batch.set(doc(db, 'cases', c.id), {
      caseCode: c.caseCode,
      title: c.title,
      category: c.category,
      district: c.district,
      riskLevel: c.riskLevel,
      riskScore: c.riskScore,
      status: c.status,
      description: c.description,
      assignedToUid: userUid,
      assignedToName: displayName,
      createdByUid: userUid,
      isSampleData: true,
      indicatorCount: c.indicatorCount,
      evidenceCount: c.evidenceCount,
      detectionDate: c.detectionDate,
      createdAt: now,
      updatedAt: now,
    });
  }

  const sampleIndicators = [
    { id: 'sample_ind_001', caseId: 'sample_case_001', type: 'domain', value: 'sbi-kyc-update-alert.xyz', normalizedValue: 'sbi-kyc-update-alert.xyz', riskScore: 92, riskLevel: 'critical', occurrences: 14, sourceField: 'description' },
    { id: 'sample_ind_002', caseId: 'sample_case_001', type: 'upi', value: 'kycverify.helpdesk@ybl', normalizedValue: 'kycverify.helpdesk@ybl', riskScore: 86, riskLevel: 'critical', occurrences: 9, sourceField: 'suspectDetails' },
    { id: 'sample_ind_003', caseId: 'sample_case_001', type: 'phone', value: '+919876501234', normalizedValue: '+919876501234', riskScore: 74, riskLevel: 'high', occurrences: 7, sourceField: 'description' },
    { id: 'sample_ind_004', caseId: 'sample_case_002', type: 'telegram', value: 't.me/vip_task_earnings_demo', normalizedValue: 't.me/vip_task_earnings_demo', riskScore: 81, riskLevel: 'critical', occurrences: 11, sourceField: 'additionalInfo' },
    { id: 'sample_ind_005', caseId: 'sample_case_002', type: 'upi', value: 'taskbonus88@okaxis', normalizedValue: 'taskbonus88@okaxis', riskScore: 79, riskLevel: 'high', occurrences: 6, sourceField: 'suspectDetails' },
    { id: 'sample_ind_006', caseId: 'sample_case_002', type: 'ip', value: '185.220.101.44', normalizedValue: '185.220.101.44', riskScore: 68, riskLevel: 'high', occurrences: 4, sourceField: 'additionalInfo' },
    { id: 'sample_ind_007', caseId: 'sample_case_003', type: 'payment_link', value: 'https://rzp.io/l/sample-refund-demo', normalizedValue: 'https://rzp.io/l/sample-refund-demo', riskScore: 75, riskLevel: 'high', occurrences: 5, sourceField: 'description' },
    { id: 'sample_ind_008', caseId: 'sample_case_003', type: 'phone', value: '+919876501234', normalizedValue: '+919876501234', riskScore: 74, riskLevel: 'high', occurrences: 5, sourceField: 'suspectDetails' },
    { id: 'sample_ind_009', caseId: 'sample_case_004', type: 'url', value: 'https://quickcash-loan-portal.top/apk', normalizedValue: 'https://quickcash-loan-portal.top/apk', riskScore: 66, riskLevel: 'high', occurrences: 3, sourceField: 'description' },
    { id: 'sample_ind_010', caseId: 'sample_case_005', type: 'email', value: 'customs-notice-demo@outlook.com', normalizedValue: 'customs-notice-demo@outlook.com', riskScore: 84, riskLevel: 'critical', occurrences: 4, sourceField: 'suspectDetails' },
  ];

  for (const ind of sampleIndicators) {
    batch.set(doc(db, 'indicators', ind.id), {
      ...ind,
      isSampleData: true,
      createdByUid: userUid,
      createdAt: now,
    });
  }

  batch.set(doc(db, 'complaints', 'sample_cmp_001'), {
    caseId: 'sample_case_001',
    acknowledgementNo: 'NCRP-SAMPLE-2026001',
    category: 'Phishing / KYC Spoofing',
    district: 'Chennai',
    description: 'SAMPLE DATA: Victim received SMS warning of account freeze and opened sbi-kyc-update-alert.xyz before sending INR 45,000 via kycverify.helpdesk@ybl.',
    additionalInfo: 'SMS sender ID looked bank-related; redirected twice.',
    suspectDetails: 'Phone: +919876501234 | UPI: kycverify.helpdesk@ybl',
    amountLost: 45000,
    complaintDate: '2026-12-20',
    sourceFile: 'sample_ncrp_dataset.csv',
    isSampleData: true,
    createdByUid: userUid,
    createdAt: now,
  });

  batch.set(doc(db, 'timelineEvents', 'sample_tl_001'), {
    caseId: 'sample_case_001',
    eventType: 'sample_seed',
    title: 'Sample Dataset Loaded',
    details: 'Illustrative SAMPLE DATA record added for platform testing.',
    actorName: displayName,
    actorUid: userUid,
    createdAt: now,
  });

  batch.set(doc(db, 'notifications', 'sample_notif_001'), {
    recipientUid: userUid,
    title: 'Sample Verification Queue Active',
    message: 'SAMPLE DATA: 2 cases are queued for human verification review.',
    severity: 'warning',
    read: false,
    caseId: 'sample_case_001',
    createdAt: now,
  });

  const auditRef = doc(collection(db, 'auditLogs'));
  batch.set(auditRef, {
    actorUid: userUid,
    actorEmail: 'authenticated-user',
    actorRole: 'staff',
    action: 'SAMPLE_DATASET_LOADED',
    resourceType: 'cases',
    resourceId: 'sample_batch',
    details: 'Loaded 5 clearly labelled SAMPLE DATA cases and 10 indicators for evaluation.',
    createdAt: now,
  });

  try {
    await batch.commit();
    return sampleCases.length;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'sample_dataset');
  }
}

// Clearly labelled SAMPLE DATA district weights for Tamil Nadu map visualisation
export interface TnDistrictSample {
  name: string;
  x: number;
  y: number;
  r: number;
  complaints: number;
  highRisk: number;
  dominantCategory: string;
  region: 'North' | 'West' | 'Central' | 'South' | 'Delta';
}

export const TAMIL_NADU_SAMPLE_DISTRICTS: TnDistrictSample[] = [
  { name: 'Chennai', x: 358, y: 82, r: 22, complaints: 142, highRisk: 58, dominantCategory: 'Phishing / KYC Spoofing', region: 'North' },
  { name: 'Chengalpattu', x: 344, y: 118, r: 14, complaints: 64, highRisk: 22, dominantCategory: 'UPI & Payment Fraud', region: 'North' },
  { name: 'Kanchipuram', x: 312, y: 106, r: 13, complaints: 48, highRisk: 15, dominantCategory: 'Loan App Harassment', region: 'North' },
  { name: 'Vellore', x: 266, y: 98, r: 14, complaints: 52, highRisk: 18, dominantCategory: 'Investment & Task Scam', region: 'North' },
  { name: 'Krishnagiri', x: 210, y: 116, r: 13, complaints: 41, highRisk: 12, dominantCategory: 'Part-Time Job Fraud', region: 'West' },
  { name: 'Dharmapuri', x: 212, y: 154, r: 12, complaints: 29, highRisk: 8, dominantCategory: 'UPI & Payment Fraud', region: 'West' },
  { name: 'Villupuram', x: 308, y: 170, r: 13, complaints: 37, highRisk: 11, dominantCategory: 'OTP / Banking Compromise', region: 'North' },
  { name: 'Cuddalore', x: 332, y: 204, r: 13, complaints: 44, highRisk: 14, dominantCategory: 'E-Commerce Refund Scam', region: 'Delta' },
  { name: 'Salem', x: 216, y: 202, r: 16, complaints: 76, highRisk: 27, dominantCategory: 'Digital Arrest / Impersonation', region: 'West' },
  { name: 'Erode', x: 172, y: 224, r: 14, complaints: 51, highRisk: 16, dominantCategory: 'UPI & Payment Fraud', region: 'West' },
  { name: 'Namakkal', x: 214, y: 244, r: 12, complaints: 33, highRisk: 10, dominantCategory: 'Investment & Task Scam', region: 'Central' },
  { name: 'Nilgiris', x: 118, y: 222, r: 11, complaints: 19, highRisk: 5, dominantCategory: 'Social Media Account Takeover', region: 'West' },
  { name: 'Coimbatore', x: 136, y: 268, r: 20, complaints: 118, highRisk: 44, dominantCategory: 'Investment & Task Scam', region: 'West' },
  { name: 'Tiruppur', x: 168, y: 276, r: 15, complaints: 68, highRisk: 24, dominantCategory: 'Part-Time Job Fraud', region: 'West' },
  { name: 'Karur', x: 214, y: 286, r: 12, complaints: 28, highRisk: 9, dominantCategory: 'UPI & Payment Fraud', region: 'Central' },
  { name: 'Tiruchirappalli', x: 256, y: 278, r: 17, complaints: 84, highRisk: 29, dominantCategory: 'Loan App Harassment', region: 'Central' },
  { name: 'Ariyalur', x: 294, y: 258, r: 10, complaints: 17, highRisk: 4, dominantCategory: 'OTP / Banking Compromise', region: 'Delta' },
  { name: 'Nagapattinam', x: 342, y: 276, r: 11, complaints: 22, highRisk: 6, dominantCategory: 'Phishing / KYC Spoofing', region: 'Delta' },
  { name: 'Thanjavur', x: 304, y: 294, r: 14, complaints: 49, highRisk: 15, dominantCategory: 'UPI & Payment Fraud', region: 'Delta' },
  { name: 'Pudukkottai', x: 272, y: 326, r: 12, complaints: 27, highRisk: 8, dominantCategory: 'E-Commerce Refund Scam', region: 'Central' },
  { name: 'Dindigul', x: 188, y: 326, r: 13, complaints: 43, highRisk: 14, dominantCategory: 'Part-Time Job Fraud', region: 'South' },
  { name: 'Madurai', x: 226, y: 368, r: 18, complaints: 96, highRisk: 36, dominantCategory: 'E-Commerce Refund Scam', region: 'South' },
  { name: 'Sivaganga', x: 268, y: 368, r: 11, complaints: 24, highRisk: 7, dominantCategory: 'UPI & Payment Fraud', region: 'South' },
  { name: 'Ramanathapuram', x: 294, y: 408, r: 12, complaints: 25, highRisk: 7, dominantCategory: 'Crypto Fraud', region: 'South' },
  { name: 'Virudhunagar', x: 214, y: 416, r: 13, complaints: 39, highRisk: 13, dominantCategory: 'Investment & Task Scam', region: 'South' },
  { name: 'Thoothukudi', x: 246, y: 460, r: 14, complaints: 54, highRisk: 19, dominantCategory: 'Digital Arrest / Impersonation', region: 'South' },
  { name: 'Tirunelveli', x: 196, y: 472, r: 15, complaints: 62, highRisk: 21, dominantCategory: 'Phishing / KYC Spoofing', region: 'South' },
  { name: 'Kanyakumari', x: 176, y: 522, r: 13, complaints: 38, highRisk: 11, dominantCategory: 'Social Media Account Takeover', region: 'South' },
];
