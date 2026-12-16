import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Code2,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  Globe,
  History,
  Layers,
  Loader2,
  ShieldAlert,
  Sparkles,
  Zap,
} from 'lucide-react';
import { CompareSlider } from './components/CompareSlider';
import type { AuditIssue, AuditResult, IssueCategory } from './types';

const SAMPLE_SITES = [
  { label: 'example.com', url: 'https://example.com' },
  { label: 'info.cern.ch', url: 'http://info.cern.ch' },
  { label: 'news.ycombinator.com', url: 'https://news.ycombinator.com' },
];

const PIPELINE_STEPS = [
  { id: 'launch', code: '01', label: 'Launch Chromium' },
  { id: 'scan', code: '02', label: 'Scan DOM & Contrast' },
  { id: 'nexus', code: '03', label: 'Nexus Auto Patch' },
  { id: 'inject', code: '04', label: 'Inject Live' },
  { id: 'verify', code: '05', label: 'Re-Audit & Prove' },
];

const SCRAMBLE_CHARS = '+>i!X#/*01';

function useScrambleWord(target: string) {
  const [display, setDisplay] = useState(target);
  useEffect(() => {
    let frame = 0;
    const totalFrames = 18;
    const timer = setInterval(() => {
      frame += 1;
      if (frame >= totalFrames) {
        setDisplay(target);
        clearInterval(timer);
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
    }, 55);
    return () => clearInterval(timer);
  }, [target]);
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
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState<{ step: string; message: string; percent: number } | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AuditResult | null>(null);
  const [history, setHistory] = useState<AuditResult[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<'all' | IssueCategory>('all');
  const [patchTab, setPatchTab] = useState<'css' | 'html' | 'script'>('css');
  const [copied, setCopied] = useState(false);

  const decodedWord = useScrambleWord('fix');

  useEffect(() => {
    fetch('/api/history')
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d: { items?: AuditResult[] }) => {
        if (Array.isArray(d.items) && d.items.length > 0) {
          setHistory(d.items);
        }
      })
      .catch(() => {});
  }, []);

  const startAudit = (targetUrl?: string) => {
    const raw = (targetUrl ?? urlInput).trim();
    if (!raw || loading) return;
    if (targetUrl) setUrlInput(targetUrl);

    setError(null);
    setLoading(true);
    setProgress({ step: 'launch', message: `Connecting to ${raw}...`, percent: 8 });

    const es = new EventSource(`/api/audit/stream?url=${encodeURIComponent(raw)}`);

    es.addEventListener('progress', (ev) => {
      try {
        const data = JSON.parse((ev as MessageEvent).data) as {
          step: string;
          message: string;
          percent: number;
        };
        setProgress(data);
      } catch {
        // ignore
      }
    });

    es.addEventListener('result', (ev) => {
      try {
        const audit = JSON.parse((ev as MessageEvent).data) as AuditResult;
        setResult(audit);
        setHistory((prev) => [audit, ...prev.filter((p) => p.id !== audit.id)].slice(0, 15));
        setCategoryFilter('all');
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
        : result.patchFiles.scriptSnippet
    : '';

  const copyActivePatch = async () => {
    if (!activePatchCode) return;
    await navigator.clipboard.writeText(activePatchCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="min-h-screen bg-white text-[#0a0a0a]">
      {/* Minimal Inspect-style top bar */}
      <header className="sticky top-0 z-30 border-b border-[#e4e4e7] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setResult(null)}
            className="flex items-center gap-2.5 text-left"
          >
            <span className="flex h-6 w-6 items-center justify-center border border-[#0a0a0a] bg-[#d4f22e] font-mono-tech text-xs font-semibold text-[#0a0a0a]">
              LF
            </span>
            <span className="text-sm font-semibold tracking-tight text-[#0a0a0a]">LiveFix</span>
            <span className="hidden border-l border-[#e4e4e7] pl-2.5 font-mono-tech text-[11px] uppercase tracking-wider text-[#71717a] sm:inline">
              Autonomous Website Doctor
            </span>
          </button>

          <div className="flex items-center gap-3">
            <span className="font-mono-tech hidden items-center gap-1.5 border border-[#e4e4e7] bg-[#fafafa] px-2.5 py-1 text-[11px] uppercase tracking-wider text-[#0a0a0a] md:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-[#16a34a]" />
              Fireworks Nexus · Open Weights Only
            </span>
            {history.length > 0 && (
              <a
                href="#recent-audits"
                className="font-mono-tech inline-flex items-center gap-1.5 border border-[#e4e4e7] px-2.5 py-1 text-[11px] uppercase tracking-wider text-[#52525b] transition hover:border-[#0a0a0a] hover:text-[#0a0a0a]"
              >
                <History className="h-3 w-3" />
                {history.length} Audit{history.length === 1 ? '' : 's'}
              </a>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section — Inspect-inspired gallery white + architectural crop brackets */}
      <section className="relative overflow-hidden border-b border-[#e4e4e7]">
        <div className="mx-auto max-w-5xl px-4 pb-14 pt-14 sm:px-6 sm:pb-20 sm:pt-20">
          {/* Floating collaborative cursor badges (desktop, Inspect signature) */}
          <div className="pointer-events-none hidden lg:block">
            <div className="absolute left-12 top-12 flex flex-col items-start gap-1">
              <span className="font-mono-tech bg-[#0a0a0a] px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.14em] text-white">
                NEXUS AUTO
              </span>
              <span className="font-mono-tech border border-[#e4e4e7] bg-white px-2 py-0.5 text-[10px] text-[#52525b]">
                deepseek-v4p1-flash · ultrafast
              </span>
            </div>

            <div className="absolute right-12 top-24 flex flex-col items-end gap-1">
              <span className="font-mono-tech bg-[#0a0a0a] px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#d4f22e]">
                VERIFIED LIVE
              </span>
              <span className="font-mono-tech border border-[#e4e4e7] bg-white px-2 py-0.5 text-[10px] text-[#52525b]">
                real browser · real re-audit
              </span>
            </div>
          </div>

          <div className="mx-auto max-w-3xl text-center">
            <p className="font-mono-tech mb-5 text-[11px] font-medium uppercase tracking-[0.22em] text-[#52525b]">
              INTRODUCING LIVEFIX
            </p>

            <h1 className="text-[42px] font-medium leading-[1.08] tracking-[-0.04em] text-[#0a0a0a] sm:text-[68px] md:text-[78px]">
              <span className="block">
                <span className="crop-word">A</span>
                <span className="crop-word">smarter</span>
              </span>
              <span className="block">
                <span className="crop-word">way</span>
                <span className="crop-word">to</span>
                <span className="crop-word crop-word-accent font-mono-tech font-medium">
                  {decodedWord}
                </span>
              </span>
            </h1>

            <p className="mx-auto mt-6 max-w-xl text-sm leading-relaxed text-[#52525b] sm:text-base">
              Paste any live website URL. LiveFix audits it in a real browser, routes parallel
              open-weight fixes through <strong className="font-semibold text-[#0a0a0a]">Fireworks Nexus</strong>,
              injects the patches live, and proves the score jumped.
            </p>

            {/* Inspect-style razor-sharp fused URL input + electric lime CTA */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                startAudit();
              }}
              className="mx-auto mt-8 flex max-w-xl flex-col gap-2 border border-[#d4d4d8] bg-white p-1.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition focus-within:border-[#0a0a0a] sm:flex-row sm:items-center sm:gap-1.5"
            >
              <div className="flex flex-1 items-center gap-2.5 px-3 py-2">
                <Globe className="h-4 w-4 shrink-0 text-[#71717a]" />
                <input
                  type="text"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="Paste any live URL (e.g. https://example.com)"
                  disabled={loading}
                  className="w-full bg-transparent text-sm text-[#0a0a0a] placeholder-[#a1a1aa] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={loading || !urlInput.trim()}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-2 bg-[#d4f22e] px-5 text-sm font-semibold text-[#0a0a0a] transition hover:bg-[#c5e619] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Scanning...
                  </>
                ) : (
                  <>
                    Audit &amp; Fix
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            {/* One-click real live test URLs */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <span className="font-mono-tech text-[11px] uppercase tracking-wider text-[#71717a]">
                Try live:
              </span>
              {SAMPLE_SITES.map((site) => (
                <button
                  key={site.url}
                  type="button"
                  disabled={loading}
                  onClick={() => startAudit(site.url)}
                  className="font-mono-tech border border-[#e4e4e7] bg-[#fafafa] px-2.5 py-1 text-[11px] text-[#0a0a0a] transition hover:border-[#0a0a0a] hover:bg-white disabled:opacity-50"
                >
                  {site.label}
                </button>
              ))}
            </div>

            {error && (
              <div className="mx-auto mt-5 max-w-xl border border-red-200 bg-red-50 px-4 py-3 text-left text-xs text-red-700">
                <strong className="font-mono-tech uppercase tracking-wider">Error: </strong>
                {error}
              </div>
            )}
          </div>

          {/* Live Pipeline Progress Card */}
          {loading && progress && (
            <div className="mx-auto mt-10 max-w-3xl border border-[#0a0a0a] bg-white p-5">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2.5">
                  <Loader2 className="h-4 w-4 animate-spin text-[#0a0a0a]" />
                  <span className="font-mono-tech text-xs font-medium text-[#0a0a0a]">
                    {progress.message}
                  </span>
                </div>
                <span className="font-mono-tech text-xs font-semibold text-[#0a0a0a]">
                  {progress.percent}%
                </span>
              </div>

              <div className="mt-3 h-1.5 w-full bg-[#f4f4f5]">
                <div
                  className="h-full bg-[#0a0a0a] transition-all duration-500"
                  style={{ width: `${progress.percent}%` }}
                />
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
                {PIPELINE_STEPS.map((st, idx) => {
                  const activeIdx = PIPELINE_STEPS.findIndex((s) => s.id === progress.step);
                  const done = activeIdx > idx;
                  const active = activeIdx === idx;
                  return (
                    <div
                      key={st.id}
                      className={`border px-2.5 py-2 transition ${
                        active
                          ? 'border-[#0a0a0a] bg-[#d4f22e]'
                          : done
                            ? 'border-[#e4e4e7] bg-[#fafafa] text-[#0a0a0a]'
                            : 'border-[#f4f4f5] bg-white text-[#a1a1aa]'
                      }`}
                    >
                      <div className="font-mono-tech text-[10px] font-semibold">{st.code}</div>
                      <div className="mt-0.5 text-[11px] font-medium leading-tight">{st.label}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Verified Results Studio */}
      {result && (
        <main className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6">
          {/* Executive Summary + Score Jump Band */}
          <section className="border border-[#e4e4e7] bg-white">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e4e4e7] bg-[#fafafa] px-5 py-3.5">
              <div>
                <div className="font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[#71717a]">
                  VERIFIED AUDIT REPORT · {(result.durationMs / 1000).toFixed(1)}S
                </div>
                <div className="mt-0.5 flex items-center gap-2">
                  <h2 className="text-base font-semibold text-[#0a0a0a]">{result.pageTitle}</h2>
                  <a
                    href={result.finalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono-tech inline-flex items-center gap-1 text-xs text-[#52525b] hover:text-[#0a0a0a]"
                  >
                    {new URL(result.finalUrl).hostname}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => downloadText(`livefix-${result.id}.css`, result.patchFiles.css, 'text/css')}
                  className="font-mono-tech inline-flex items-center gap-1.5 border border-[#0a0a0a] bg-[#d4f22e] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#0a0a0a] transition hover:bg-[#c5e619]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download Patch (.css)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadText(
                      `livefix-report-${result.id}.json`,
                      JSON.stringify(result, null, 2),
                      'application/json'
                    )
                  }
                  className="font-mono-tech inline-flex items-center gap-1.5 border border-[#e4e4e7] bg-white px-3 py-1.5 text-[11px] font-medium uppercase tracking-wider text-[#0a0a0a] transition hover:border-[#0a0a0a]"
                >
                  <Download className="h-3.5 w-3.5" />
                  JSON Report
                </button>
              </div>
            </div>

            {/* 4 Key Metric Tiles */}
            <div className="grid grid-cols-2 divide-x divide-y divide-[#e4e4e7] lg:grid-cols-4 lg:divide-y-0">
              <div className="p-5">
                <div className="font-mono-tech text-[11px] uppercase tracking-wider text-[#71717a]">
                  Verified Score Jump
                </div>
                <div className="font-mono-tech mt-2 flex items-baseline gap-2">
                  <span className="text-2xl font-medium text-[#71717a]">
                    {result.before.overallScore}
                  </span>
                  <span className="text-sm text-[#a1a1aa]">→</span>
                  <span className="text-3xl font-semibold text-[#0a0a0a]">
                    {result.after.overallScore}
                  </span>
                  {result.scoreDelta > 0 && (
                    <span className="bg-[#d4f22e] px-1.5 py-0.5 text-xs font-semibold text-[#0a0a0a]">
                      +{result.scoreDelta} pts
                    </span>
                  )}
                </div>
              </div>

              <div className="p-5">
                <div className="font-mono-tech text-[11px] uppercase tracking-wider text-[#71717a]">
                  Issues Patched Live
                </div>
                <div className="font-mono-tech mt-2 flex items-baseline gap-2">
                  <span className="text-3xl font-semibold text-[#0a0a0a]">
                    {result.verifiedFixedCount}
                  </span>
                  <span className="text-sm text-[#71717a]">/ {result.issues.length} detected</span>
                </div>
              </div>

              <div className="p-5">
                <div className="font-mono-tech text-[11px] uppercase tracking-wider text-[#71717a]">
                  Nexus Auto Throughput
                </div>
                <div className="font-mono-tech mt-2 flex items-baseline gap-2">
                  <span className="text-3xl font-semibold text-[#0a0a0a]">
                    {result.nexusTotals.avgTokensPerSec}
                  </span>
                  <span className="text-xs text-[#71717a]">tok/s avg · {result.nexusTotals.calls} calls</span>
                </div>
              </div>

              <div className="p-5">
                <div className="font-mono-tech text-[11px] uppercase tracking-wider text-[#71717a]">
                  Open-Weight Savings
                </div>
                <div className="font-mono-tech mt-2 flex items-baseline gap-2">
                  <span className="text-3xl font-semibold text-[#0a0a0a]">
                    {result.nexusTotals.savingsPct}%
                  </span>
                  <span className="text-xs text-[#71717a]">
                    ${result.nexusTotals.totalCostUsd.toFixed(5)} spent
                  </span>
                </div>
              </div>
            </div>

            {/* Category Breakdown Strip */}
            <div className="grid grid-cols-2 gap-4 border-t border-[#e4e4e7] bg-[#fafafa] px-5 py-4 sm:grid-cols-4">
              {(['accessibility', 'seo', 'links', 'console'] as IssueCategory[]).map((cat) => {
                const beforeVal = result.before.categoryScores[cat];
                const afterVal = result.after.categoryScores[cat];
                const delta = afterVal - beforeVal;
                return (
                  <div key={cat}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#52525b]">{CATEGORY_LABELS[cat]}</span>
                      <span className="font-mono-tech font-semibold text-[#0a0a0a]">
                        {beforeVal} → {afterVal}
                        {delta > 0 && <span className="ml-1 text-[#16a34a]">+{delta}</span>}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full bg-[#e4e4e7]">
                      <div
                        className="h-full bg-[#0a0a0a] transition-all duration-700"
                        style={{ width: `${afterVal}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Executive Summary */}
            <div className="border-t border-[#e4e4e7] px-5 py-4">
              <p className="text-sm text-[#0a0a0a]">{result.patch.summary}</p>
              {result.patch.highlights.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {result.patch.highlights.map((h, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1.5 border border-[#e4e4e7] bg-[#fafafa] px-2.5 py-1 text-xs text-[#52525b]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#16a34a]" />
                      {h}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Interactive Before vs After Screenshot Comparison */}
          <CompareSlider
            beforeUrl={result.before.screenshotUrl}
            afterUrl={result.after.screenshotUrl}
            beforeScore={result.before.overallScore}
            afterScore={result.after.overallScore}
            url={result.finalUrl}
          />

          {/* Two-Column Studio: Issues Inspector + Downloadable Patch Code */}
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Issues Inspector */}
            <div className="border border-[#e4e4e7] bg-white lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4e4e7] bg-[#fafafa] px-4 py-3">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-[#0a0a0a]" />
                  <span className="font-mono-tech text-xs font-semibold uppercase tracking-wider text-[#0a0a0a]">
                    Detected Issues ({filteredIssues.length})
                  </span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {(['all', 'accessibility', 'seo', 'links', 'console'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setCategoryFilter(tab)}
                      className={`font-mono-tech px-2 py-0.5 text-[10px] uppercase tracking-wider transition ${
                        categoryFilter === tab
                          ? 'bg-[#0a0a0a] text-white'
                          : 'border border-[#e4e4e7] bg-white text-[#52525b] hover:text-[#0a0a0a]'
                      }`}
                    >
                      {tab === 'all' ? 'All' : CATEGORY_LABELS[tab]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="divide-y divide-[#e4e4e7]">
                {filteredIssues.length === 0 ? (
                  <div className="p-8 text-center text-sm text-[#71717a]">
                    No issues found in this category.
                  </div>
                ) : (
                  filteredIssues.map((issue) => (
                    <div key={issue.id} className="p-4 transition hover:bg-[#fafafa]">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-mono-tech px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                              issue.severity === 'critical'
                                ? 'bg-red-100 text-red-700'
                                : issue.severity === 'warning'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-zinc-100 text-zinc-700'
                            }`}
                          >
                            {issue.severity}
                          </span>
                          <span className="text-sm font-semibold text-[#0a0a0a]">{issue.title}</span>
                        </div>

                        <span
                          className={`font-mono-tech px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                            issue.status === 'verified_fixed'
                              ? 'border border-[#0a0a0a] bg-[#d4f22e] text-[#0a0a0a]'
                              : 'border border-[#e4e4e7] bg-[#f4f4f5] text-[#52525b]'
                          }`}
                        >
                          {issue.status === 'verified_fixed' ? '✓ Verified Fixed' : 'Server Fix'}
                        </span>
                      </div>

                      <p className="mt-1.5 text-xs leading-relaxed text-[#52525b]">{issue.detail}</p>

                      {issue.selector && (
                        <div className="font-mono-tech mt-2 inline-block border border-[#e4e4e7] bg-[#fafafa] px-2 py-0.5 text-[11px] text-[#52525b]">
                          {issue.selector}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Downloadable Patch Code */}
            <div className="flex flex-col border border-[#e4e4e7] bg-white lg:col-span-5">
              <div className="flex items-center justify-between border-b border-[#e4e4e7] bg-[#fafafa] px-4 py-3">
                <div className="flex items-center gap-2">
                  <Code2 className="h-4 w-4 text-[#0a0a0a]" />
                  <span className="font-mono-tech text-xs font-semibold uppercase tracking-wider text-[#0a0a0a]">
                    Ready-to-Drop Patch
                  </span>
                </div>
                <button
                  type="button"
                  onClick={copyActivePatch}
                  className="font-mono-tech inline-flex items-center gap-1 border border-[#e4e4e7] bg-white px-2.5 py-1 text-[11px] text-[#0a0a0a] transition hover:border-[#0a0a0a]"
                >
                  {copied ? <Check className="h-3 w-3 text-[#16a34a]" /> : <Copy className="h-3 w-3" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>

              <div className="flex border-b border-[#e4e4e7] bg-white px-2 pt-2">
                {[
                  { id: 'css' as const, label: 'patch.css' },
                  { id: 'html' as const, label: '<head> meta' },
                  { id: 'script' as const, label: 'dom-fix.js' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setPatchTab(t.id)}
                    className={`font-mono-tech border-b-2 px-3 pb-2 text-xs transition ${
                      patchTab === t.id
                        ? 'border-[#0a0a0a] font-semibold text-[#0a0a0a]'
                        : 'border-transparent text-[#71717a] hover:text-[#0a0a0a]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <pre className="font-mono-tech flex-1 overflow-auto bg-[#0a0a0a] p-4 text-[11px] leading-relaxed text-[#e4e4e7] max-h-[460px]">
                {activePatchCode}
              </pre>
            </div>
          </section>

          {/* Fireworks Nexus Routing Ledger */}
          <section className="border border-[#e4e4e7] bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4e4e7] bg-[#fafafa] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-[#0a0a0a]" />
                <span className="font-mono-tech text-xs font-semibold uppercase tracking-wider text-[#0a0a0a]">
                  Fireworks Nexus Routing Ledger
                </span>
              </div>
              <span className="font-mono-tech text-[11px] text-[#52525b]">
                model=&quot;auto&quot; · Open-Weight Only · {result.nexusTotals.totalTokens} total tokens
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="font-mono-tech border-b border-[#e4e4e7] bg-white text-[10px] uppercase tracking-wider text-[#71717a]">
                    <th className="px-5 py-3 font-medium">Parallel Task</th>
                    <th className="px-4 py-3 font-medium">Model Chosen by Nexus Auto</th>
                    <th className="px-4 py-3 text-right font-medium">Latency</th>
                    <th className="px-4 py-3 text-right font-medium">Speed</th>
                    <th className="px-4 py-3 text-right font-medium">Tokens</th>
                    <th className="px-4 py-3 text-right font-medium">Nexus Cost</th>
                    <th className="px-5 py-3 text-right font-medium">Savings</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e4e4e7]">
                  {result.nexusTraces.map((tr) => (
                    <tr key={tr.id} className="hover:bg-[#fafafa]">
                      <td className="px-5 py-3 font-medium text-[#0a0a0a]">{tr.task}</td>
                      <td className="font-mono-tech px-4 py-3 text-[11px] text-[#0a0a0a]">
                        <span className="border border-[#e4e4e7] bg-[#fafafa] px-2 py-0.5">
                          {tr.routedModel}
                        </span>
                      </td>
                      <td className="font-mono-tech px-4 py-3 text-right text-[#52525b]">
                        {(tr.latencyMs / 1000).toFixed(2)}s
                      </td>
                      <td className="font-mono-tech px-4 py-3 text-right font-semibold text-[#0a0a0a]">
                        {tr.tokensPerSec} tok/s
                      </td>
                      <td className="font-mono-tech px-4 py-3 text-right text-[#52525b]">
                        {tr.totalTokens}
                      </td>
                      <td className="font-mono-tech px-4 py-3 text-right text-[#52525b]">
                        ${tr.costUsd.toFixed(5)}
                      </td>
                      <td className="font-mono-tech px-5 py-3 text-right font-semibold text-[#16a34a]">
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

      {/* How It Works — Clean 3-column architectural grid when no audit is open yet */}
      {!result && !loading && (
        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="mb-6 flex items-center justify-between">
            <span className="font-mono-tech text-[11px] uppercase tracking-[0.18em] text-[#71717a]">
              HOW LIVEFIX WORKS
            </span>
            <span className="font-mono-tech text-[11px] text-[#71717a]">
              ZERO FAKE DATA · 100% REAL BROWSER
            </span>
          </div>

          <div className="grid grid-cols-1 divide-y divide-[#e4e4e7] border border-[#e4e4e7] md:grid-cols-3 md:divide-x md:divide-y-0">
            <div className="p-6">
              <div className="flex items-center justify-between">
                <span className="font-mono-tech text-xs font-semibold text-[#71717a]">01</span>
                <Layers className="h-4 w-4 text-[#0a0a0a]" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-[#0a0a0a]">Real Browser Scan</h3>
              <p className="mt-2 text-xs leading-relaxed text-[#52525b]">
                Opens your live URL in headless Chromium, captures a Before screenshot, and measures
                real WCAG contrast ratios, missing alt text, broken links, console errors, and SEO meta.
              </p>
            </div>

            <div className="p-6">
              <div className="flex items-center justify-between">
                <span className="font-mono-tech text-xs font-semibold text-[#71717a]">02</span>
                <Zap className="h-4 w-4 text-[#0a0a0a]" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-[#0a0a0a]">
                Parallel Fireworks Nexus Patching
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#52525b]">
                Routes accessibility, contrast, and SEO patch generation in parallel through{' '}
                <strong className="text-[#0a0a0a]">Nexus Auto</strong> on ultra-fast open-weight models—logging
                every model, speed, and real cost.
              </p>
            </div>

            <div className="p-6">
              <div className="flex items-center justify-between">
                <span className="font-mono-tech text-xs font-semibold text-[#71717a]">03</span>
                <Sparkles className="h-4 w-4 text-[#0a0a0a]" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-[#0a0a0a]">Live Injection &amp; Proof</h3>
              <p className="mt-2 text-xs leading-relaxed text-[#52525b]">
                Injects the real CSS, DOM, and metadata fixes directly into the live page, captures
                the After screenshot, and re-runs the audit to prove the score went up.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Recent Audits History */}
      {history.length > 0 && (
        <section id="recent-audits" className="border-t border-[#e4e4e7] bg-[#fafafa]">
          <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
            <div className="mb-4 flex items-center justify-between">
              <span className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.16em] text-[#52525b]">
                RECENT VERIFIED AUDITS
              </span>
              <span className="font-mono-tech text-[11px] text-[#71717a]">
                Click any scan to inspect
              </span>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {history.slice(0, 6).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setResult(item);
                    setCategoryFilter('all');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`border bg-white p-4 text-left transition hover:border-[#0a0a0a] ${
                    result?.id === item.id ? 'border-[#0a0a0a]' : 'border-[#e4e4e7]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-[#0a0a0a]">
                      {new URL(item.finalUrl).hostname}
                    </span>
                    <span className="font-mono-tech shrink-0 bg-[#d4f22e] px-1.5 py-0.5 text-[11px] font-semibold text-[#0a0a0a]">
                      {item.before.overallScore} → {item.after.overallScore}
                    </span>
                  </div>
                  <div className="font-mono-tech mt-2 flex items-center gap-3 text-[11px] text-[#71717a]">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {(item.durationMs / 1000).toFixed(1)}s
                    </span>
                    <span>{item.verifiedFixedCount} fixed</span>
                    <span>{item.nexusTotals.avgTokensPerSec} tok/s</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Quiet Footer */}
      <footer className="border-t border-[#e4e4e7] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-xs text-[#71717a] sm:px-6">
          <div className="font-mono-tech text-[11px]">
            LiveFix · Fireworks Ultra-fast Buildathon (Indie Track · Open-Weight Only)
          </div>
          <a
            href="https://app.devin.ai/sessions/d5c7e7185b054243a0368bea024b8c04"
            target="_blank"
            rel="noreferrer"
            className="font-mono-tech text-[11px] text-[#52525b] underline-offset-4 hover:text-[#0a0a0a] hover:underline"
          >
            Request changes
          </a>
        </div>
      </footer>
    </div>
  );
}
