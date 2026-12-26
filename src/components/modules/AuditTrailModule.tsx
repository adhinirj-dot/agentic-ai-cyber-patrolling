import React, { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { exportRowsToCsv } from '../../lib/extraction';
import { formatTimestamp } from '../../lib/firebase';
import { EmptyState, ModuleHeader, Panel } from '../common/SharedUI';

export const AuditTrailModule: React.FC = () => {
  const { data, t } = useApp();
  const [search, setSearch] = useState('');

  const filtered = useMemo(
    () =>
      data.auditLogs.filter(
        (l) =>
          !search.trim() ||
          l.action.toLowerCase().includes(search.toLowerCase()) ||
          l.details.toLowerCase().includes(search.toLowerCase()) ||
          l.actorEmail.toLowerCase().includes(search.toLowerCase())
      ),
    [data.auditLogs, search]
  );

  return (
    <div>
      <ModuleHeader
        title={t.nav.audit}
        description={t.modules.auditDesc}
        action={
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() =>
              exportRowsToCsv(
                'cyber-patrol-audit-trail.csv',
                filtered.map((l) => ({
                  Action: l.action,
                  Actor: l.actorEmail,
                  Role: l.actorRole,
                  Resource: `${l.resourceType}/${l.resourceId}`,
                  Details: l.details,
                  Timestamp: formatTimestamp(l.createdAt),
                }))
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            {t.exportCsv}
          </button>
        }
      />

      <Panel className="p-5">
        <div className="mb-4">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by action, actor, or details..."
            className="w-full max-w-md px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070E1B]"
          />
        </div>
        {filtered.length === 0 ? (
          <EmptyState title="No audit events found" description="Authentication, uploads, risk updates, reviews, and exports are logged immutably here." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2 pr-3 font-medium">Action</th>
                  <th className="py-2 pr-3 font-medium">Actor</th>
                  <th className="py-2 pr-3 font-medium">Role</th>
                  <th className="py-2 pr-3 font-medium">Details</th>
                  <th className="py-2 font-medium">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {filtered.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2.5 pr-3 font-mono font-medium whitespace-nowrap">{l.action}</td>
                    <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-300">{l.actorEmail}</td>
                    <td className="py-2.5 pr-3 text-slate-500">{l.actorRole}</td>
                    <td className="py-2.5 pr-3 text-slate-700 dark:text-slate-300 max-w-md">{l.details}</td>
                    <td className="py-2.5 font-mono text-slate-500 whitespace-nowrap">{formatTimestamp(l.createdAt)}</td>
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
