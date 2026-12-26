import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { AuthScreen } from './components/auth/AuthScreen';
import { PatternChallenge } from './components/auth/PatternChallenge';
import { CommandLayout } from './components/layout/CommandLayout';
import { OverviewDashboard } from './components/modules/OverviewDashboard';
import { IndicatorExtractionModule } from './components/modules/IndicatorExtractionModule';
import { RiskIntelligenceModule } from './components/modules/RiskIntelligenceModule';
import { DomainIntelligenceModule } from './components/modules/DomainIntelligenceModule';
import { PaymentIntelligenceModule } from './components/modules/PaymentIntelligenceModule';
import { EvidenceManagementModule } from './components/modules/EvidenceManagementModule';
import { HumanVerificationModule } from './components/modules/HumanVerificationModule';
import { DraftNoticesModule } from './components/modules/DraftNoticesModule';
import { TamilNaduMapModule } from './components/modules/TamilNaduMapModule';
import { AiAssistantModule } from './components/modules/AiAssistantModule';
import { ThreatGraphModule } from './components/modules/ThreatGraphModule';
import { LiveMonitoringModule } from './components/modules/LiveMonitoringModule';
import { CaseManagementModule } from './components/modules/CaseManagementModule';
import { AdvancedAnalyticsModule } from './components/modules/AdvancedAnalyticsModule';
import { ReportsModule } from './components/modules/ReportsModule';
import { AuditTrailModule } from './components/modules/AuditTrailModule';
import { SettingsModule } from './components/modules/SettingsModule';

const AppContent: React.FC = () => {
  const { authReady, firebaseUser, patternPassed, activeSection } = useApp();

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#070E1B] text-slate-600 dark:text-slate-300 text-sm">
        Loading Cyber Patrol Command Centre...
      </div>
    );
  }

  if (!firebaseUser) {
    return <AuthScreen />;
  }

  if (!patternPassed) {
    return <PatternChallenge />;
  }

  const renderSection = () => {
    switch (activeSection) {
      case 'overview':
        return <OverviewDashboard />;
      case 'indicators':
        return <IndicatorExtractionModule />;
      case 'risk':
        return <RiskIntelligenceModule />;
      case 'domains':
        return <DomainIntelligenceModule />;
      case 'payments':
        return <PaymentIntelligenceModule />;
      case 'evidence':
        return <EvidenceManagementModule />;
      case 'verification':
        return <HumanVerificationModule />;
      case 'notices':
        return <DraftNoticesModule />;
      case 'map':
        return <TamilNaduMapModule />;
      case 'assistant':
        return <AiAssistantModule />;
      case 'graph':
        return <ThreatGraphModule />;
      case 'monitoring':
        return <LiveMonitoringModule />;
      case 'cases':
        return <CaseManagementModule />;
      case 'analytics':
        return <AdvancedAnalyticsModule />;
      case 'reports':
        return <ReportsModule />;
      case 'audit':
        return <AuditTrailModule />;
      case 'settings':
        return <SettingsModule />;
      default:
        return <OverviewDashboard />;
    }
  };

  return <CommandLayout>{renderSection()}</CommandLayout>;
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppContent />
      </AppProvider>
    </ErrorBoundary>
  );
}
