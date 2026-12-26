import React, { useState } from 'react';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { Save } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { db } from '../../lib/firebase';
import { recordAuditLog } from '../../lib/audit';
import { DEFAULT_RISK_WEIGHTS } from '../../lib/extraction';
import { ROLE_LABELS } from '../../types';
import { ModuleHeader, Panel } from '../common/SharedUI';

const CONFIG_RULES = [
  { key: 'url_weight', label: 'URL / Domain Weight', category: 'weight' as const, fallback: DEFAULT_RISK_WEIGHTS.urlWeight },
  { key: 'upi_weight', label: 'UPI / Payment Link Weight', category: 'weight' as const, fallback: DEFAULT_RISK_WEIGHTS.upiWeight },
  { key: 'keyword_weight', label: 'Suspicious Keyword Weight', category: 'weight' as const, fallback: DEFAULT_RISK_WEIGHTS.suspiciousKeywordWeight },
  { key: 'tld_weight', label: 'High-Abuse TLD Weight', category: 'weight' as const, fallback: DEFAULT_RISK_WEIGHTS.highAbuseTldWeight },
  { key: 'messaging_weight', label: 'Telegram / WhatsApp Weight', category: 'weight' as const, fallback: DEFAULT_RISK_WEIGHTS.telegramWhatsappWeight },
  { key: 'ip_weight', label: 'Raw IP Literal Weight', category: 'weight' as const, fallback: DEFAULT_RISK_WEIGHTS.ipLiteralWeight },
  { key: 'high_threshold', label: 'High Risk Threshold (%)', category: 'threshold' as const, fallback: DEFAULT_RISK_WEIGHTS.highThreshold },
  { key: 'critical_threshold', label: 'Critical Risk Threshold (%)', category: 'threshold' as const, fallback: DEFAULT_RISK_WEIGHTS.criticalThreshold },
];

