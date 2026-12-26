import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  testConnection,
} from '../lib/firebase';
import { translations, type Translations } from '../lib/i18n';
import { recordAuditLog } from '../lib/audit';
import { DEFAULT_RISK_WEIGHTS, type RiskWeightsConfig } from '../lib/extraction';
import type {
  AuditLog,
  Complaint,
  DomainAnalysis,
  DraftNotice,
  EvidenceItem,
  Indicator,
  IntelligenceRule,
  InvestigationCase,
  Language,
  MonitoringTarget,
  NavSection,
  NotificationItem,
  PaymentAnalysis,
  ReportRecord,
  RiskAssessment,
  ThemeMode,
  TimelineEvent,
  UserProfile,
  VerificationDecision,
} from '../types';

export interface WorkspaceData {
  cases: InvestigationCase[];
  complaints: Complaint[];
  indicators: Indicator[];
  riskAssessments: RiskAssessment[];
  domainAnalyses: DomainAnalysis[];
  paymentAnalyses: PaymentAnalysis[];
  evidence: EvidenceItem[];
  verifications: VerificationDecision[];
  notices: DraftNotice[];
  monitoringTargets: MonitoringTarget[];
  reports: ReportRecord[];
  notifications: NotificationItem[];
  auditLogs: AuditLog[];
  rules: IntelligenceRule[];
  timelineEvents: TimelineEvent[];
}

const EMPTY_DATA: WorkspaceData = {
  cases: [],
  complaints: [],
  indicators: [],
  riskAssessments: [],
  domainAnalyses: [],
  paymentAnalyses: [],
  evidence: [],
  verifications: [],
  notices: [],
  monitoringTargets: [],
  reports: [],
  notifications: [],
  auditLogs: [],
  rules: [],
  timelineEvents: [],
};

