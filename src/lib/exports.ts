import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  DraftNotice,
  EvidenceItem,
  Indicator,
  InvestigationCase,
  RiskAssessment,
  TimelineEvent,
  VerificationDecision,
} from '../types';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportNoticePdf(notice: DraftNotice, caseCode: string) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('DRAFT NOTICE — SUBJECT TO LEGAL REVIEW & HUMAN APPROVAL', 40, 50);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'normal');
  doc.text(`Status: ${notice.status.toUpperCase()}`, 40, 74);
  doc.text(`Case Reference: ${caseCode}`, 40, 92);
  doc.text(`Recipient Type: ${notice.recipientType.toUpperCase()}`, 40, 110);
  doc.text(`Recipient: ${notice.recipientName}`, 40, 128);
  doc.text(`Legal Reference: ${notice.legalReference}`, 40, 146);
  doc.setFont('helvetica', 'bold');
  doc.text(`Subject: ${notice.subject}`, 40, 174);
  doc.setFont('helvetica', 'normal');

  const lines = doc.splitTextToSize(notice.body, 515);
  doc.text(lines, 40, 200);

  if (notice.verifiedIndicators.length > 0) {
    autoTable(doc, {
      startY: Math.min(720, 220 + lines.length * 14),
      head: [['Verified Indicator']],
      body: notice.verifiedIndicators.map((v) => [v]),
      styles: { fontSize: 9 },
      headStyles: { fillColor: [11, 95, 255] },
    });
  }

  doc.save(`notice-${caseCode}-${notice.recipientType}.pdf`);
}

export async function exportNoticeDocx(notice: DraftNotice, caseCode: string) {
  const children: Paragraph[] = [
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      children: [new TextRun('DRAFT NOTICE — SUBJECT TO LEGAL REVIEW & HUMAN APPROVAL')],
    }),
    new Paragraph({ children: [new TextRun({ text: `Status: ${notice.status.toUpperCase()}`, bold: true })] }),
    new Paragraph({ children: [new TextRun(`Case Reference: ${caseCode}`)] }),
    new Paragraph({ children: [new TextRun(`Recipient Type: ${notice.recipientType.toUpperCase()}`)] }),
    new Paragraph({ children: [new TextRun(`Recipient: ${notice.recipientName}`)] }),
    new Paragraph({ children: [new TextRun(`Legal Reference: ${notice.legalReference}`)] }),
    new Paragraph({ children: [new TextRun({ text: `Subject: ${notice.subject}`, bold: true })] }),
    new Paragraph({ text: '' }),
    ...notice.body.split('\n').map((line) => new Paragraph({ children: [new TextRun(line)] })),
  ];

  if (notice.verifiedIndicators.length > 0) {
    children.push(new Paragraph({ text: '' }));
    children.push(new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun('Verified Indicators')] }));
    for (const ind of notice.verifiedIndicators) {
      children.push(new Paragraph({ children: [new TextRun(`• ${ind}`)] }));
    }
  }

  const doc = new Document({ sections: [{ children }] });
  const blob = await Packer.toBlob(doc);
  triggerDownload(blob, `notice-${caseCode}-${notice.recipientType}.docx`);
}