export const SettingsModule: React.FC = () => {
  const {
    profile,
    theme,
    setThemeMode,
    language,
    setLanguage,
    data,
    refreshData,
    updateProfileLocally,
    t,
    showToast,
  } = useApp();

  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [department, setDepartment] = useState(profile?.department || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const initialRuleValues: Record<string, number> = {};
  for (const r of CONFIG_RULES) {
    const found = data.rules.find((x) => x.ruleKey === r.key);
    initialRuleValues[r.key] = found ? found.value : r.fallback;
  }
  const [ruleValues, setRuleValues] = useState<Record<string, number>>(initialRuleValues);
  const [savingRules, setSavingRules] = useState(false);

  const isAdmin = profile?.role === 'admin';

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSavingProfile(true);
    try {
      await updateDoc(doc(db, 'users', profile.uid), {
        displayName: displayName.trim().slice(0, 120),
        department: department.trim().slice(0, 120),
        updatedAt: serverTimestamp(),
      });
      updateProfileLocally({ displayName: displayName.trim(), department: department.trim() });
      await recordAuditLog(profile, 'PROFILE_UPDATED', 'users', profile.uid, 'Updated profile display name/department.');
      showToast('Profile saved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveRules = async () => {
    if (!profile || !isAdmin) return;
    setSavingRules(true);
    try {
      for (const r of CONFIG_RULES) {
        await setDoc(doc(db, 'intelligenceRules', r.key), {
          ruleKey: r.key,
          label: r.label,
          category: r.category,
          value: Math.max(0, Math.min(100, Number(ruleValues[r.key]) || 0)),
          description: `Configured by ${profile.displayName}`,
          updatedByUid: profile.uid,
          updatedByName: profile.displayName,
          updatedAt: serverTimestamp(),
        });
      }
      await recordAuditLog(profile, 'INTELLIGENCE_RULES_UPDATED', 'intelligenceRules', 'global', 'Updated risk scoring weights and thresholds.');
      await refreshData();
      showToast('Intelligence rules saved and logged.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save rules.', 'error');
    } finally {
      setSavingRules(false);
    }
  };

  return (
    <div>
      <ModuleHeader title={t.nav.settings} description={t.modules.settingsDesc} />

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 mb-6">
        <Panel className="p-5">
          <h2 className="font-display text-sm font-semibold mb-4">User Profile</h2>
          <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-3 text-xs">
            <div>
              <label className="block text-slate-500 mb-1">Email</label>
              <input disabled value={profile?.email || ''} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 opacity-80" />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Assigned Role</label>
              <input disabled value={profile ? ROLE_LABELS[profile.role] : ''} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 opacity-80" />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Display Name</label>
              <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070E1B]" />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Unit / Department</label>
              <input value={department} onChange={(e) => setDepartment(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070E1B]" />
            </div>
            <button type="submit" disabled={savingProfile} className="inline-flex items-center gap-1.5 px-4 py-2 font-semibold rounded-lg bg-[#0B5FFF] text-white hover:bg-[#094ED1] disabled:opacity-50">
              <Save className="w-3.5 h-3.5" />
              {savingProfile ? 'Saving...' : t.save}
            </button>
          </form>
        </Panel>

        <Panel className="p-5 space-y-5">
          <div>
            <h2 className="font-display text-sm font-semibold mb-2">Appearance Theme</h2>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void setThemeMode('light')}
                className={`px-4 py-2 text-xs font-medium rounded-lg border transition-colors ${
                  theme === 'light'
                    ? 'border-[#0B5FFF] bg-[#0B5FFF] text-white'
                    : 'border-slate-300 dark:border-slate-700'
                }`}
              >
                {t.lightMode}
              </button>
              <button
                type="button"
                onClick={() => void setThemeMode('dark')}
                className={`px-4 py-2 text-xs font-medium rounded-lg border transition-colors ${
                  theme === 'dark'
                    ? 'border-[#0B5FFF] bg-[#0B5FFF] text-white'
                    : 'border-slate-300 dark:border-slate-700'
                }`}
              >
                {t.darkMode}
              </button>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
            <h2 className="font-display text-sm font-semibold mb-2">Interface Language</h2>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void setLanguage('en')}
                className={`px-4 py-2 text-xs font-medium rounded-lg border transition-colors ${
                  language === 'en'
                    ? 'border-[#0B5FFF] bg-[#0B5FFF] text-white'
                    : 'border-slate-300 dark:border-slate-700'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => void setLanguage('ta')}
                className={`px-4 py-2 text-xs font-medium rounded-lg border transition-colors ${
                  language === 'ta'
                    ? 'border-[#0B5FFF] bg-[#0B5FFF] text-white'
                    : 'border-slate-300 dark:border-slate-700'
                }`}
              >
                தமிழ் (Tamil)
              </button>
            </div>
            <p className="mt-2 text-[11px] text-slate-500">
              Original evidence, complaint text, and extracted indicators are never automatically translated.
            </p>
          </div>
        </Panel>
      </div>

      {/* Configurable Intelligence Rules */}
      <Panel className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="font-display text-sm font-semibold">Configurable Intelligence Rules</h2>
            <p className="text-xs text-slate-500">
              {isAdmin
                ? 'Modify weighted scoring rules and thresholds. Every change is written to the Audit Trail.'
                : 'Administrator role is required to modify scoring rules.'}
            </p>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={() => void handleSaveRules()}
              disabled={savingRules}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0B5FFF] text-white hover:bg-[#094ED1] disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              {savingRules ? 'Saving...' : 'Save Rules'}
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {CONFIG_RULES.map((r) => (
            <div key={r.key}>
              <label className="block text-slate-600 dark:text-slate-400 mb-1">{r.label}</label>
              <input
                type="number"
                min={0}
                max={100}
                disabled={!isAdmin}
                value={ruleValues[r.key]}
                onChange={(e) => setRuleValues((prev) => ({ ...prev, [r.key]: Number(e.target.value) }))}
                className="w-full px-3 py-2 font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070E1B] disabled:opacity-60"
              />
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
};