interface AppContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  patternPassed: boolean;
  challengePassToken: string | null;
  completePatternChallenge: (token: string) => void;
  theme: ThemeMode;
  toggleTheme: () => Promise<void>;
  setThemeMode: (mode: ThemeMode) => Promise<void>;
  language: Language;
  setLanguage: (lang: Language) => Promise<void>;
  t: Translations;
  activeSection: NavSection;
  setActiveSection: (section: NavSection) => void;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  selectedCaseId: string | null;
  setSelectedCaseId: (id: string | null) => void;
  data: WorkspaceData;
  dataLoading: boolean;
  dataError: string | null;
  refreshData: () => Promise<void>;
  riskWeights: RiskWeightsConfig;
  handleLogout: () => Promise<void>;
  updateProfileLocally: (patch: Partial<UserProfile>) => void;
  toast: { message: string; type: 'success' | 'error' | 'info' } | null;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [patternPassed, setPatternPassed] = useState(false);
  const [challengePassToken, setChallengePassToken] = useState<string | null>(null);

  const [theme, setThemeState] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('cp_theme_pref');
    return saved === 'dark' ? 'dark' : 'light';
  });
  const [language, setLanguageState] = useState<Language>(() => {
    const saved = localStorage.getItem('cp_lang_pref');
    return saved === 'ta' ? 'ta' : 'en';
  });

  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [globalSearch, setGlobalSearch] = useState('');
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [data, setData] = useState<WorkspaceData>(EMPTY_DATA);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToast({ message, type });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4000);
  }, []);

  // Sync Tailwind v4 `.dark` class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('cp_theme_pref', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('cp_lang_pref', language);
    document.documentElement.lang = language;
  }, [language]);

  // Connectivity check on mount
  useEffect(() => {
    void testConnection();
  }, []);

  const ensureUserProfile = useCallback(async (user: User): Promise<UserProfile> => {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const existing = snap.data() as UserProfile;
      setThemeState(existing.theme || 'light');
      setLanguageState(existing.language || 'en');
      return existing;
    }

    const isBootAdmin =
      Boolean(user.emailVerified) && user.email === BOOTSTRAPPED_ADMIN_EMAIL;
    const newProfile: UserProfile = {
      uid: user.uid,
      email: user.email || '',
      displayName: user.displayName || user.email?.split('@')[0] || 'Analyst',
      role: isBootAdmin ? 'admin' : 'analyst',
      department: 'Cyber Patrolling & Digital Intelligence',
      theme: localStorage.getItem('cp_theme_pref') === 'dark' ? 'dark' : 'light',
      language: localStorage.getItem('cp_lang_pref') === 'ta' ? 'ta' : 'en',
    };

    try {
      await setDoc(ref, {
        ...newProfile,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      console.warn('Could not persist user profile immediately (email verification may be pending):', err);
    }
    return newProfile;
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          const p = await ensureUserProfile(user);
          setProfile(p);
        } catch (err) {
          console.error('Profile load error:', err);
          setProfile({
            uid: user.uid,
            email: user.email || '',
            displayName: user.displayName || user.email?.split('@')[0] || 'Analyst',
            role: user.email === BOOTSTRAPPED_ADMIN_EMAIL && user.emailVerified ? 'admin' : 'analyst',
            theme,
            language,
          });
        }
      } else {
        setProfile(null);
        setPatternPassed(false);
        setChallengePassToken(null);
        setData(EMPTY_DATA);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [ensureUserProfile]);

  const safeList = async <T,>(colName: string, ownerField?: string, maxCount = 100): Promise<T[]> => {
    const uid = auth.currentUser?.uid;
    if (!uid) return [];
    try {
      const ref = collection(db, colName);
      const q = ownerField
        ? query(ref, where(ownerField, '==', uid), limit(maxCount))
        : query(ref, orderBy('createdAt', 'desc'), limit(maxCount));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as T);
    } catch {
      try {
        const ref = collection(db, colName);
        const q = ownerField
          ? query(ref, where(ownerField, '==', uid), limit(maxCount))
          : query(ref, limit(maxCount));
        const snap = await getDocs(q);
        return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as T);
      } catch {
        return [];
      }
    }
  };

  const refreshData = useCallback(async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    setDataLoading(true);
    setDataError(null);
    try {
      const [
        cases,
        complaints,
        indicators,
        riskAssessments,
        domainAnalyses,
        paymentAnalyses,
        evidence,
        verifications,
        notices,
        monitoringTargets,
        reports,
        notifications,
        auditLogs,
        rules,
        timelineEvents,
      ] = await Promise.all([
        safeList<InvestigationCase>('cases'),
        safeList<Complaint>('complaints'),
        safeList<Indicator>('indicators', undefined, 250),
        safeList<RiskAssessment>('riskAssessments'),
        safeList<DomainAnalysis>('domainAnalyses'),
        safeList<PaymentAnalysis>('paymentAnalyses'),
        safeList<EvidenceItem>('evidence'),
        safeList<VerificationDecision>('verifications'),
        safeList<DraftNotice>('notices'),
        safeList<MonitoringTarget>('monitoringTargets'),
        safeList<ReportRecord>('reports'),
        safeList<NotificationItem>('notifications', 'recipientUid', 50),
        safeList<AuditLog>('auditLogs', undefined, 150),
        safeList<IntelligenceRule>('intelligenceRules', undefined, 50),
        safeList<TimelineEvent>('timelineEvents', undefined, 150),
      ]);

      setData({
        cases,
        complaints,
        indicators,
        riskAssessments,
        domainAnalyses,
        paymentAnalyses,
        evidence,
        verifications,
        notices,
        monitoringTargets,
        reports,
        notifications,
        auditLogs,
        rules,
        timelineEvents,
      });
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Unable to load workspace records.');
    } finally {
      setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authReady && firebaseUser && patternPassed) {
      void refreshData();
    }
  }, [authReady, firebaseUser, patternPassed, refreshData]);

  const riskWeights: RiskWeightsConfig = React.useMemo(() => {
    const map = new Map(data.rules.map((r) => [r.ruleKey, r.value]));
    return {
      urlWeight: map.get('url_weight') ?? DEFAULT_RISK_WEIGHTS.urlWeight,
      upiWeight: map.get('upi_weight') ?? DEFAULT_RISK_WEIGHTS.upiWeight,
      suspiciousKeywordWeight:
        map.get('keyword_weight') ?? DEFAULT_RISK_WEIGHTS.suspiciousKeywordWeight,
      highAbuseTldWeight:
        map.get('tld_weight') ?? DEFAULT_RISK_WEIGHTS.highAbuseTldWeight,
      telegramWhatsappWeight:
        map.get('messaging_weight') ?? DEFAULT_RISK_WEIGHTS.telegramWhatsappWeight,
      ipLiteralWeight: map.get('ip_weight') ?? DEFAULT_RISK_WEIGHTS.ipLiteralWeight,
      highThreshold: map.get('high_threshold') ?? DEFAULT_RISK_WEIGHTS.highThreshold,
      criticalThreshold:
        map.get('critical_threshold') ?? DEFAULT_RISK_WEIGHTS.criticalThreshold,
    };
  }, [data.rules]);

  const setThemeMode = useCallback(
    async (mode: ThemeMode) => {
      setThemeState(mode);
      if (firebaseUser) {
        try {
          await updateDoc(doc(db, 'users', firebaseUser.uid), {
            theme: mode,
            updatedAt: serverTimestamp(),
          });
          setProfile((prev) => (prev ? { ...prev, theme: mode } : prev));
        } catch {
          // Local preference remains active even if user email not yet verified
        }
      }
    },
    [firebaseUser]
  );

  const toggleTheme = useCallback(async () => {
    await setThemeMode(theme === 'dark' ? 'light' : 'dark');
  }, [theme, setThemeMode]);

  const setLanguage = useCallback(
    async (lang: Language) => {
      setLanguageState(lang);
      if (firebaseUser) {
        try {
          await updateDoc(doc(db, 'users', firebaseUser.uid), {
            language: lang,
            updatedAt: serverTimestamp(),
          });
          setProfile((prev) => (prev ? { ...prev, language: lang } : prev));
        } catch {
          // Local preference remains active
        }
      }
    },
    [firebaseUser]
  );

  const completePatternChallenge = useCallback(
    (token: string) => {
      setChallengePassToken(token);
      setPatternPassed(true);
      if (profile) {
        void recordAuditLog(
          profile,
          'PATTERN_CHALLENGE_PASSED',
          'auth',
          profile.uid,
          'Completed rotating visual application access challenge.'
        );
      }
    },
    [profile]
  );

  const handleLogout = useCallback(async () => {
    if (profile) {
      await recordAuditLog(profile, 'USER_LOGOUT', 'auth', profile.uid, 'User signed out.');
    }
    await signOut(auth);
    setPatternPassed(false);
    setChallengePassToken(null);
    setProfile(null);
    setData(EMPTY_DATA);
    setActiveSection('overview');
  }, [profile]);

  const updateProfileLocally = useCallback((patch: Partial<UserProfile>) => {
    setProfile((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

  return (
    <AppContext.Provider
      value={{
        firebaseUser,
        profile,
        authReady,
        patternPassed,
        challengePassToken,
        completePatternChallenge,
        theme,
        toggleTheme,
        setThemeMode,
        language,
        setLanguage,
        t: translations[language],
        activeSection,
        setActiveSection,
        globalSearch,
        setGlobalSearch,
        selectedCaseId,
        setSelectedCaseId,
        data,
        dataLoading,
        dataError,
        refreshData,
        riskWeights,
        handleLogout,
        updateProfileLocally,
        toast,
        showToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
