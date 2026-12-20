export type IssueCategory = 'accessibility' | 'links' | 'console' | 'seo';
export type IssueSeverity = 'critical' | 'warning' | 'info';
export type ViewportMode = 'desktop' | 'mobile';

export interface AuditIssue {
  id: string;
  category: IssueCategory;
  severity: IssueSeverity;
  code: string;
  title: string;
  detail: string;
  selector?: string;
  snippet?: string;
  status?: 'verified_fixed' | 'remaining';
  fixApplied?: string;
}

export interface CategoryScores {
  accessibility: number;
  links: number;
  console: number;
  seo: number;
}

export interface DomSnapshot {
  url: string;
  finalUrl: string;
  title: string;
  lang: string;
  metaDescription: string;
  hasViewport: boolean;
  hasOgTitle: boolean;
  hasOgDescription: boolean;
  hasCanonical: boolean;
  h1Text: string;
  hasMainLandmark: boolean;
  bodyTextSample: string;
  issues: AuditIssue[];
  categoryScores: CategoryScores;
  overallScore: number;
  stats: {
    imagesTotal: number;
    imagesMissingAlt: number;
    imagesBroken: number;
    linksTotal: number;
    linksChecked: number;
    linksBroken: number;
    lowContrastCount: number;
    unlabeledControls: number;
    consoleErrors: number;
    networkErrors: number;
  };
}

export interface NexusTrace {
  id: string;
  task: string;
  requestedModel: string;
  routedModel: string;
  mode: 'open-weight-only';
  latencyMs: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  tokensPerSec: number;
  costUsd: number;
  closedBaselineUsd: number;
  savingsPct: number;
}

export interface GeneratedPatch {
  css: string;
  domFixes: Array<{
    selector: string;
    action: 'setAttribute' | 'setText' | 'addRole' | 'addAlt' | 'fixLink';
    attr?: string;
    value: string;
    reason: string;
  }>;
  metaFixes: {
    lang?: string;
    title?: string;
    description?: string;
    viewport?: string;
    ogTitle?: string;
    ogDescription?: string;
    canonical?: string;
  };
  summary: string;
  highlights: string[];
}

export interface PerformanceMetrics {
  domContentLoadedMs: number;
  firstPaintMs: number;
  loadTimeMs: number;
  resourceCount: number;
  transferKb: number;
}

export interface SecurityHeaderCheck {
  header: string;
  present: boolean;
  value?: string;
  recommended: string;
}

export interface AuditResult {
  id: string;
  createdAt: string;
  viewport: ViewportMode;
  url: string;
  finalUrl: string;
  pageTitle: string;
  durationMs: number;
  performance?: PerformanceMetrics;
  securityHeaders?: SecurityHeaderCheck[];
  patchedHtmlUrl?: string;
  before: {
    overallScore: number;
    categoryScores: CategoryScores;
    screenshotUrl: string;
    issueCount: number;
    stats: DomSnapshot['stats'];
  };
  after: {
    overallScore: number;
    categoryScores: CategoryScores;
    screenshotUrl: string;
    issueCount: number;
    stats: DomSnapshot['stats'];
  };
  scoreDelta: number;
  verifiedFixedCount: number;
  remainingCount: number;
  issues: AuditIssue[];
  patch: GeneratedPatch;
  patchFiles: {
    css: string;
    htmlSnippet: string;
    scriptSnippet: string;
    prMarkdown: string;
  };
  nexusTraces: NexusTrace[];
  nexusTotals: {
    calls: number;
    totalTokens: number;
    avgTokensPerSec: number;
    totalLatencyMs: number;
    totalCostUsd: number;
    closedBaselineUsd: number;
    savingsPct: number;
    modelsUsed: string[];
  };
}

export interface NexusAnalyticsSummary {
  totalAudits: number;
  totalIssuesFixed: number;
  avgScoreDelta: number;
  totalNexusCalls: number;
  totalTokens: number;
  avgTokensPerSec: number;
  peakTokensPerSec: number;
  totalCostUsd: number;
  closedBaselineUsd: number;
  savingsPct: number;
  modelsUsed: string[];
}
