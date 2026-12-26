import type { Language, NavSection } from '../types';

export interface Translations {
  brand: string;
  dashboardTitle: string;
  globalSearchPlaceholder: string;
  sampleDataLabel: string;
  loadSampleData: string;
  clear: string;
  submit: string;
  save: string;
  cancel: string;
  exportCsv: string;
  exportXlsx: string;
  exportPdf: string;
  exportDocx: string;
  refresh: string;
  logout: string;
  profile: string;
  lightMode: string;
  darkMode: string;
  notifications: string;
  noNotifications: string;
  markAllRead: string;
  auth: {
    signInTitle: string;
    signInSubtitle: string;
    registerTitle: string;
    forgotTitle: string;
    email: string;
    password: string;
    displayName: string;
    signInBtn: string;
    registerBtn: string;
    googleBtn: string;
    forgotLink: string;
    sendResetBtn: string;
    backToLogin: string;
    needAccount: string;
    haveAccount: string;
    patternTitle: string;
    patternSubtitle: string;
    patternDisclaimer: string;
    referencePatternLabel: string;
    drawHereLabel: string;
    grid3x3: string;
    grid4x4: string;
    expiresIn: string;
    attemptsRemaining: string;
    newPattern: string;
    verifyPattern: string;
    patternSuccess: string;
    lockedMessage: string;
  };
  nav: Record<NavSection, string>;
  kpi: {
    complaintsAnalysed: string;
    indicatorsExtracted: string;
    highRiskIndicators: string;
    criticalCases: string;
    pendingVerification: string;
    activeInvestigations: string;
  };
  sections: {
    activityTrend: string;
    riskDistribution: string;
    fraudCategories: string;
    repeatedIndicators: string;
    districtDistribution: string;
    recentActivities: string;
    pendingQueue: string;
    latestAlerts: string;
  };
  modules: {
    indicatorsDesc: string;
    riskDesc: string;
    domainsDesc: string;
    paymentsDesc: string;
    evidenceDesc: string;
    verificationDesc: string;
    noticesDesc: string;
    mapDesc: string;
    assistantDesc: string;
    graphDesc: string;
    monitoringDesc: string;
    casesDesc: string;
    analyticsDesc: string;
    reportsDesc: string;
    auditDesc: string;
    settingsDesc: string;
  };
  table: {
    caseId: string;
    category: string;
    riskLevel: string;
    detectionDate: string;
    status: string;
    analyst: string;
    actions: string;
    type: string;
    value: string;
    score: string;
    occurrences: string;
    source: string;
    noData: string;
  };
  disclaimer: {
    aiNote: string;
    sampleMapNote: string;
    passiveNote: string;
    humanReviewNote: string;
    noticeDraftNote: string;
  };
}

