import React, { useState } from 'react';
import { addDoc, collection, deleteDoc, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Plus, Radar, RefreshCw, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiRequest } from '../../lib/api';
import { db } from '../../lib/firebase';
import { recordAuditLog } from '../../lib/audit';
import { EmptyState, ModuleHeader, Panel } from '../common/SharedUI';
import type { MonitoringTarget } from '../../types';

export const LiveMonitoringModule: React.FC = () => {
  const { data, profile, refreshData, t, showToast } = useApp();
  const [domain, setDomain] = useState('');
  const [intervalMinutes, setIntervalMinutes] = useState(60);
  const [adding, setAdding] = useState(false);
  const [checkingId, setCheckingId] = useState<string | null>(null);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !domain.trim()) return;
    setAdding(true);
    try {
      const cleaned = domain.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
      const ref = await addDoc(collection(db, 'monitoringTargets'), {
        domain: cleaned,
        intervalMinutes: Math.max(5, Math.min(10080, intervalMinutes)),
        lastStatus: 'Not checked yet',
        alertSeverity: 'none',
        active: true,
        createdByUid: profile.uid,
        updatedAt: serverTimestamp(),
      });
      await recordAuditLog(profile, 'MONITORING_TARGET_ADDED', 'monitoringTargets', ref.id, `Added ${cleaned} (${intervalMinutes} min interval).`);
      setDomain('');
      await refreshData();
      showToast(`Monitoring target added: ${cleaned}.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to add target.', 'error');
    } finally {
      setAdding(false);
    }
  };

  const runLiveCheck = async (target: MonitoringTarget) => {
    setCheckingId(target.id);
    try {
      const res = await apiRequest<{
        resolvedIps: string[];
        sslValidTo: string;
        sslAuthorized: boolean;
        httpStatus: number;
        suspiciousFlags: string[];
        riskLevel: 'low' | 'medium' | 'high' | 'critical';
        checkedAt: string;
      }>('/api/domain/analyze', {
        method: 'POST',
        body: { domain: target.domain },
      });

      const dnsSummary = res.resolvedIps.length > 0 ? res.resolvedIps.join(', ') : 'NXDOMAIN / No A record';
      const changed = target.lastDnsSummary && target.lastDnsSummary !== dnsSummary;
      const severity = changed ? 'high' : res.riskLevel === 'critical' ? 'critical' : res.riskLevel === 'high' ? 'high' : 'low';
      const msg = changed
        ? `DNS change detected (was: ${target.lastDnsSummary})`
        : res.suspiciousFlags[0] || 'No acute changes observed.';

      await updateDoc(doc(db, 'monitoringTargets', target.id), {
        lastStatus: res.httpStatus > 0 ? `HTTP ${res.httpStatus}` : res.resolvedIps.length > 0 ? 'DNS Active' : 'Unreachable',
        lastDnsSummary: dnsSummary.slice(0, 480),
        lastSslExpiry: (res.sslValidTo || 'None').slice(0, 70),
        lastHttpStatus: res.httpStatus,
        alertSeverity: severity,
        alertMessage: msg.slice(0, 480),
        lastCheckedAt: res.checkedAt,
        updatedAt: serverTimestamp(),
      });
      await refreshData();
      showToast(`Real passive check completed for ${target.domain}.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Check failed.', 'error');
    } finally {
      setCheckingId(null);
    }
  };

  const handleDelete = async (target: MonitoringTarget) => {
    try {
      await deleteDoc(doc(db, 'monitoringTargets', target.id));
      await refreshData();
      showToast('Monitoring target removed.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  return (
    <div>
      <ModuleHeader
        title={t.nav.monitoring}
        description={t.modules.monitoringDesc}
        note="Every check performs a real passive backend DNS/TLS/HTTP inspection. No random or simulated telemetry is generated."
      />

      <Panel className="p-5 mb-6">
        <form onSubmit={(e) => void handleAdd(e)} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-6">
            <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">Domain to Monitor</label>
            <input
              required
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              placeholder="e.g. example.com"
              className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070E1B]"
            />
          </div>
          <div className="md:col-span-3">
            <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">Check Interval (minutes)</label>
            <input
              type="number"
              min={5}
              max={10080}
              value={intervalMinutes}
              onChange={(e) => setIntervalMinutes(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070E1B]"
            />
          </div>
          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={adding}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0B5FFF] text-white hover:bg-[#094ED1] disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              {adding ? 'Adding...' : 'Add Target'}
            </button>
          </div>
        </form>
      </Panel>

      <Panel className="p-5">
        <h2 className="font-display text-sm font-semibold mb-3">Monitored Domains ({data.monitoringTargets.length})</h2>
        {data.monitoringTargets.length === 0 ? (
          <EmptyState
            title="No monitoring targets configured"
            description="Add an authorised domain above to run real passive availability, DNS, and SSL expiry checks."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2 pr-3 font-medium">Domain</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2 pr-3 font-medium">DNS A Records</th>
                  <th className="py-2 pr-3 font-medium">SSL Expiry</th>
                  <th className="py-2 pr-3 font-medium">Last Checked</th>
                  <th className="py-2 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {data.monitoringTargets.map((tg) => (
                  <tr key={tg.id}>
                    <td className="py-2.5 pr-3 font-mono font-medium">
                      <span className="inline-flex items-center gap-1.5">
                        <Radar className="w-3.5 h-3.5 text-[#0B5FFF] dark:text-[#06B6D4]" />
                        {tg.domain}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3">{tg.lastStatus}</td>
                    <td className="py-2.5 pr-3 font-mono text-slate-500">{tg.lastDnsSummary || '—'}</td>
                    <td className="py-2.5 pr-3 font-mono text-slate-500">{tg.lastSslExpiry || '—'}</td>
                    <td className="py-2.5 pr-3 font-mono text-slate-500 whitespace-nowrap">
                      {tg.lastCheckedAt ? new Date(tg.lastCheckedAt).toLocaleString() : 'Never'}
                    </td>
                    <td className="py-2.5 text-right whitespace-nowrap space-x-1">
                      <button
                        type="button"
                        onClick={() => void runLiveCheck(tg)}
                        disabled={checkingId === tg.id}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3 h-3 ${checkingId === tg.id ? 'animate-spin' : ''}`} />
                        Check Now
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(tg)}
                        className="inline-flex items-center p-1 rounded text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                        aria-label="Remove target"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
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
