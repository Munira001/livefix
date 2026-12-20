import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  ExternalLink,
  Link2,
  Loader2,
  Monitor,
  Smartphone,
} from 'lucide-react';
import {
  ChromiumLogo,
  CursorArrow,
  FireworksLogo,
  GitHubLogo,
  LiveFixMark,
} from './components/BrandLogos';
import { CompareSlider } from './components/CompareSlider';
import type {
  AuditIssue,
  AuditResult,
  IssueCategory,
  NexusAnalyticsSummary,
  ViewportMode,
} from './types';

const SAMPLE_SITES = [
  { label: 'example.com', url: 'https://example.com' },
  { label: 'info.cern.ch', url: 'http://info.cern.ch' },
  { label: 'news.ycombinator.com', url: 'https://news.ycombinator.com' },
];

const PIPELINE_STEPS = [
  { id: 'launch', num: '01', label: 'Open Browser' },
  { id: 'scan', num: '02', label: 'Audit DOM' },
  { id: 'nexus', num: '03', label: 'Nexus Auto' },
  { id: 'inject', num: '04', label: 'Inject Live' },
  { id: 'verify', num: '05', label: 'Verify Proof' },
];

const SCRAMBLE_CHARS = '+>i!X#/*01';
const HERO_CYCLE_WORDS = ['heal', 'audit', 'patch', 'prove'];

function useCyclingScrambleWord(words: string[]) {
  const [wordIndex, setWordIndex] = useState(0);
  const [display, setDisplay] = useState(words[0]);

  useEffect(() => {
    const target = words[wordIndex];
    let frame = 0;
    const totalFrames = 14;
    const scrambleTimer = setInterval(() => {
      frame += 1;
      if (frame >= totalFrames) {
        setDisplay(target);
        clearInterval(scrambleTimer);
        return;
      }
      const settled = Math.floor((frame / totalFrames) * target.length);
      const next = target
        .split('')
        .map((ch, idx) =>
          idx < settled ? ch : SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)]
        )
        .join('');
      setDisplay(next);
    }, 48);

    const nextWordTimer = setTimeout(() => {
      setWordIndex((prev) => (prev + 1) % words.length);
    }, 2800);

    return () => {
      clearInterval(scrambleTimer);
      clearTimeout(nextWordTimer);
    };
  }, [wordIndex, words]);

  return display;
}

function downloadText(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(href);
}

const CATEGORY_LABELS: Record<IssueCategory, string> = {
  accessibility: 'Accessibility',
  seo: 'SEO & Meta',
  links: 'Links & Images',
  console: 'Console & JS',
};