export function exportInvestigationReportPdf(payload: {
  caseItem: InvestigationCase;
  indicators: Indicator[];
  assessments: RiskAssessment[];
  evidence: EvidenceItem[];
  verifications: VerificationDecision[];
  timeline: TimelineEvent[];
}) {
  const { caseItem, indicators, assessments, evidence, verifications, timeline } = payload;
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('Cyber Patrol Investigation Report', 40, 48);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Generated: ${new Date().toLocaleString()}`, 40, 66);
  doc.text(`Case ID: ${caseItem.caseCode}  |  District: ${caseItem.district}  |  Risk: ${caseItem.riskLevel.toUpperCase()} (${caseItem.riskScore}%)`, 40, 84);
  doc.text(`Category: ${caseItem.category}  |  Status: ${caseItem.status}`, 40, 100);
  if (caseItem.isSampleData) {
    doc.setTextColor(180, 83, 9);
    doc.text('LABEL: SAMPLE DATA — Illustrative record for platform verification.', 40, 118);
    doc.setTextColor(0, 0, 0);
  }

  const summaryLines = doc.splitTextToSize(`Summary: ${caseItem.description}`, 515);
  doc.text(summaryLines, 40, 140);

  let y = 152 + summaryLines.length * 13;

  if (indicators.length > 0) {
    autoTable(doc, {
      startY: y,
      head: [['Type', 'Indicator Value', 'Risk', 'Occurrences']],
      body: indicators.slice(0, 40).map((i) => [i.type, i.value, `${i.riskLevel} (${i.riskScore}%)`, String(i.occurrences)]),
      styles: { fontSize: 8 },
      headStyles: { fillColor: [10, 20, 38] },
    });
    y = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || y + 80;
    y += 20;
  }

  if (assessments.length > 0) {
    autoTable(doc, {
      startY: y,
      head: [['Risk Assessment', 'Confidence', 'AI Assisted', 'Explanation']],
      body: assessments.slice(0, 10).map((a) => [`${a.riskScore}% (${a.riskLevel})`, `${a.confidence}%`, a.aiAssisted ? 'Yes' : 'No', a.explanation]),
      styles: { fontSize: 8 },
      headStyles: { fillColor: [11, 95, 255] },
    });
    y = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || y + 80;
    y += 20;
  }

  if (evidence.length > 0) {
    autoTable(doc, {
      startY: y,
      head: [['Evidence File', 'SHA-256 Hash', 'Status']],
      body: evidence.slice(0, 20).map((e) => [e.fileName, e.sha256Hash, e.verificationStatus]),
      styles: { fontSize: 7 },
      headStyles: { fillColor: [10, 20, 38] },
    });
    y = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || y + 80;
    y += 20;
  }

  if (verifications.length > 0) {
    autoTable(doc, {
      startY: y,
      head: [['Reviewer', 'Decision', 'Remarks']],
      body: verifications.slice(0, 10).map((v) => [`${v.reviewerName} (${v.reviewerRole})`, v.decision, v.remarks]),
      styles: { fontSize: 8 },
      headStyles: { fillColor: [6, 182, 212] },
    });
    y = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || y + 80;
    y += 20;
  }

  if (timeline.length > 0) {
    autoTable(doc, {
      startY: y,
      head: [['Event', 'Actor', 'Details']],
      body: timeline.slice(0, 20).map((t) => [t.title, t.actorName, t.details]),
      styles: { fontSize: 8 },
      headStyles: { fillColor: [30, 41, 59] },
    });
  }

  doc.save(`investigation-report-${caseItem.caseCode}.pdf`);
}

export async function exportInvestigationReportDocx(payload: {
  caseItem: InvestigationCase;
  indicators: Indicator[];
  assessments: RiskAssessment[];
  evidence: EvidenceItem[];
  verifications: VerificationDecision[];
  timeline: TimelineEvent[];
}) {
  const { caseItem, indicators, assessments, evidence, verifications, timeline } = payload;
  const children: Paragraph[] = [
    new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun('Cyber Patrol Investigation Report')] }),
    new Paragraph({ children: [new TextRun(`Case Code: ${caseItem.caseCode}`)] }),
    new Paragraph({ children: [new TextRun(`Title: ${caseItem.title}`)] }),
    new Paragraph({ children: [new TextRun(`Category: ${caseItem.category} | District: ${caseItem.district}`)] }),
    new Paragraph({ children: [new TextRun(`Risk: ${caseItem.riskScore}% (${caseItem.riskLevel.toUpperCase()}) | Status: ${caseItem.status}`)] }),
    ...(caseItem.isSampleData
      ? [new Paragraph({ children: [new TextRun({ text: 'SAMPLE DATA — Illustrative demonstration record.', bold: true })] })]
      : []),
    new Paragraph({ text: '' }),
    new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun('Case Summary')] }),
    new Paragraph({ children: [new TextRun(caseItem.description)] }),
    new Paragraph({ text: '' }),
    new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(`Extracted Indicators (${indicators.length})`)] }),
    ...indicators.slice(0, 40).map((i) => new Paragraph({ children: [new TextRun(`• [${i.type.toUpperCase()}] ${i.value} — ${i.riskLevel} (${i.riskScore}%), seen ${i.occurrences}x`)] })),
    new Paragraph({ text: '' }),
    new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(`Risk Assessments (${assessments.length})`)] }),
    ...assessments.slice(0, 10).map((a) => new Paragraph({ children: [new TextRun(`• ${a.riskScore}% (${a.riskLevel}) | Confidence ${a.confidence}% — ${a.explanation}`)] })),
    new Paragraph({ text: '' }),
    new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(`Evidence References (${evidence.length})`)] }),
    ...evidence.slice(0, 20).map((e) => new Paragraph({ children: [new TextRun(`• ${e.fileName} | SHA-256: ${e.sha256Hash} | ${e.verificationStatus}`)] })),
    new Paragraph({ text: '' }),
    new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(`Human Verifications (${verifications.length})`)] }),
    ...verifications.slice(0, 10).map((v) => new Paragraph({ children: [new TextRun(`• ${v.decision} by ${v.reviewerName}: ${v.remarks}`)] })),
    new Paragraph({ text: '' }),
    new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(`Timeline (${timeline.length})`)] }),
    ...timeline.slice(0, 20).map((t) => new Paragraph({ children: [new TextRun(`• ${t.title} (${t.actorName}): ${t.details}`)] })),
    new Paragraph({ text: '' }),
    new Paragraph({
      children: [new TextRun({ text: 'Disclaimer: AI-assisted observations are analytical recommendations and require human verification prior to action.', italics: true })],
    }),
  ];

  const doc = new Document({ sections: [{ children }] });
  const blob = await Packer.toBlob(doc);
  triggerDownload(blob, `investigation-report-${caseItem.caseCode}.docx`);
}