export const translations: Record<Language, Translations> = {
  en: {
    brand: 'Cyber Patrol',
    dashboardTitle: 'Cyber Intelligence Command Centre',
    globalSearchPlaceholder: 'Search cases, indicators, domains, districts...',
    sampleDataLabel: 'SAMPLE DATA',
    loadSampleData: 'Load Sample Dataset',
    clear: 'Clear',
    submit: 'Submit',
    save: 'Save',
    cancel: 'Cancel',
    exportCsv: 'Export CSV',
    exportXlsx: 'Export XLSX',
    exportPdf: 'Export PDF',
    exportDocx: 'Export DOCX',
    refresh: 'Refresh',
    logout: 'Sign Out',
    profile: 'Profile',
    lightMode: 'Light Mode',
    darkMode: 'Dark Mode',
    notifications: 'Notifications',
    noNotifications: 'No new alerts.',
    markAllRead: 'Mark all read',
    auth: {
      signInTitle: 'Access Command Centre',
      signInSubtitle: 'Sign in with your authorised account to access cyber patrolling modules.',
      registerTitle: 'Create Analyst Account',
      forgotTitle: 'Reset Password',
      email: 'Email address',
      password: 'Password',
      displayName: 'Full name',
      signInBtn: 'Sign In',
      registerBtn: 'Create Account',
      googleBtn: 'Continue with Google',
      forgotLink: 'Forgot password?',
      sendResetBtn: 'Send Reset Link',
      backToLogin: 'Back to Sign In',
      needAccount: 'New user? Register an account',
      haveAccount: 'Already registered? Sign In',
      patternTitle: 'Visual Pattern Access Challenge',
      patternSubtitle: 'Reproduce the reference pattern shown below by connecting the points in exact order.',
      patternDisclaimer:
        'Security notice: Because the reference pattern is displayed below, this step is a visual application access challenge / demonstration mechanism and is not secure multi-factor authentication.',
      referencePatternLabel: 'Reference Pattern (Connect in order)',
      drawHereLabel: 'Draw Pattern Below',
      grid3x3: '3×3 Grid',
      grid4x4: '4×4 Grid',
      expiresIn: 'Rotates in',
      attemptsRemaining: 'Attempts left',
      newPattern: 'New Pattern',
      verifyPattern: 'Verify & Enter',
      patternSuccess: 'Pattern matched. Entering Command Centre...',
      lockedMessage: 'Temporary lockout active due to repeated incorrect attempts.',
    },
    nav: {
      overview: 'Overview',
      indicators: 'Indicator Extraction',
      risk: 'Risk Intelligence',
      domains: 'Domain Intelligence',
      payments: 'Payment Intelligence',
      evidence: 'Evidence Management',
      verification: 'Human Verification',
      notices: 'Draft Notices',
      map: 'Threat Intelligence Map',
      assistant: 'AI Investigation Assistant',
      graph: 'Threat Relationship Graph',
      monitoring: 'Live Monitoring Centre',
      cases: 'Case Management',
      analytics: 'Advanced Analytics',
      reports: 'Reports',
      audit: 'Audit Trail',
      settings: 'Settings',
    },
    kpi: {
      complaintsAnalysed: 'Complaints Analysed',
      indicatorsExtracted: 'Indicators Extracted',
      highRiskIndicators: 'High-Risk Indicators',
      criticalCases: 'Critical-Risk Cases',
      pendingVerification: 'Pending Verification',
      activeInvestigations: 'Active Investigations',
    },
    sections: {
      activityTrend: 'Cybercrime Activity Trend',
      riskDistribution: 'Risk Distribution',
      fraudCategories: 'Fraud Category Distribution',
      repeatedIndicators: 'Most Repeated Indicators',
      districtDistribution: 'District-Wise Distribution',
      recentActivities: 'Recent Investigation Activities',
      pendingQueue: 'Pending Verification Queue',
      latestAlerts: 'Latest Threat Alerts',
    },
    modules: {
      indicatorsDesc: 'Upload NCRP CSV/XLSX complaint datasets to extract URLs, domains, IPs, phones, emails, UPI IDs, payment links, WhatsApp, Telegram, and social profiles.',
      riskDesc: 'Configurable weighted risk scoring with explainable red flags, evidence contributions, confidence estimates, and optional Gemini assistance.',
      domainsDesc: 'Authorised passive DNS, TLS/SSL certificate, availability, redirect, and lookalike domain similarity analysis.',
      paymentsDesc: 'Classify payment indicators (UPI, QR, IMPS, NEFT, RTGS, crypto, wallets, cards, gift cards) and assess risk signals.',
      evidenceDesc: 'Generate client-side SHA-256 integrity hashes, preserve metadata and original/final URLs, and verify evidence integrity.',
      verificationDesc: 'Mandatory human-in-the-loop review workspace before final classification or enforcement recommendations.',
      noticesDesc: 'Prepare editable Section 79(3)(b) and operational draft notices for banks, PSPs, registrars, and telecom operators.',
      mapDesc: 'Interactive Tamil Nadu district-wise cybercrime indicator map with category and risk filters.',
      assistantDesc: 'Evidence-grounded Gemini investigation assistant operating strictly over accessible case records.',
      graphDesc: 'Interactive node-link graph connecting domains, IPs, UPI IDs, phones, emails, payment links, and complaint IDs.',
      monitoringDesc: 'Scheduled passive domain checks for availability, DNS changes, TLS expiry, and threat alert tracking.',
      casesDesc: 'End-to-end investigation lifecycle with chronological timelines and assignment controls.',
      analyticsDesc: 'Trend breakdowns, fraud categories, repeated IOC analytics, and district comparisons.',
      reportsDesc: 'Generate downloadable PDF and DOCX investigation reports with audit references.',
      auditDesc: 'Tamper-resistant append-only log of authentication, uploads, reviews, notices, and rule updates.',
      settingsDesc: 'Manage profile preferences, theme, language, and administrator-configurable risk intelligence rules.',
    },
    table: {
      caseId: 'Case ID',
      category: 'Category',
      riskLevel: 'Risk Level',
      detectionDate: 'Detection Date',
      status: 'Verification Status',
      analyst: 'Assigned Analyst',
      actions: 'Actions',
      type: 'Type',
      value: 'Indicator Value',
      score: 'Risk Score',
      occurrences: 'Occurrences',
      source: 'Source Field',
      noData: 'No records found. Upload data or load sample records to begin.',
    },
    disclaimer: {
      aiNote: 'AI predictions are analytical indicators only and never constitute confirmed criminal activity.',
      sampleMapNote: 'SAMPLE DATA — Displayed district figures are illustrative demonstration data, not official government statistics.',
      passiveNote: 'Passive analysis only. No credentials or personal information are ever submitted to investigated websites.',
      humanReviewNote: 'Human verification is mandatory before final classification or enforcement recommendations.',
      noticeDraftNote: 'All notices remain DRAFT pending legal applicability review and authorised human approval.',
    },
  },
  ta: {
    brand: 'சைபர் ரோந்து',
    dashboardTitle: 'சைபர் நுண்ணறிவு கட்டுப்பாட்டு மையம்',
    globalSearchPlaceholder: 'வழக்குகள், குறியீடுகள், டொமைன்கள், மாவட்டங்களைத் தேடுக...',
    sampleDataLabel: 'மாதிரித் தரவு',
    loadSampleData: 'மாதிரித் தரவை ஏற்று',
    clear: 'அழி',
    submit: 'சமர்ப்பி',
    save: 'சேமி',
    cancel: 'ரத்து',
    exportCsv: 'CSV ஏற்றுமதி',
    exportXlsx: 'XLSX ஏற்றுமதி',
    exportPdf: 'PDF ஏற்றுமதி',
    exportDocx: 'DOCX ஏற்றுமதி',
    refresh: 'புதுப்பி',
    logout: 'வெளியேறு',
    profile: 'சுயவிவரம்',
    lightMode: 'ஒளி பயன்முறை',
    darkMode: 'இருள் பயன்முறை',
    notifications: 'அறிவிப்புகள்',
    noNotifications: 'புதிய எச்சரிக்கைகள் இல்லை.',
    markAllRead: 'அனைத்தையும் படித்ததாக குறி',
    auth: {
      signInTitle: 'கட்டுப்பாட்டு மைய அணுகல்',
      signInSubtitle: 'சைபர் ரோந்து தொகுதிகளைப் பயன்படுத்த உங்கள் அங்கீகரிக்கப்பட்ட கணக்கில் உள்நுழையவும்.',
      registerTitle: 'பகுப்பாய்வாளர் கணக்கு உருவாக்கு',
      forgotTitle: 'கடவுச்சொல் மீட்டமைப்பு',
      email: 'மின்னஞ்சல் முகவரி',
      password: 'கடவுச்சொல்',
      displayName: 'முழுப் பெயர்',
      signInBtn: 'உள்நுழை',
      registerBtn: 'கணக்கு உருவாக்கு',
      googleBtn: 'Google உடன் தொடரவும்',
      forgotLink: 'கடவுச்சொல் மறந்ததா?',
      sendResetBtn: 'மீட்டமைப்பு இணைப்பு அனுப்பு',
      backToLogin: 'உள்நுழைவுக்குத் திரும்பு',
      needAccount: 'புதிய பயனரா? கணக்கு பதிவு செய்க',
      haveAccount: 'ஏற்கனவே கணக்கு உள்ளதா? உள்நுழை',
      patternTitle: 'காட்சி வடிவ அணுகல் சோதனை',
      patternSubtitle: 'கீழே காட்டப்படும் குறிப்பு வடிவத்தை அதே வரிசையில் புள்ளிகளை இணைத்து வரையவும்.',
      patternDisclaimer:
        'பாதுகாப்பு அறிவிப்பு: குறிப்பு வடிவம் கீழே காண்பிக்கப்படுவதால், இது காட்சி அணுகல் சோதனை மட்டுமே; பாதுகாப்பான இரு-காரணி அங்கீகாரம் (MFA) அல்ல.',
      referencePatternLabel: 'குறிப்பு வடிவம் (வரிசையில் இணைக்கவும்)',
      drawHereLabel: 'கீழே வடிவத்தை வரையவும்',
      grid3x3: '3×3 கட்டம்',
      grid4x4: '4×4 கட்டம்',
      expiresIn: 'மாற்றத்திற்கு மீதமுள்ள நேரம்',
      attemptsRemaining: 'மீதமுள்ள முயற்சிகள்',
      newPattern: 'புதிய வடிவம்',
      verifyPattern: 'சரிபார்த்து நுழை',
      patternSuccess: 'வடிவம் பொருந்தியது. கட்டுப்பாட்டு மையம் திறக்கிறது...',
      lockedMessage: 'தொடர் தவறான முயற்சிகளால் தற்காலிக தடை செயல்படுத்தப்பட்டுள்ளது.',
    },
    nav: {
      overview: 'கண்ணோட்டம்',
      indicators: 'குறியீடு பிரித்தெடுத்தல்',
      risk: 'ஆபத்து நுண்ணறிவு',
      domains: 'டொமைன் நுண்ணறிவு',
      payments: 'கட்டண நுண்ணறிவு',
      evidence: 'ஆதார மேலாண்மை',
      verification: 'மனித சரிபார்ப்பு',
      notices: 'வரைவு அறிவிப்புகள்',
      map: 'அச்சுறுத்தல் நுண்ணறிவு வரைபடம்',
      assistant: 'AI விசாரணை உதவியாளர்',
      graph: 'அச்சுறுத்தல் தொடர்பு வரைபடம்',
      monitoring: 'நேரலை கண்காணிப்பு மையம்',
      cases: 'வழக்கு மேலாண்மை',
      analytics: 'மேம்பட்ட பகுப்பாய்வு',
      reports: 'அறிக்கைகள்',
      audit: 'தணிக்கை பதிவு',
      settings: 'அமைப்புகள்',
    },
    kpi: {
      complaintsAnalysed: 'ஆய்வு செய்யப்பட்ட புகார்கள்',
      indicatorsExtracted: 'பிரித்தெடுக்கப்பட்ட குறியீடுகள்',
      highRiskIndicators: 'அதிக ஆபத்து குறியீடுகள்',
      criticalCases: 'தீவிர ஆபத்து வழக்குகள்',
      pendingVerification: 'சரிபார்ப்பு நிலுவையில்',
      activeInvestigations: 'நடைபெறும் விசாரணைகள்',
    },
    sections: {
      activityTrend: 'சைபர் குற்ற செயல்பாட்டு போக்கு',
      riskDistribution: 'ஆபத்துப் பகிர்வு',
      fraudCategories: 'மோசடி வகைப் பகிர்வு',
      repeatedIndicators: 'அதிகம் திரும்ப வரும் குறியீடுகள்',
      districtDistribution: 'மாவட்ட வாரியான பகிர்வு',
      recentActivities: 'சமீபத்திய விசாரணை செயல்பாடுகள்',
      pendingQueue: 'மனித சரிபார்ப்பு வரிசை',
      latestAlerts: 'சமீபத்திய அச்சுறுத்தல் எச்சரிக்கைகள்',
    },
    modules: {
      indicatorsDesc: 'NCRP CSV/XLSX புகார் கோப்புகளை பதிவேற்றி URLகள், டொமைன்கள், IPகள், தொலைபேசி எண்கள், மின்னஞ்சல்கள், UPI IDகள் மற்றும் சமூக கணக்குகளைப் பிரித்தெடுக்கவும்.',
      riskDesc: 'விளக்கக்கூடிய சிவப்புக் கொடிகள், ஆதாரப் பங்களிப்பு மற்றும் விருப்ப Gemini உதவியுடன் எடையிடப்பட்ட ஆபத்து மதிப்பீடு.',
      domainsDesc: 'அங்கீகரிக்கப்பட்ட செயலற்ற DNS, TLS/SSL சான்றிதழ், கிடைக்கும் தன்மை, திருப்பிவிடல் மற்றும் ஒத்த டொமைன் பகுப்பாய்வு.',
      paymentsDesc: 'கட்டணக் குறியீடுகளை வகைப்படுத்தி (UPI, QR, IMPS, NEFT, RTGS, கிரிப்டோ, பணப்பைகள்) ஆபத்து சமிக்ஞைகளை மதிப்பிடுக.',
      evidenceDesc: 'SHA-256 ஒருமைப்பாட்டு ஹாஷ்களை உருவாக்கி, மூல/இறுதி URLகளுடன் ஆதார ஒருமைப்பாட்டைச் சரிபார்க்கவும்.',
      verificationDesc: 'இறுதி வகைப்பாட்டிற்கு முன் கட்டாய மனித சரிபார்ப்பு பணியிடம்.',
      noticesDesc: 'வங்கிகள், PSPகள், பதிவாளர்கள் மற்றும் தொலைத்தொடர்பு நிறுவனங்களுக்கான பிரிவு 79(3)(b) வரைவு அறிவிப்புகளைத் தயாரிக்கவும்.',
      mapDesc: 'வகை மற்றும் ஆபத்து வடிகட்டிகளுடன் தமிழ்நாடு மாவட்ட வாரியான ஊடாடும் வரைபடம்.',
      assistantDesc: 'அங்கீகரிக்கப்பட்ட வழக்கு தரவுகளின் அடிப்படையில் மட்டும் பதிலளிக்கும் Gemini விசாரணை உதவியாளர்.',
      graphDesc: 'டொமைன்கள், IPகள், UPI IDகள், எண்கள் மற்றும் புகார்களை இணைக்கும் ஊடாடும் தொடர்பு வரைபடம்.',
      monitoringDesc: 'டொமைன் கிடைக்கும் தன்மை, DNS மாற்றங்கள் மற்றும் SSL காலாவதி குறித்த திட்டமிடப்பட்ட கண்காணிப்பு.',
      casesDesc: 'காலவரிசை நிகழ்வுகள் மற்றும் ஒதுக்கீடு கட்டுப்பாடுகளுடன் முழுமையான வழக்கு மேலாண்மை.',
      analyticsDesc: 'புகார் போக்குகள், மோசடி வகைகள் மற்றும் மாவட்ட ஒப்பீட்டு பகுப்பாய்வுகள்.',
      reportsDesc: 'PDF மற்றும் DOCX வடிவங்களில் பதிவிறக்கக்கூடிய விசாரணை அறிக்கைகளை உருவாக்கவும்.',
      auditDesc: 'உள்நுழைவு, பதிவேற்றம், மதிப்பாய்வு மற்றும் விதி மாற்றங்களின் மாற்றமுடியாத தணிக்கை பதிவு.',
      settingsDesc: 'சுயவிவரம், தீம், மொழி மற்றும் நிர்வாகி ஆபத்து நுண்ணறிவு விதிகளை நிர்வகிக்கவும்.',
    },
    table: {
      caseId: 'வழக்கு எண்',
      category: 'வகை',
      riskLevel: 'ஆபத்து நிலை',
      detectionDate: 'கண்டறியப்பட்ட தேதி',
      status: 'சரிபார்ப்பு நிலை',
      analyst: 'பொறுப்புப் பகுப்பாய்வாளர்',
      actions: 'செயல்கள்',
      type: 'வகை',
      value: 'குறியீட்டு மதிப்பு',
      score: 'ஆபத்து மதிப்பெண்',
      occurrences: 'எண்ணிக்கை',
      source: 'மூலப் புலம்',
      noData: 'பதிவுகள் இல்லை. தொடங்க தரவைப் பதிவேற்றவும் அல்லது மாதிரித் தரவை ஏற்றவும்.',
    },
    disclaimer: {
      aiNote: 'AI கணிப்புகள் பகுப்பாய்வு குறியீடுகள் மட்டுமே; அவை உறுதிப்படுத்தப்பட்ட குற்றச் செயல் அல்ல.',
      sampleMapNote: 'மாதிரித் தரவு — காட்டப்படும் மாவட்ட புள்ளிவிவரங்கள் விளக்கத்திற்கானவை மட்டுமே; அதிகாரப்பூர்வ அரசுத் தரவு அல்ல.',
      passiveNote: 'செயலற்ற பகுப்பாய்வு மட்டுமே. விசாரிக்கப்படும் இணையதளங்களுக்கு எந்த கடவுச்சொல்லும் அனுப்பப்படுவதில்லை.',
      humanReviewNote: 'இறுதி வகைப்பாடு அல்லது நடவடிக்கை பரிந்துரைகளுக்கு முன் மனித சரிபார்ப்பு கட்டாயம்.',
      noticeDraftNote: 'அனைத்து அறிவிப்புகளும் அங்கீகரிக்கப்பட்ட மனித ஒப்புதல் வரை வரைவு (DRAFT) நிலையிலேயே இருக்கும்.',
    },
  },
};
