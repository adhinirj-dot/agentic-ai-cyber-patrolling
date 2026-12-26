import React, { useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { Globe, Search } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiRequest } from '../../lib/api';
import { db, formatTimestamp } from '../../lib/firebase';
import { recordAuditLog } from '../../lib/audit';
import { EmptyState, ModuleHeader, Panel, RiskText } from '../common/SharedUI';
import type { RiskLevel } from '../../types';

interface DomainResult {
  domain: string;
  resolvedIps: string[];
  nameservers: string[];
  mxRecords: string[];
  txtRecords: string[];
  sslIssuer: string;
  sslValidFrom: string;
  sslValidTo: string;
  sslAuthorized: boolean;
  httpStatus: number;
  redirectUrl: string;
  similarityTarget: string;
  similarityScore: number;
  suspiciousFlags: string[];
  riskScore: number;
  riskLevel: RiskLevel;
  checkedAt: string;
  disclaimer: string;
}

export const DomainIntelligenceModule: React.FC = () => {
  const { data, profile, refreshData, t, showToast } = useApp();
  const [domainInput, setDomainInput] = useState('');
  const [caseId, setCaseId] = useState('');
  const [loading, setLoading] = useState(false);
  const [latest, setLatest] = useState<DomainResult | null>(null);

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!domainInput.trim()) return;
    setLoading(true);
    try {
      const res = await apiRequest<DomainResult>('/api/domain/analyze', {
        method: 'POST',
        body: { domain: domainInput.trim() },
      });
      setLatest(res);
      if (profile) {
        await addDoc(collection(db, 'domainAnalyses'), {
          domain: res.domain,
          ...(caseId ? { caseId } : {}),
          resolvedIps: res.resolvedIps.slice(0, 10),
          nameservers: res.nameservers.slice(0, 10),
          mxRecords: res.mxRecords.slice(0, 10),
          txtRecords: res.txtRecords.slice(0, 10),
          sslIssuer: res.sslIssuer.slice(0, 280),
          sslValidFrom: res.sslValidFrom.slice(0, 70),
          sslValidTo: res.sslValidTo.slice(0, 70),
          sslAuthorized: res.sslAuthorized,
          httpStatus: res.httpStatus,
          redirectUrl: res.redirectUrl.slice(0, 900),
          similarityTarget: res.similarityTarget.slice(0, 120),
          similarityScore: res.similarityScore,
          suspiciousFlags: res.suspiciousFlags.slice(0, 20),
          riskScore: res.riskScore,
          riskLevel: res.riskLevel,
          notes: res.disclaimer,
          createdByUid: profile.uid,
          createdAt: serverTimestamp(),
        });
        await recordAuditLog(profile, 'DOMAIN_ANALYZED', 'domainAnalyses', res.domain, `Passive inspection completed (${res.riskScore}% ${res.riskLevel}).`);
        await refreshData();
      }
      showToast(`Passive analysis complete for ${res.domain}.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Domain inspection failed.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <ModuleHeader
        title={`3. ${t.nav.domains}`}
        description={t.modules.domainsDesc}
        note={t.disclaimer.passiveNote}
      />

      <Panel className="p-5 mb-6">
        <form onSubmit={(e) => void handleAnalyze(e)} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-6">
            <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">Domain or URL (Passive Inspection)</label>
            <input
              type="text"
              required
              value={domainInput}
              onChange={(e) => setDomainInput(e.target.value)}
              placeholder="example.com or https://suspicious-site.xyz"
              className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070E1B]"
            />
          </div>
          <div className="md:col-span-4">
            <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">Link to Case (optional)</label>
            <select
              value={caseId}
              onChange={(e) => setCaseId(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070E1B]"
            >
              <option value="">None</option>
              {data.cases.map((c) => (
                <option key={c.id} value={c.id}>{c.caseCode} — {c.district}</option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0B5FFF] text-white hover:bg-[#094ED1] disabled:opacity-50"
            >
              <Search className="w-3.5 h-3.5" />
              {loading ? 'Inspecting...' : 'Analyse'}
            </button>
          </div>
        </form>
      </Panel>

      {latest && (
        <Panel className="p-5 mb-6">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#0B5FFF] dark:text-[#06B6D4]" />
              <span className="font-mono text-sm font-semibold">{latest.domain}</span>
            </div>
            <RiskText level={latest.riskLevel} score={latest.riskScore} />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-4 text-xs">
            <div>
              <p className="text-slate-500 mb-1">Resolved IPv4</p>
              <p className="font-mono break-all">{latest.resolvedIps.join(', ') || 'None resolved'}</p>
            </div>
            <div>
              <p className="text-slate-500 mb-1">Nameservers</p>
              <p className="font-mono break-all">{latest.nameservers.join(', ') || 'None resolved'}</p>
            </div>
            <div>
              <p className="text-slate-500 mb-1">TLS/SSL Certificate</p>
              <p className="break-words">{latest.sslIssuer ? `${latest.sslIssuer} (${latest.sslAuthorized ? 'Trusted' : 'Untrusted'})` : 'Not detected'}</p>
              {latest.sslValidTo && <p className="text-[11px] font-mono text-slate-500">Expires: {latest.sslValidTo}</p>}
            </div>
            <div>
              <p className="text-slate-500 mb-1">HTTP Status / Redirect</p>
              <p className="font-mono">{latest.httpStatus || 'No response'}{latest.redirectUrl ? ` → ${latest.redirectUrl}` : ''}</p>
            </div>
            <div>
              <p className="text-slate-500 mb-1">Brand Similarity</p>
              <p>{latest.similarityTarget ? `${latest.similarityScore}% similar to ${latest.similarityTarget}` : 'No high-similarity match'}</p>
            </div>
            <div>
              <p className="text-slate-500 mb-1">MX Records</p>
              <p className="font-mono break-all">{latest.mxRecords.join(', ') || 'None'}</p>
            </div>
          </div>
          {latest.suspiciousFlags.length > 0 && (
            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
              <p className="text-xs font-medium text-amber-700 dark:text-amber-400 mb-1.5">Suspicious Indicators</p>
              <ul className="list-disc pl-5 text-xs space-y-1">
                {latest.suspiciousFlags.map((f, i) => <li key={i}>{f}</li>)}
              </ul>
            </div>
          )}
        </Panel>
      )}

      <Panel className="p-5">
        <h2 className="font-display text-sm font-semibold mb-3">Passive Domain Analysis History ({data.domainAnalyses.length})</h2>
        {data.domainAnalyses.length === 0 ? (
          <EmptyState title="No domains analysed yet" description="Run a passive inspection on any authorised domain or URL above." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2 pr-3 font-medium">Domain</th>
                  <th className="py-2 pr-3 font-medium">IPs</th>
                  <th className="py-2 pr-3 font-medium">SSL</th>
                  <th className="py-2 pr-3 font-medium">Risk</th>
                  <th className="py-2 font-medium">Checked</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {data.domainAnalyses.map((d) => (
                  <tr key={d.id}>
                    <td className="py-2 pr-3 font-mono font-medium">{d.domain}</td>
                    <td className="py-2 pr-3 font-mono text-slate-500">{d.resolvedIps.slice(0, 2).join(', ') || '—'}</td>
                    <td className="py-2 pr-3">{d.sslIssuer ? (d.sslAuthorized ? 'Trusted' : 'Untrusted') : 'None'}</td>
                    <td className="py-2 pr-3"><RiskText level={d.riskLevel} score={d.riskScore} /></td>
                    <td className="py-2 font-mono text-slate-500 whitespace-nowrap">{formatTimestamp(d.createdAt)}</td>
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
