import React, { useState } from 'react';
import { addDoc, collection, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Bot, Gauge, AlertCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiRequest, ApiError } from '../../lib/api';
import { db, formatTimestamp } from '../../lib/firebase';
import { recordAuditLog, recordTimelineEvent } from '../../lib/audit';
import { evaluateExplainableRisk, riskLevelFromScore } from '../../lib/extraction';
import { EmptyState, ModuleHeader, Panel, RiskText } from '../common/SharedUI';

export const RiskIntelligenceModule: React.FC = () => {
  const { data, profile, riskWeights, refreshData, t, showToast } = useApp();
  const [selectedCaseId, setSelectedCaseId] = useState(data.cases[0]?.id || '');
  const [runningWeighted, setRunningWeighted] = useState(false);
  const [runningAi, setRunningAi] = useState(false);
  const [aiWarning, setAiWarning] = useState<string | null>(null);

  const activeCaseId = selectedCaseId || data.cases[0]?.id || '';
  const activeCase = data.cases.find((c) => c.id === activeCaseId);
  const caseIndicators = data.indicators.filter((i) => i.caseId === activeCaseId);

  const runWeightedAssessment = async () => {
    if (!profile || !activeCase) return;
    setRunningWeighted(true);
    try {
      const result = evaluateExplainableRisk(
        {
          description: activeCase.description,
          indicators: caseIndicators.map((i) => ({
            type: i.type,
            value: i.value,
            normalizedValue: i.normalizedValue,
            sourceField: i.sourceField,
            occurrences: i.occurrences,
            riskScore: i.riskScore,
            riskLevel: i.riskLevel,
          })),
        },
        riskWeights
      );

      await addDoc(collection(db, 'riskAssessments'), {
        caseId: activeCase.id,
        riskScore: result.riskScore,
        riskLevel: result.riskLevel,
        confidence: result.confidence,
        redFlags: result.redFlags.map((r) => `${r.label} (+${r.contribution}): ${r.evidence}`).slice(0, 20),
        evidenceRefs: caseIndicators.slice(0, 12).map((i) => i.value),
        explanation: result.explanation,
        aiAssisted: false,
        createdByUid: profile.uid,
        createdAt: serverTimestamp(),
      });

      await updateDoc(doc(db, 'cases', activeCase.id), {
        riskScore: result.riskScore,
        riskLevel: result.riskLevel,
        updatedAt: serverTimestamp(),
      });

      await recordTimelineEvent(profile, activeCase.id, 'risk_scored', 'Weighted Risk Assessment Completed', `Score ${result.riskScore}% (${result.riskLevel})`);
      await recordAuditLog(profile, 'RISK_ASSESSMENT_CREATED', 'cases', activeCase.id, `Weighted assessment: ${result.riskScore}% (${result.riskLevel}).`);
      await refreshData();
      showToast(`Risk score computed: ${result.riskScore}% (${result.riskLevel}).`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save risk assessment.', 'error');
    } finally {
      setRunningWeighted(false);
    }
  };

  const runAiAssessment = async () => {
    if (!profile || !activeCase) return;
    setRunningAi(true);
    setAiWarning(null);
    try {
      const res = await apiRequest<{
        suggestedScore: number;
        confidence: number;
        redFlags: string[];
        explanation: string;
        cached: boolean;
      }>('/api/ai/analyze-risk', {
        method: 'POST',
        body: {
          title: activeCase.title,
          category: activeCase.category,
          description: activeCase.description,
          indicators: caseIndicators.map((i) => `${i.type}: ${i.value}`).slice(0, 30),
        },
      });
      const level = riskLevelFromScore(res.suggestedScore, riskWeights);
      await addDoc(collection(db, 'riskAssessments'), {
        caseId: activeCase.id,
        riskScore: res.suggestedScore,
        riskLevel: level,
        confidence: res.confidence,
        redFlags: res.redFlags.slice(0, 20),
        evidenceRefs: caseIndicators.slice(0, 10).map((i) => i.value),
        explanation: `${res.explanation} [AI-assisted recommendation${res.cached ? ' · cached' : ''} — requires human verification.]`,
        aiAssisted: true,
        createdByUid: profile.uid,
        createdAt: serverTimestamp(),
      });
      await recordTimelineEvent(profile, activeCase.id, 'ai_risk_scored', 'AI-Assisted Risk Evaluation Added', `Suggested score ${res.suggestedScore}% (confidence ${res.confidence}%).`);
      await recordAuditLog(profile, 'AI_RISK_ASSESSMENT', 'cases', activeCase.id, `AI evaluation score ${res.suggestedScore}% (${level}).`);
      await refreshData();
      showToast('AI-assisted explainable assessment saved.', 'success');
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'AI service temporarily unavailable.';
      setAiWarning(msg);
      showToast(msg, 'error');
    } finally {
      setRunningAi(false);
    }
  };

  return (
    <div>
      <ModuleHeader
        title={`2. ${t.nav.risk}`}
        description={t.modules.riskDesc}
        note={t.disclaimer.aiNote}
      />

      <Panel className="p-5 mb-6">
        <div className="flex flex-col md:flex-row md:items-end gap-4">
          <div className="flex-1">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Select Investigation Case
            </label>
            <select
              value={activeCaseId}
              onChange={(e) => setSelectedCaseId(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070E1B]"
            >
              {data.cases.length === 0 && <option value="">No cases available</option>}
              {data.cases.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.caseCode} — {c.title} ({c.riskScore}%)
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void runWeightedAssessment()}
              disabled={!activeCase || runningWeighted}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0B5FFF] text-white hover:bg-[#094ED1] disabled:opacity-50"
            >
              <Gauge className="w-3.5 h-3.5" />
              {runningWeighted ? 'Scoring...' : 'Run Weighted Assessment'}
            </button>
            <button
              type="button"
              onClick={() => void runAiAssessment()}
              disabled={!activeCase || runningAi}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
            >
              <Bot className="w-3.5 h-3.5" />
              {runningAi ? 'Analysing...' : 'Run AI Explanation'}
            </button>
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div><span className="text-slate-500">URL Weight:</span> <span className="font-mono tabular-nums">{riskWeights.urlWeight}</span></div>
          <div><span className="text-slate-500">UPI Weight:</span> <span className="font-mono tabular-nums">{riskWeights.upiWeight}</span></div>
          <div><span className="text-slate-500">High Threshold:</span> <span className="font-mono tabular-nums">{riskWeights.highThreshold}%</span></div>
          <div><span className="text-slate-500">Critical Threshold:</span> <span className="font-mono tabular-nums">{riskWeights.criticalThreshold}%</span></div>
        </div>

        {aiWarning && (
          <div className="mt-3 rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 p-3 flex items-center gap-2 text-xs text-amber-800 dark:text-amber-300">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{aiWarning}</span>
          </div>
        )}
      </Panel>

      {data.riskAssessments.length === 0 ? (
        <Panel><EmptyState title="No risk assessments recorded" description="Select a case above and run a weighted or AI-assisted explainable assessment." /></Panel>
      ) : (
        <div className="space-y-4">
          {data.riskAssessments.map((ra) => {
            const c = data.cases.find((item) => item.id === ra.caseId);
            return (
              <Panel key={ra.id} className="p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <span className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {c?.caseCode || ra.caseId}
                    </span>
                    <span className="mx-2 text-slate-300 dark:text-slate-700">·</span>
                    <RiskText level={ra.riskLevel} score={ra.riskScore} />
                    <span className="mx-2 text-slate-300 dark:text-slate-700">·</span>
                    <span className="text-xs text-slate-500 tabular-nums">Confidence: {ra.confidence}%</span>
                    {ra.aiAssisted && (
                      <span className="ml-2 text-xs text-[#0B5FFF] dark:text-[#06B6D4] font-medium">
                        AI-Assisted
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] font-mono text-slate-500">{formatTimestamp(ra.createdAt)}</span>
                </div>
                <p className="mt-3 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">{ra.explanation}</p>
                {ra.redFlags.length > 0 && (
                  <div className="mt-3">
                    <p className="text-[11px] font-medium text-slate-500 mb-1.5">Identified Red Flags</p>
                    <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300 list-disc pl-5">
                      {ra.redFlags.map((rf, i) => <li key={i}>{rf}</li>)}
                    </ul>
                  </div>
                )}
              </Panel>
            );
          })}
        </div>
      )}
    </div>
  );
};
