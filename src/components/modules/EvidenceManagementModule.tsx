import React, { useState } from 'react';
import { addDoc, collection, doc, increment, serverTimestamp, updateDoc } from 'firebase/firestore';
import { CheckCircle2, ShieldCheck, Upload, XCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { computeFileSha256 } from '../../lib/extraction';
import { db, formatTimestamp } from '../../lib/firebase';
import { recordAuditLog, recordTimelineEvent } from '../../lib/audit';
import { EmptyState, ModuleHeader, Panel, StatusText } from '../common/SharedUI';

export const EvidenceManagementModule: React.FC = () => {
  const { data, profile, refreshData, t, showToast } = useApp();
  const [caseId, setCaseId] = useState(data.cases[0]?.id || '');
  const [file, setFile] = useState<File | null>(null);
  const [sha256, setSha256] = useState('');
  const [originalUrl, setOriginalUrl] = useState('');
  const [finalUrl, setFinalUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const [verifyTargetHash, setVerifyTargetHash] = useState('');
  const [verifyResult, setVerifyResult] = useState<'match' | 'mismatch' | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 50 * 1024 * 1024) {
      showToast('Evidence file must be under 50 MB.', 'error');
      return;
    }
    setFile(f);
    const hash = await computeFileSha256(f);
    setSha256(hash);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetCaseId = caseId || data.cases[0]?.id;
    if (!profile || !targetCaseId || !file || !sha256) {
      showToast('Select a case and attach an evidence file to hash.', 'error');
      return;
    }
    setSaving(true);
    try {
      const ref = await addDoc(collection(db, 'evidence'), {
        caseId: targetCaseId,
        fileName: file.name.slice(0, 250),
        mimeType: (file.type || 'application/octet-stream').slice(0, 110),
        fileSizeBytes: file.size,
        sha256Hash: sha256,
        originalUrl: originalUrl.trim().slice(0, 950),
        finalUrl: finalUrl.trim().slice(0, 950),
        verificationStatus: 'verified',
        notes: notes.trim().slice(0, 1900),
        uploadedByUid: profile.uid,
        uploadedByName: profile.displayName,
        createdAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'cases', targetCaseId), {
        evidenceCount: increment(1),
        updatedAt: serverTimestamp(),
      }).catch(() => {});
      await recordTimelineEvent(profile, targetCaseId, 'evidence_added', 'Evidence Hashed & Logged', `${file.name} (SHA-256: ${sha256.slice(0, 16)}...)`);
      await recordAuditLog(profile, 'EVIDENCE_LOGGED', 'evidence', ref.id, `Logged ${file.name} with SHA-256 ${sha256}.`);
      setFile(null);
      setSha256('');
      setOriginalUrl('');
      setFinalUrl('');
      setNotes('');
      await refreshData();
      showToast('Evidence metadata and SHA-256 hash saved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to store evidence metadata.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleVerifyFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f || !verifyTargetHash.trim()) return;
    const computed = await computeFileSha256(f);
    setVerifyResult(computed === verifyTargetHash.trim().toLowerCase() ? 'match' : 'mismatch');
  };

  return (
    <div>
      <ModuleHeader
        title={`5. ${t.nav.evidence}`}
        description={t.modules.evidenceDesc}
        note="SHA-256 integrity hashing runs locally in your browser; metadata and hashes are preserved in Firestore with audit tracking."
      />

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 mb-6">
        <Panel className="p-5 xl:col-span-2">
          <h2 className="font-display text-sm font-semibold mb-3">Record New Evidence & Generate SHA-256</h2>
          <form onSubmit={(e) => void handleSave(e)} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">Linked Case</label>
                <select
                  value={caseId || data.cases[0]?.id || ''}
                  onChange={(e) => setCaseId(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070E1B]"
                >
                  {data.cases.length === 0 && <option value="">No cases available</option>}
                  {data.cases.map((c) => <option key={c.id} value={c.id}>{c.caseCode} — {c.title}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">Evidence File (screenshot, PDF, log, CSV)</label>
                <label className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs rounded-lg border border-dashed border-slate-300 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <Upload className="w-3.5 h-3.5" />
                  <span className="truncate">{file ? file.name : 'Choose file to hash'}</span>
                  <input type="file" className="hidden" onChange={(e) => void handleFileChange(e)} />
                </label>
              </div>
            </div>

            {sha256 && (
              <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 p-3 text-xs">
                <p className="font-medium text-emerald-800 dark:text-emerald-300">SHA-256 Digest Generated</p>
                <p className="mt-1 font-mono break-all text-slate-800 dark:text-slate-200">{sha256}</p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                value={originalUrl}
                onChange={(e) => setOriginalUrl(e.target.value)}
                placeholder="Original URL (optional)"
                className="px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070E1B]"
              />
              <input
                value={finalUrl}
                onChange={(e) => setFinalUrl(e.target.value)}
                placeholder="Final Redirect URL (optional)"
                className="px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070E1B]"
              />
            </div>

            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Chain-of-custody notes..."
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070E1B]"
            />

            <button
              type="submit"
              disabled={saving || !sha256 || data.cases.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0B5FFF] text-white hover:bg-[#094ED1] disabled:opacity-50"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              {saving ? 'Preserving...' : 'Preserve Evidence Record'}
            </button>
          </form>
        </Panel>

        <Panel className="p-5 space-y-3">
          <h2 className="font-display text-sm font-semibold">Verify File Integrity</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Select a stored SHA-256 digest and re-hash a local copy to verify it has not been altered.
          </p>
          <input
            value={verifyTargetHash}
            onChange={(e) => {
              setVerifyTargetHash(e.target.value);
              setVerifyResult(null);
            }}
            placeholder="Paste expected 64-char SHA-256 hex..."
            className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070E1B]"
          />
          <label className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            Compare Local File
            <input type="file" className="hidden" onChange={(e) => void handleVerifyFile(e)} />
          </label>
          {verifyResult === 'match' && (
            <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
              Integrity verified: exact SHA-256 match.
            </div>
          )}
          {verifyResult === 'mismatch' && (
            <div className="flex items-center gap-2 text-xs text-rose-700 dark:text-rose-400">
              <XCircle className="w-4 h-4" />
              Integrity mismatch: file hash differs from expected value.
            </div>
          )}
        </Panel>
      </div>

      <Panel className="p-5">
        <h2 className="font-display text-sm font-semibold mb-3">Evidence History ({data.evidence.length})</h2>
        {data.evidence.length === 0 ? (
          <EmptyState title="No evidence records yet" description="Attach a file above to compute and preserve its SHA-256 hash." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2 pr-3 font-medium">File</th>
                  <th className="py-2 pr-3 font-medium">SHA-256</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2 pr-3 font-medium">Uploaded By</th>
                  <th className="py-2 font-medium">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {data.evidence.map((ev) => (
                  <tr key={ev.id}>
                    <td className="py-2.5 pr-3 font-medium">{ev.fileName}</td>
                    <td className="py-2.5 pr-3 font-mono text-[11px] break-all max-w-xs">
                      <button
                        type="button"
                        onClick={() => setVerifyTargetHash(ev.sha256Hash)}
                        className="hover:text-[#0B5FFF] text-left"
                        title="Click to load into integrity verifier"
                      >
                        {ev.sha256Hash.slice(0, 20)}…{ev.sha256Hash.slice(-8)}
                      </button>
                    </td>
                    <td className="py-2.5 pr-3"><StatusText status={ev.verificationStatus} /></td>
                    <td className="py-2.5 pr-3">{ev.uploadedByName}</td>
                    <td className="py-2.5 font-mono text-slate-500 whitespace-nowrap">{formatTimestamp(ev.createdAt)}</td>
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