export default function App() {
  const [urlInput, setUrlInput] = useState('');
  const [viewport, setViewport] = useState<ViewportMode>('desktop');
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState<{ step: string; message: string; percent: number } | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AuditResult | null>(null);
  const [history, setHistory] = useState<AuditResult[]>([]);
  const [analytics, setAnalytics] = useState<NexusAnalyticsSummary | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<'all' | IssueCategory>('all');
  const [patchTab, setPatchTab] = useState<'css' | 'html' | 'script' | 'pr'>('css');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const decodedWord = useCyclingScrambleWord(HERO_CYCLE_WORDS);

  const refreshAnalyticsAndHistory = async (autoSelectLatest = false) => {
    try {
      const [histRes, analyticsRes] = await Promise.all([
        fetch('/api/history'),
        fetch('/api/analytics'),
      ]);
      if (analyticsRes.ok) {
        setAnalytics((await analyticsRes.json()) as NexusAnalyticsSummary);
      }
      if (histRes.ok) {
        const data = (await histRes.json()) as { items?: AuditResult[] };
        const items = Array.isArray(data.items) ? data.items : [];
        setHistory(items);
        if (autoSelectLatest && items.length > 0) {
          setResult((prev) => prev || items[0]);
        }
      }
    } catch {
      // ignore network error on initial load
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sharedId = params.get('audit');
    if (sharedId) {
      fetch(`/api/audit/${encodeURIComponent(sharedId)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((item: AuditResult | null) => {
          if (item) {
            setResult(item);
            setViewport(item.viewport || 'desktop');
          }
          return refreshAnalyticsAndHistory(!item);
        })
        .catch(() => refreshAnalyticsAndHistory(true));
    } else {
      refreshAnalyticsAndHistory(true);
    }
  }, []);

  const selectAudit = (item: AuditResult) => {
    setResult(item);
    setCategoryFilter('all');
    const nextUrl = new URL(window.location.href);
    nextUrl.searchParams.set('audit', item.id);
    window.history.replaceState({}, '', nextUrl.toString());
  };

  const startAudit = (targetUrl?: string, vpOverride?: ViewportMode) => {
    const raw = (targetUrl ?? urlInput).trim();
    const activeVp = vpOverride ?? viewport;
    if (!raw || loading) return;
    if (targetUrl) setUrlInput(targetUrl);

    setError(null);
    setLoading(true);
    setProgress({
      step: 'launch',
      message: `Launching Chromium (${activeVp === 'mobile' ? '390×844' : '1280×800'}) for ${raw}...`,
      percent: 8,
    });

    const es = new EventSource(
      `/api/audit/stream?url=${encodeURIComponent(raw)}&viewport=${encodeURIComponent(activeVp)}`
    );

    es.addEventListener('progress', (ev) => {
      try {
        setProgress(JSON.parse((ev as MessageEvent).data));
      } catch {
        // ignore
      }
    });

    es.addEventListener('result', (ev) => {
      try {
        const audit = JSON.parse((ev as MessageEvent).data) as AuditResult;
        selectAudit(audit);
        refreshAnalyticsAndHistory(false);
      } finally {
        setLoading(false);
        setProgress(null);
        es.close();
      }
    });

    es.addEventListener('error', (ev) => {
      const msgEvent = ev as MessageEvent;
      if (msgEvent.data) {
        try {
          const parsed = JSON.parse(msgEvent.data) as { error?: string };
          setError(parsed.error || 'Audit failed.');
        } catch {
          setError('Audit failed. Please check the URL and try again.');
        }
      } else {
        setError('Connection interrupted while scanning. Please try again.');
      }
      setLoading(false);
      setProgress(null);
      es.close();
    });
  };

  const copyWithFeedback = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const filteredIssues: AuditIssue[] = result
    ? categoryFilter === 'all'
      ? result.issues
      : result.issues.filter((i) => i.category === categoryFilter)
    : [];

  const activePatchCode = result
    ? patchTab === 'css'
      ? result.patchFiles.css
      : patchTab === 'html'
        ? result.patchFiles.htmlSnippet
        : patchTab === 'script'
          ? result.patchFiles.scriptSnippet
          : result.patchFiles.prMarkdown || ''
    : '';

  return (
    <div className="min-h-screen bg-white text-[#0a0a0a]">
      {/* Whisper-quiet Inspect-style navigation bar */}
      <header className="sticky top-0 z-30 border-b border-[#e5e5e5] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-5 sm:px-8">
          <a href="/" className="flex items-center gap-2 text-sm font-medium tracking-tight text-[#0a0a0a]">
            <LiveFixMark className="h-4 w-4 text-[#0a0a0a]" />
            <span>LiveFix</span>
          </a>

          <nav className="flex items-center gap-6 text-xs text-[#666666]">
            {analytics && analytics.totalAudits > 0 && (
              <a href="#nexus-analytics" className="hidden transition hover:text-[#0a0a0a] sm:inline">
                Analytics
              </a>
            )}
            {history.length > 0 && (
              <a href="#recent-audits" className="hidden transition hover:text-[#0a0a0a] sm:inline">
                Audits ({history.length})
              </a>
            )}
            <a
              href="https://nexus.fireworks.ai"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-[#0a0a0a] transition hover:opacity-70"
            >
              <FireworksLogo className="h-3.5 w-auto text-[#0a0a0a]" />
              <span className="font-mono-tech text-[11px] uppercase tracking-[0.12em]">
                Fireworks Nexus
              </span>
            </a>
          </nav>
        </div>
      </header>

      {/* Pure Inspect Editorial Hero */}
      <section className="relative border-b border-[#e5e5e5]">
        <div className="mx-auto max-w-5xl px-5 pb-20 pt-20 sm:px-8 sm:pb-24 sm:pt-24">
          {/* Smoothly gliding collaborator cursors */}
          <div className="pointer-events-none hidden lg:block">
            <div className="animate-cursor-left absolute left-14 top-16 flex items-start gap-1">
              <CursorArrow className="mt-0.5 h-3.5 w-3.5" />
              <div className="flex flex-col items-start">
                <span className="font-mono-tech bg-[#0a0a0a] px-2 py-0.5 text-[10px] uppercase tracking-[0.14em] text-white">
                  NEXUS
                </span>
                <span className="font-mono-tech mt-1 text-[10px] text-[#8f8f8f]">
                  model=&quot;auto&quot; · open-weight
                </span>
              </div>
            </div>

            <div className="animate-cursor-right absolute right-14 top-28 flex items-start gap-1">
              <CursorArrow className="mt-0.5 h-3.5 w-3.5" />
              <div className="flex flex-col items-start">
                <span className="font-mono-tech bg-[#0a0a0a] px-2 py-0.5 text-[10px] uppercase tracking-[0.14em] text-[#d4f22e]">
                  CHROMIUM
                </span>
                <span className="font-mono-tech mt-1 text-[10px] text-[#8f8f8f]">
                  real browser · verified diff
                </span>
              </div>
            </div>
          </div>

          <div className="mx-auto max-w-3xl text-center">
            <p className="font-mono-tech mb-7 text-[11px] uppercase tracking-[0.22em] text-[#666666]">
              AUTONOMOUS LIVE SITE REPAIR
            </p>

            <h1 className="text-[44px] font-normal leading-[1.06] tracking-[-0.045em] text-[#0a0a0a] sm:text-[70px] md:text-[82px]">
              <span className="block">
                <span className="inspect-box">Ship</span>
                <span className="inspect-box">sites</span>
              </span>
              <span className="block">
                <span className="inspect-box">that</span>
                <span className="inspect-box">self-</span>
                <span className="inspect-box inspect-box-active animate-reticle font-mono-tech min-w-[3.1ch] text-center">
                  {decodedWord}
                </span>
              </span>
            </h1>

            <p className="mx-auto mt-8 max-w-lg text-[15px] leading-relaxed text-[#666666]">
              Audit any live website in real Chromium, synthesize open-weight fixes via Fireworks
              Nexus, inject them live, and prove the score went up.
            </p>

            {/* Razor-clean command bar with integrated Desktop/Mobile selector + Inspect lime CTA */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                startAudit();
              }}
              className="mx-auto mt-9 flex max-w-2xl flex-col border border-[#cfcfcf] bg-white transition focus-within:border-[#0a0a0a] sm:flex-row sm:items-stretch"
            >
              <div className="flex border-b border-[#e5e5e5] sm:border-b-0 sm:border-r">
                <button
                  type="button"
                  onClick={() => setViewport('desktop')}
                  disabled={loading}
                  title="Desktop viewport (1280×800)"
                  className={`font-mono-tech inline-flex flex-1 items-center justify-center gap-1.5 px-3.5 py-2.5 text-[11px] uppercase tracking-[0.1em] transition sm:flex-none ${
                    viewport === 'desktop'
                      ? 'bg-[#0a0a0a] text-white'
                      : 'text-[#666666] hover:text-[#0a0a0a]'
                  }`}
                >
                  <Monitor className="h-3.5 w-3.5" />
                  Desktop
                </button>
                <button
                  type="button"
                  onClick={() => setViewport('mobile')}
                  disabled={loading}
                  title="Mobile viewport (390×844)"
                  className={`font-mono-tech inline-flex flex-1 items-center justify-center gap-1.5 px-3.5 py-2.5 text-[11px] uppercase tracking-[0.1em] transition sm:flex-none ${
                    viewport === 'mobile'
                      ? 'bg-[#0a0a0a] text-white'
                      : 'text-[#666666] hover:text-[#0a0a0a]'
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  Mobile
                </button>
              </div>

              <input
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://example.com"
                disabled={loading}
                className="flex-1 bg-transparent px-4 py-3 text-sm text-[#0a0a0a] placeholder-[#a1a1aa] focus:outline-none"
              />

              <button
                type="submit"
                disabled={loading || !urlInput.trim()}
                className="inline-flex shrink-0 items-center justify-center gap-2 bg-[#d4f22e] px-6 py-3 text-sm font-medium text-[#0a0a0a] transition hover:bg-[#c6e61a] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Auditing
                  </>
                ) : (
                  <>
                    Audit &amp; Fix
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            {/* Minimal plain text sample links */}
            <div className="font-mono-tech mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-[#8f8f8f]">
              <span>TRY LIVE:</span>
              {SAMPLE_SITES.map((site) => (
                <button
                  key={site.url}
                  type="button"
                  disabled={loading}
                  onClick={() => startAudit(site.url)}
                  className="text-[#0a0a0a] underline decoration-[#cfcfcf] underline-offset-4 transition hover:decoration-[#0a0a0a] disabled:opacity-40"
                >
                  {site.label}
                </button>
              ))}
            </div>

            {error && (
              <div className="mx-auto mt-6 max-w-2xl border border-red-200 bg-red-50/60 px-4 py-3 text-left text-xs text-red-700">
                {error}
              </div>
            )}
          </div>

          {/* Minimal live progress strip */}
          {loading && progress && (
            <div className="mx-auto mt-10 max-w-2xl border border-[#0a0a0a] bg-white p-5">
              <div className="flex items-center justify-between gap-4 text-xs">
                <span className="font-mono-tech text-[#0a0a0a]">{progress.message}</span>
                <span className="font-mono-tech text-[#666666]">{progress.percent}%</span>
              </div>
              <div className="mt-3 h-px w-full bg-[#e5e5e5]">
                <div
                  className="h-[2px] bg-[#0a0a0a] transition-all duration-500"
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
              <div className="mt-4 grid grid-cols-5 gap-2">
                {PIPELINE_STEPS.map((st, idx) => {
                  const activeIdx = PIPELINE_STEPS.findIndex((s) => s.id === progress.step);
                  const active = activeIdx === idx;
                  const done = activeIdx > idx;
                  return (
                    <div
                      key={st.id}
                      className={`font-mono-tech text-[10px] ${
                        active ? 'text-[#0a0a0a] font-medium' : done ? 'text-[#666666]' : 'text-[#bdbdbd]'
                      }`}
                    >
                      <span className={active ? 'bg-[#d4f22e] px-1' : ''}>{st.num}</span>{' '}
                      <span className="hidden sm:inline">{st.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Main Live Inspection Studio (100% real data from verified audits) */}
      {result && (
        <main className="mx-auto max-w-6xl space-y-12 px-5 py-12 sm:px-8">
          {/* Top Audit Bar + Action Exports */}
          <section>
            <div className="flex flex-wrap items-end justify-between gap-4 pb-5">
              <div>
                <div className="font-mono-tech flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-[#8f8f8f]">
                  <ChromiumLogo className="h-3.5 w-3.5 text-[#0a0a0a]" />
                  <span>
                    VERIFIED {result.viewport.toUpperCase()} AUDIT · {(result.durationMs / 1000).toFixed(1)}S
                  </span>
                </div>
                <div className="mt-1.5 flex flex-wrap items-baseline gap-3">
                  <h2 className="text-xl font-medium tracking-tight text-[#0a0a0a]">
                    {result.pageTitle}
                  </h2>
                  <a
                    href={result.finalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono-tech inline-flex items-center gap-1 text-xs text-[#666666] hover:text-[#0a0a0a]"
                  >
                    {result.finalUrl}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    const nextVp: ViewportMode = result.viewport === 'desktop' ? 'mobile' : 'desktop';
                    setViewport(nextVp);
                    startAudit(result.finalUrl, nextVp);
                  }}
                  className="font-mono-tech inline-flex items-center gap-1.5 border border-[#e5e5e5] bg-white px-3 py-1.5 text-[11px] uppercase tracking-[0.1em] text-[#0a0a0a] transition hover:border-[#0a0a0a] disabled:opacity-40"
                >
                  {result.viewport === 'desktop' ? (
                    <Smartphone className="h-3 w-3" />
                  ) : (
                    <Monitor className="h-3 w-3" />
                  )}
                  Re-Audit {result.viewport === 'desktop' ? 'Mobile' : 'Desktop'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const shareUrl = `${window.location.origin}/?audit=${result.id}`;
                    copyWithFeedback('share', shareUrl);
                  }}
                  className="font-mono-tech inline-flex items-center gap-1.5 border border-[#e5e5e5] bg-white px-3 py-1.5 text-[11px] uppercase tracking-[0.1em] text-[#0a0a0a] transition hover:border-[#0a0a0a]"
                >
                  {copiedKey === 'share' ? <Check className="h-3 w-3" /> : <Link2 className="h-3 w-3" />}
                  {copiedKey === 'share' ? 'Link Copied' : 'Share Report'}
                </button>

                <button
                  type="button"
                  onClick={() => copyWithFeedback('pr', result.patchFiles.prMarkdown || '')}
                  className="font-mono-tech inline-flex items-center gap-1.5 border border-[#e5e5e5] bg-white px-3 py-1.5 text-[11px] uppercase tracking-[0.1em] text-[#0a0a0a] transition hover:border-[#0a0a0a]"
                >
                  {copiedKey === 'pr' ? <Check className="h-3 w-3" /> : <GitHubLogo className="h-3.5 w-3.5" />}
                  {copiedKey === 'pr' ? 'PR Markdown Copied' : 'Copy GitHub PR'}
                </button>

                {result.patchedHtmlUrl && (
                  <a
                    href={result.patchedHtmlUrl}
                    download
                    className="font-mono-tech inline-flex items-center gap-1.5 border border-[#e5e5e5] bg-white px-3 py-1.5 text-[11px] uppercase tracking-[0.1em] text-[#0a0a0a] transition hover:border-[#0a0a0a]"
                  >
                    <Download className="h-3 w-3" />
                    Patched HTML
                  </a>
                )}

                <button
                  type="button"
                  onClick={() =>
                    downloadText(`livefix-${result.id}.css`, result.patchFiles.css, 'text/css')
                  }
                  className="font-mono-tech inline-flex items-center gap-1.5 bg-[#d4f22e] px-3.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.1em] text-[#0a0a0a] transition hover:bg-[#c6e61a]"
                >
                  <Download className="h-3 w-3" />
                  Patch (.css)
                </button>
              </div>
            </div>

            {/* Hairline Editorial Metric Row */}
            <div className="grid grid-cols-2 border-y border-[#e5e5e5] lg:grid-cols-4 lg:divide-x lg:divide-[#e5e5e5]">
              <div className="py-5 pr-5">
                <div className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#8f8f8f]">
                  Verified Score
                </div>
                <div className="font-mono-tech mt-2 flex items-baseline gap-2">
                  <span className="text-2xl text-[#8f8f8f]">{result.before.overallScore}</span>
                  <span className="text-xs text-[#bdbdbd]">→</span>
                  <span className="text-3xl font-medium text-[#0a0a0a]">
                    {result.after.overallScore}
                  </span>
                  {result.scoreDelta > 0 && (
                    <span className="bg-[#d4f22e] px-1.5 py-0.5 text-[11px] font-medium text-[#0a0a0a]">
                      +{result.scoreDelta}
                    </span>
                  )}
                </div>
              </div>

              <div className="py-5 lg:px-6">
                <div className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#8f8f8f]">
                  Patched Live
                </div>
                <div className="font-mono-tech mt-2 flex items-baseline gap-2">
                  <span className="text-3xl font-medium text-[#0a0a0a]">
                    {result.verifiedFixedCount}
                  </span>
                  <span className="text-xs text-[#8f8f8f]">of {result.issues.length} issues</span>
                </div>
              </div>

              <div className="border-t border-[#e5e5e5] py-5 pr-5 lg:border-t-0 lg:px-6">
                <div className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#8f8f8f]">
                  Nexus Speed
                </div>
                <div className="font-mono-tech mt-2 flex items-baseline gap-2">
                  <span className="text-3xl font-medium text-[#0a0a0a]">
                    {result.nexusTotals.avgTokensPerSec}
                  </span>
                  <span className="text-xs text-[#8f8f8f]">tok/s avg</span>
                </div>
              </div>

              <div className="border-t border-[#e5e5e5] py-5 lg:border-t-0 lg:pl-6">
                <div className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#8f8f8f]">
                  Open-Weight Savings
                </div>
                <div className="font-mono-tech mt-2 flex items-baseline gap-2">
                  <span className="text-3xl font-medium text-[#0a0a0a]">
                    {result.nexusTotals.savingsPct}%
                  </span>
                  <span className="text-xs text-[#8f8f8f]">
                    ${result.nexusTotals.totalCostUsd.toFixed(5)}
                  </span>
                </div>
              </div>
            </div>

            {/* Category Scores Line */}
            <div className="grid grid-cols-2 gap-6 border-b border-[#e5e5e5] py-4 sm:grid-cols-4">
              {(['accessibility', 'seo', 'links', 'console'] as IssueCategory[]).map((cat) => {
                const b = result.before.categoryScores[cat];
                const a = result.after.categoryScores[cat];
                const delta = a - b;
                return (
                  <div key={cat}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#666666]">{CATEGORY_LABELS[cat]}</span>
                      <span className="font-mono-tech text-[#0a0a0a]">
                        {b} → {a}
                        {delta > 0 && <span className="ml-1 text-[#0a0a0a] bg-[#d4f22e] px-1">+{delta}</span>}
                      </span>
                    </div>
                    <div className="mt-2 h-px w-full bg-[#e5e5e5]">
                      <div className="h-[2px] bg-[#0a0a0a]" style={{ width: `${a}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Real Browser Performance & Web Vitals Telemetry Strip */}
            {result.performance && (
              <div className="font-mono-tech flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-[#e5e5e5] py-3 text-[11px] text-[#666666]">
                <span className="uppercase tracking-[0.14em] text-[#8f8f8f]">Web Vitals</span>
                <span>
                  First Paint <strong className="font-medium text-[#0a0a0a]">{result.performance.firstPaintMs}ms</strong>
                </span>
                <span>
                  DOMContentLoaded{' '}
                  <strong className="font-medium text-[#0a0a0a]">{result.performance.domContentLoadedMs}ms</strong>
                </span>
                <span>
                  Load <strong className="font-medium text-[#0a0a0a]">{result.performance.loadTimeMs}ms</strong>
                </span>
                <span>
                  Resources{' '}
                  <strong className="font-medium text-[#0a0a0a]">{result.performance.resourceCount}</strong>
                </span>
                <span>
                  Payload{' '}
                  <strong className="font-medium text-[#0a0a0a]">{result.performance.transferKb} KB</strong>
                </span>
              </div>
            )}
          </section>

          {/* Interactive Before / After Proof Canvas */}
          <CompareSlider
            beforeUrl={result.before.screenshotUrl}
            afterUrl={result.after.screenshotUrl}
            beforeScore={result.before.overallScore}
            afterScore={result.after.overallScore}
            url={result.finalUrl}
            viewport={result.viewport}
          />

          {/* Issues & Patch Code Split */}
          <section className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e5e5e5] pb-3">
                <span className="font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[#0a0a0a]">
                  Detected Issues ({filteredIssues.length})
                </span>
                <div className="flex flex-wrap gap-3">
                  {(['all', 'accessibility', 'seo', 'links', 'console'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setCategoryFilter(tab)}
                      className={`font-mono-tech text-[11px] uppercase tracking-[0.1em] transition ${
                        categoryFilter === tab
                          ? 'text-[#0a0a0a] underline underline-offset-4'
                          : 'text-[#8f8f8f] hover:text-[#0a0a0a]'
                      }`}
                    >
                      {tab === 'all' ? 'All' : CATEGORY_LABELS[tab]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="divide-y divide-[#e5e5e5]">
                {filteredIssues.map((issue) => (
                  <div key={issue.id} className="py-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="font-mono-tech mr-2 text-[10px] uppercase tracking-[0.1em] text-[#8f8f8f]">
                          {issue.severity}
                        </span>
                        <span className="text-sm font-medium text-[#0a0a0a]">{issue.title}</span>
                      </div>
                      <span
                        className={`font-mono-tech shrink-0 px-2 py-0.5 text-[10px] uppercase tracking-[0.1em] ${
                          issue.status === 'verified_fixed'
                            ? 'bg-[#d4f22e] text-[#0a0a0a]'
                            : 'border border-[#e5e5e5] text-[#666666]'
                        }`}
                      >
                        {issue.status === 'verified_fixed' ? 'Verified Fixed' : 'Server Fix'}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#666666]">{issue.detail}</p>
                    {issue.selector && (
                      <div className="font-mono-tech mt-2 text-[11px] text-[#8f8f8f]">
                        {issue.selector}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col border border-[#e5e5e5] bg-white lg:col-span-5">
              <div className="flex items-center justify-between border-b border-[#e5e5e5] px-4 py-3">
                <div className="flex items-center gap-3">
                  {[
                    { id: 'css' as const, label: 'patch.css' },
                    { id: 'html' as const, label: '<head>' },
                    { id: 'script' as const, label: 'dom.js' },
                    { id: 'pr' as const, label: 'PR.md' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setPatchTab(t.id)}
                      className={`font-mono-tech text-[11px] transition ${
                        patchTab === t.id
                          ? 'text-[#0a0a0a] underline underline-offset-4'
                          : 'text-[#8f8f8f] hover:text-[#0a0a0a]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => copyWithFeedback('code', activePatchCode)}
                  className="font-mono-tech inline-flex items-center gap-1 text-[11px] text-[#0a0a0a] hover:opacity-70"
                >
                  {copiedKey === 'code' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copiedKey === 'code' ? 'Copied' : 'Copy'}
                </button>
              </div>

              <pre className="font-mono-tech max-h-[480px] flex-1 overflow-auto bg-[#0a0a0a] p-4 text-[11px] leading-relaxed text-[#e5e5e5]">
                {activePatchCode}
              </pre>
            </div>
          </section>

          {/* Per-Audit Fireworks Nexus Routing Ledger */}
          <section className="border-t border-[#e5e5e5] pt-8">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FireworksLogo className="h-3.5 w-auto text-[#0a0a0a]" />
                <span className="font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[#0a0a0a]">
                  Fireworks Nexus Routing Ledger
                </span>
              </div>
              <span className="font-mono-tech text-[11px] text-[#8f8f8f]">
                model=&quot;auto&quot; · open-weight-only · {result.nexusTotals.totalTokens} tokens
              </span>
            </div>

            <div className="overflow-x-auto border border-[#e5e5e5]">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="font-mono-tech border-b border-[#e5e5e5] text-[10px] uppercase tracking-[0.12em] text-[#8f8f8f]">
                    <th className="px-4 py-3 font-normal">Parallel Task</th>
                    <th className="px-4 py-3 font-normal">Routed Open Model</th>
                    <th className="px-4 py-3 text-right font-normal">Latency</th>
                    <th className="px-4 py-3 text-right font-normal">Throughput</th>
                    <th className="px-4 py-3 text-right font-normal">Tokens</th>
                    <th className="px-4 py-3 text-right font-normal">Real Spend</th>
                    <th className="px-4 py-3 text-right font-normal">Savings</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5e5e5]">
                  {result.nexusTraces.map((tr) => (
                    <tr key={tr.id}>
                      <td className="px-4 py-3 text-[#0a0a0a]">{tr.task}</td>
                      <td className="font-mono-tech px-4 py-3 text-[11px] text-[#666666]">
                        {tr.routedModel}
                      </td>
                      <td className="font-mono-tech px-4 py-3 text-right text-[#666666]">
                        {(tr.latencyMs / 1000).toFixed(2)}s
                      </td>
                      <td className="font-mono-tech px-4 py-3 text-right text-[#0a0a0a]">
                        {tr.tokensPerSec} tok/s
                      </td>
                      <td className="font-mono-tech px-4 py-3 text-right text-[#666666]">
                        {tr.totalTokens}
                      </td>
                      <td className="font-mono-tech px-4 py-3 text-right text-[#666666]">
                        ${tr.costUsd.toFixed(5)}
                      </td>
                      <td className="font-mono-tech px-4 py-3 text-right text-[#0a0a0a]">
                        -{tr.savingsPct}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </main>
      )}

      {/* Live Cumulative Fireworks Nexus Analytics & Savings Ledger */}
      {analytics && analytics.totalAudits > 0 && (
        <section id="nexus-analytics" className="border-t border-[#e5e5e5] bg-[#fafafa]">
          <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FireworksLogo className="h-3.5 w-auto text-[#0a0a0a]" />
                <span className="font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[#0a0a0a]">
                  Cumulative Fireworks Nexus Analytics &amp; Savings
                </span>
              </div>
              <span className="font-mono-tech text-[11px] text-[#8f8f8f]">
                {analytics.modelsUsed.join(', ')}
              </span>
            </div>

            <div className="grid grid-cols-2 border border-[#e5e5e5] bg-white sm:grid-cols-3 lg:grid-cols-6 lg:divide-x lg:divide-[#e5e5e5]">
              <div className="p-4">
                <div className="font-mono-tech text-[10px] uppercase tracking-[0.12em] text-[#8f8f8f]">
                  Verified Audits
                </div>
                <div className="font-mono-tech mt-1.5 text-2xl font-medium text-[#0a0a0a]">
                  {analytics.totalAudits}
                </div>
              </div>
              <div className="p-4">
                <div className="font-mono-tech text-[10px] uppercase tracking-[0.12em] text-[#8f8f8f]">
                  Issues Fixed
                </div>
                <div className="font-mono-tech mt-1.5 text-2xl font-medium text-[#0a0a0a]">
                  {analytics.totalIssuesFixed}
                </div>
              </div>
              <div className="p-4">
                <div className="font-mono-tech text-[10px] uppercase tracking-[0.12em] text-[#8f8f8f]">
                  Nexus Calls
                </div>
                <div className="font-mono-tech mt-1.5 text-2xl font-medium text-[#0a0a0a]">
                  {analytics.totalNexusCalls}
                </div>
              </div>
              <div className="p-4">
                <div className="font-mono-tech text-[10px] uppercase tracking-[0.12em] text-[#8f8f8f]">
                  Peak Speed
                </div>
                <div className="font-mono-tech mt-1.5 text-2xl font-medium text-[#0a0a0a]">
                  {analytics.peakTokensPerSec}
                  <span className="ml-1 text-[11px] text-[#8f8f8f]">tok/s</span>
                </div>
              </div>
              <div className="p-4">
                <div className="font-mono-tech text-[10px] uppercase tracking-[0.12em] text-[#8f8f8f]">
                  Total Spend
                </div>
                <div className="font-mono-tech mt-1.5 text-2xl font-medium text-[#0a0a0a]">
                  ${analytics.totalCostUsd.toFixed(4)}
                </div>
              </div>
              <div className="p-4">
                <div className="font-mono-tech text-[10px] uppercase tracking-[0.12em] text-[#8f8f8f]">
                  Total Savings
                </div>
                <div className="font-mono-tech mt-1.5 text-2xl font-medium text-[#0a0a0a]">
                  <span className="bg-[#d4f22e] px-1.5">{analytics.savingsPct}%</span>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Recent Verified Audits Strip */}
      {history.length > 0 && (
        <section id="recent-audits" className="border-t border-[#e5e5e5] bg-white">
          <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
            <div className="mb-4 font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[#8f8f8f]">
              Recent Verified Audits
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {history.slice(0, 6).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    selectAudit(item);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`border p-4 text-left transition hover:border-[#0a0a0a] ${
                    result?.id === item.id ? 'border-[#0a0a0a]' : 'border-[#e5e5e5]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium text-[#0a0a0a]">
                      {new URL(item.finalUrl).hostname}
                    </span>
                    <span className="font-mono-tech shrink-0 bg-[#d4f22e] px-1.5 py-0.5 text-[11px] text-[#0a0a0a]">
                      {item.before.overallScore} → {item.after.overallScore}
                    </span>
                  </div>
                  <div className="font-mono-tech mt-2 flex items-center gap-3 text-[11px] text-[#8f8f8f]">
                    <span>{item.viewport}</span>
                    <span>{item.verifiedFixedCount} fixed</span>
                    <span>{item.nexusTotals.avgTokensPerSec} tok/s</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Minimal Footer */}
      <footer className="border-t border-[#e5e5e5] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-xs text-[#8f8f8f] sm:px-8">
          <div className="flex items-center gap-2 font-mono-tech text-[11px]">
            <FireworksLogo className="h-3.5 w-auto text-[#0a0a0a]" />
            <span>LiveFix · Fireworks Ultra-fast Buildathon · Indie Track (Open-Weight Only)</span>
          </div>
          <a
            href="https://app.devin.ai/sessions/d5c7e7185b054243a0368bea024b8c04"
            target="_blank"
            rel="noreferrer"
            className="font-mono-tech text-[11px] text-[#666666] underline-offset-4 hover:text-[#0a0a0a] hover:underline"
          >
            Request changes
          </a>
        </div>
      </footer>
    </div>
  );
}
