import React, { useMemo, useState } from 'react';
import { collection, doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { Download, FileSpreadsheet, Play, Save, Upload } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { db } from '../../lib/firebase';
import { recordAuditLog, recordTimelineEvent } from '../../lib/audit';
import {
  evaluateExplainableRisk,
  exportRowsToCsv,
  exportRowsToXlsx,
  extractIndicatorsFromFields,
  parseSpreadsheetFile,
  type ExtractedIndicatorCandidate,
} from '../../lib/extraction';
import { FRAUD_CATEGORIES, TAMIL_NADU_DISTRICTS, type IndicatorType } from '../../types';
import { EmptyState, ModuleHeader, Panel, RiskText } from '../common/SharedUI';

const ALLOWED_EXTENSIONS = ['.csv', '.xlsx', '.xls'];
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export const IndicatorExtractionModule: React.FC = () => {
  const { data, profile, riskWeights, refreshData, t, showToast } = useApp();
  const [ackNo, setAckNo] = useState('');
  const [category, setCategory] = useState(FRAUD_CATEGORIES[0]);
  const [district, setDistrict] = useState(TAMIL_NADU_DISTRICTS[0]);
  const [description, setDescription] = useState('');
  const [additionalInfo, setAdditionalInfo] = useState('');
  const [suspectDetails, setSuspectDetails] = useState('');
  const [amountLost, setAmountLost] = useState('');
  const [sourceFile, setSourceFile] = useState('manual_entry');
  const [previewIndicators, setPreviewIndicators] = useState<ExtractedIndicatorCandidate[]>([]);
  const [uploadedRowsCount, setUploadedRowsCount] = useState(0);
  const [saving, setSaving] = useState(false);
  const [typeFilter, setTypeFilter] = useState<IndicatorType | 'all'>('all');
  const [search, setSearch] = useState('');

  const handleAnalyzeManual = () => {
    if (!description.trim() && !additionalInfo.trim() && !suspectDetails.trim()) {
      showToast('Enter complaint description, additional info, or suspect details first.', 'error');
      return;
    }
    const found = extractIndicatorsFromFields(
      [
        { sourceField: 'description', text: description },
        { sourceField: 'additionalInfo', text: additionalInfo },
        { sourceField: 'suspectDetails', text: suspectDetails },
      ],
      riskWeights
    );
    setPreviewIndicators(found);
    setSourceFile('manual_entry');
    showToast(`Extracted ${found.length} unique indicator(s) with duplicate consolidation.`, 'success');
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      showToast('Only CSV, XLSX, or XLS spreadsheet files are supported.', 'error');
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      showToast('File size exceeds the 10 MB limit.', 'error');
      return;
    }
    try {
      const rows = await parseSpreadsheetFile(file);
      if (rows.length === 0) {
        showToast('Uploaded spreadsheet contains no rows.', 'error');
        return;
      }
      const fields: Array<{ sourceField: string; text: string }> = [];
      for (const row of rows.slice(0, 500)) {
        for (const [k, v] of Object.entries(row)) {
          if (v) fields.push({ sourceField: k.slice(0, 60), text: v });
        }
      }
      const firstRow = rows[0];
      setDescription(
        firstRow['Description'] ||
          firstRow['Complaint Description'] ||
          firstRow['description'] ||
          Object.values(firstRow).join(' | ').slice(0, 3000)
      );
      setAdditionalInfo(firstRow['Crime Additional Information'] || firstRow['Additional Info'] || '');
      setSuspectDetails(firstRow['Suspect Details'] || firstRow['suspect_details'] || '');
      setAckNo(firstRow['Acknowledgement No'] || firstRow['ack_no'] || `NCRP-${Date.now().toString().slice(-6)}`);
      setSourceFile(file.name);
      setUploadedRowsCount(rows.length);

      const extracted = extractIndicatorsFromFields(fields, riskWeights);
      setPreviewIndicators(extracted);
      showToast(`Parsed ${rows.length} row(s) from ${file.name}; found ${extracted.length} unique indicator(s).`, 'success');
    } catch {
      showToast('Could not parse file. Ensure it is a valid CSV or XLSX document.', 'error');
    }
  };

  const handleSaveToDatabase = async () => {
    if (!profile) return;
    if (previewIndicators.length === 0 && !description.trim()) {
      showToast('Run extraction first before saving.', 'error');
      return;
    }
    setSaving(true);
    try {
      const batch = writeBatch(db);
      const caseRef = doc(collection(db, 'cases'));
      const cmpRef = doc(collection(db, 'complaints'));
      const risk = evaluateExplainableRisk(
        {
          description,
          additionalInfo,
          indicators: previewIndicators,
          amountLost: Number(amountLost) || 0,
        },
        riskWeights
      );
      const now = serverTimestamp();
      const code = ackNo.trim() || `CP-TN-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

      batch.set(caseRef, {
        caseCode: code.slice(0, 60),
        title: `${category} — ${district}`.slice(0, 200),
        category,
        district,
        riskLevel: risk.riskLevel,
        riskScore: risk.riskScore,
        status: 'pending_verification',
        description: (description || 'Uploaded complaint record').slice(0, 3800),
        assignedToUid: profile.uid,
        assignedToName: profile.displayName,
        createdByUid: profile.uid,
        isSampleData: false,
        indicatorCount: previewIndicators.length,
        evidenceCount: 0,
        detectionDate: new Date().toISOString().slice(0, 10),
        createdAt: now,
        updatedAt: now,
      });

      batch.set(cmpRef, {
        caseId: caseRef.id,
        acknowledgementNo: code.slice(0, 75),
        category,
        district,
        description: (description || 'Uploaded complaint record').slice(0, 7500),
        additionalInfo: additionalInfo.slice(0, 3800),
        suspectDetails: suspectDetails.slice(0, 1800),
        amountLost: Math.max(0, Number(amountLost) || 0),
        complaintDate: new Date().toISOString().slice(0, 10),
        sourceFile: sourceFile.slice(0, 180),
        isSampleData: false,
        createdByUid: profile.uid,
        createdAt: now,
      });

      for (const ind of previewIndicators.slice(0, 80)) {
        const indRef = doc(collection(db, 'indicators'));
        batch.set(indRef, {
          caseId: caseRef.id,
          complaintId: cmpRef.id,
          type: ind.type,
          value: ind.value,
          normalizedValue: ind.normalizedValue,
          riskScore: ind.riskScore,
          riskLevel: ind.riskLevel,
          occurrences: ind.occurrences,
          sourceField: ind.sourceField,
          isSampleData: false,
          createdByUid: profile.uid,
          createdAt: now,
        });
      }

      const raRef = doc(collection(db, 'riskAssessments'));
      batch.set(raRef, {
        caseId: caseRef.id,
        riskScore: risk.riskScore,
        riskLevel: risk.riskLevel,
        confidence: risk.confidence,
        redFlags: risk.redFlags.map((r) => `${r.label} (+${r.contribution}): ${r.evidence}`).slice(0, 20),
        evidenceRefs: previewIndicators.slice(0, 10).map((i) => i.value),
        explanation: risk.explanation,
        aiAssisted: false,
        createdByUid: profile.uid,
        createdAt: now,
      });

      await batch.commit();
      await recordTimelineEvent(
        profile,
        caseRef.id,
        'indicators_extracted',
        'Complaint Uploaded & Indicators Extracted',
        `Saved ${previewIndicators.length} unique indicators from ${sourceFile}.`
      );
      await recordAuditLog(
        profile,
        'INDICATORS_EXTRACTED_SAVED',
        'cases',
        caseRef.id,
        `Saved case ${code} with ${previewIndicators.length} extracted indicators (${sourceFile}).`
      );

      setPreviewIndicators([]);
      setDescription('');
      setAdditionalInfo('');
      setSuspectDetails('');
      setAckNo('');
      setAmountLost('');
      setUploadedRowsCount(0);
      await refreshData();
      showToast('Case, complaint, indicators, and risk score saved to database.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save extraction batch.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const filteredStored = useMemo(
    () =>
      data.indicators.filter((i) => {
        if (typeFilter !== 'all' && i.type !== typeFilter) return false;
        if (search.trim() && !i.value.toLowerCase().includes(search.toLowerCase()) && !i.sourceField.toLowerCase().includes(search.toLowerCase())) {
          return false;
        }
        return true;
      }),
    [data.indicators, typeFilter, search]
  );

  const exportData = filteredStored.map((i) => ({
    Type: i.type,
    Value: i.value,
    RiskLevel: i.riskLevel,
    RiskScore: i.riskScore,
    Occurrences: i.occurrences,
    SourceField: i.sourceField,
    CaseId: i.caseId,
    SampleData: i.isSampleData ? 'YES' : 'NO',
  }));

  return (
    <div>
      <ModuleHeader
        title={`1. ${t.nav.indicators}`}
        description={t.modules.indicatorsDesc}
        action={
          <>
            <button
              type="button"
              onClick={() => exportRowsToCsv('cyber-patrol-indicators.csv', exportData)}
              disabled={exportData.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              {t.exportCsv}
            </button>
            <button
              type="button"
              onClick={() => exportRowsToXlsx('cyber-patrol-indicators.xlsx', exportData, 'Indicators')}
              disabled={exportData.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              {t.exportXlsx}
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 mb-6">
        <Panel className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-sm font-semibold">Upload NCRP CSV / XLSX or Enter Complaint</h2>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#0B5FFF] text-white hover:bg-[#094ED1] cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              Upload CSV/XLSX
              <input type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={(e) => void handleFileUpload(e)} />
            </label>
          </div>
          {uploadedRowsCount > 0 && (
            <p className="text-xs text-emerald-700 dark:text-emerald-400">
              Loaded {uploadedRowsCount} row(s) from {sourceFile}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">Acknowledgement / Case No</label>
              <input
                value={ackNo}
                onChange={(e) => setAckNo(e.target.value)}
                placeholder="NCRP-2026-..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070E1B]"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">Reported Amount Lost (INR)</label>
              <input
                type="number"
                min={0}
                value={amountLost}
                onChange={(e) => setAmountLost(e.target.value)}
                placeholder="0"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070E1B] tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">Fraud Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070E1B]"
              >
                {FRAUD_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">District</label>
              <select
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070E1B]"
              >
                {TAMIL_NADU_DISTRICTS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">Complaint Description (original language preserved)</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Paste complaint description containing URLs, domains, IPs, UPI IDs, phones, emails, Telegram/WhatsApp links..."
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070E1B]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">Crime Additional Information</label>
              <textarea
                rows={2}
                value={additionalInfo}
                onChange={(e) => setAdditionalInfo(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070E1B]"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">Suspect Details</label>
              <textarea
                rows={2}
                value={suspectDetails}
                onChange={(e) => setSuspectDetails(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070E1B]"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleAnalyzeManual}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Play className="w-3.5 h-3.5" />
              Extract Indicators
            </button>
            <button
              type="button"
              onClick={() => void handleSaveToDatabase()}
              disabled={saving || (previewIndicators.length === 0 && !description.trim())}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0B5FFF] text-white hover:bg-[#094ED1] disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : 'Save to Database'}
            </button>
          </div>
        </Panel>

        <Panel className="p-5 flex flex-col">
          <h2 className="font-display text-sm font-semibold mb-3">
            Extraction Preview ({previewIndicators.length} unique)
          </h2>
          {previewIndicators.length === 0 ? (
            <EmptyState
              title="Ready to extract"
              description="Upload a CSV/XLSX dataset or paste complaint details to detect duplicates and preview categorised IOCs before saving."
            />
          ) : (
            <div className="overflow-y-auto max-h-[340px] divide-y divide-slate-100 dark:divide-slate-800">
              {previewIndicators.map((ind, idx) => (
                <div key={`${ind.type}-${idx}`} className="py-2 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-mono text-slate-900 dark:text-slate-100 truncate">{ind.value}</p>
                    <p className="text-[11px] text-slate-500">
                      {ind.type.toUpperCase()} · {ind.sourceField} · {ind.occurrences}×
                    </p>
                  </div>
                  <RiskText level={ind.riskLevel} score={ind.riskScore} />
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>

      {/* Stored Extraction History */}
      <Panel className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="font-display text-sm font-semibold">Extraction History ({filteredStored.length})</h2>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter value or source..."
              className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#070E1B]"
            />
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as IndicatorType | 'all')}
              className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#070E1B]"
            >
              <option value="all">All Types</option>
              {(['url', 'domain', 'ip', 'phone', 'email', 'upi', 'payment_link', 'whatsapp', 'telegram', 'social'] as IndicatorType[]).map((type) => (
                <option key={type} value={type}>{type}</option>
              ))}
            </select>
          </div>
        </div>
        {filteredStored.length === 0 ? (
          <EmptyState title="No indicators stored" description={t.table.noData} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2 pr-3 font-medium">{t.table.type}</th>
                  <th className="py-2 pr-3 font-medium">{t.table.value}</th>
                  <th className="py-2 pr-3 font-medium">{t.table.riskLevel}</th>
                  <th className="py-2 pr-3 font-medium">{t.table.occurrences}</th>
                  <th className="py-2 font-medium">{t.table.source}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {filteredStored.slice(0, 100).map((ind) => (
                  <tr key={ind.id}>
                    <td className="py-2 pr-3 font-mono uppercase text-[11px] text-slate-600 dark:text-slate-300">
                      {ind.type}
                    </td>
                    <td className="py-2 pr-3 font-mono text-slate-900 dark:text-slate-100 break-all max-w-md">
                      {ind.value}
                      {ind.isSampleData && <span className="ml-1.5 text-[10px] text-amber-600">SAMPLE</span>}
                    </td>
                    <td className="py-2 pr-3">
                      <RiskText level={ind.riskLevel} score={ind.riskScore} />
                    </td>
                    <td className="py-2 pr-3 font-mono tabular-nums">{ind.occurrences}</td>
                    <td className="py-2 text-slate-500 dark:text-slate-400">{ind.sourceField}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
};
