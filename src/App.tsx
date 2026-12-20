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
  Moon,
  Smartphone,
  Sun,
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

const LIVE_PRESETS = [
  { label: 'wikipedia.org', url: 'https://www.wikipedia.org' },
  { label: 'news.ycombinator.com', url: 'https://news.ycombinator.com' },
  { label: 'fireworks.ai', url: 'https://fireworks.ai' },
];

const PIPELINE_STEPS = [
  { id: 'launch', num: '01', label: 'Chromium' },
  { id: 'scan', num: '02', label: 'DOM Audit' },
  { id: 'nexus', num: '03', label: 'Nexus Auto' },
  { id: 'inject', num: '04', label: 'Live Patch' },
  { id: 'verify', num: '05', label: 'Re-Audit' },
];

const SCRAMBLE_CHARS = '+>i!X#/*01';
const HERO_CYCLE_WORDS = ['heal', 'audit', 'patch', 'prove'];

type StudioTab = 'visual' | 'issues' | 'code' | 'nexus';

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
  const [studioTab, setStudioTab] = useState<StudioTab>('visual');
  const [categoryFilter, setCategoryFilter] = useState<'all' | IssueCategory>('all');
  const [patchTab, setPatchTab] = useState<'css' | 'html' | 'script' | 'pr'>('css');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [activeDocIdx, setActiveDocIdx] = useState<number>(0);
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem('livefix-theme') === 'dark';
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    window.localStorage.setItem('livefix-theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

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
          // Prefer a real modern site over legacy example.com/info.cern.ch if available
          const preferred =
            items.find((i) => !i.finalUrl.includes('example.com') && !i.finalUrl.includes('info.cern.ch')) ||
            items[0];
          setResult((prev) => prev || preferred);
        }
      }
    } catch {
      // ignore initial network errors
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
    setStudioTab('visual');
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
      message: `Opening ${raw} in Chromium (${activeVp === 'mobile' ? '390×844' : '1280×800'})...`,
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
      es.close();
      if (msgEvent.data) {
        try {
          const parsed = JSON.parse(msgEvent.data) as { error?: string };
          setError(parsed.error || 'Audit failed.');
        } catch {
          setError('Audit failed. Please check the URL and try again.');
        }
        setLoading(false);
        setProgress(null);
        return;
      }

      // Seamless fallback to POST /api/audit if SSE stream is interrupted by a proxy
      setProgress({
        step: 'fallback',
        message: 'Completing live Chromium scan & Fireworks Nexus patches...',
        percent: 55,
      });
      fetch('/api/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: raw, viewport: activeVp }),
      })
        .then(async (r) => {
          const text = await r.text();
          let body: { error?: string } & Partial<AuditResult> = {};
          try {
            body = JSON.parse(text);
          } catch {
            throw new Error(
              'The target site was too heavy for the browser worker or the server was restarting. Please retry in a few seconds.'
            );
          }
          if (!r.ok) throw new Error(body.error || 'Audit failed.');
          selectAudit(body as AuditResult);
          refreshAnalyticsAndHistory(false);
        })
        .catch((err: unknown) => {
          setError(err instanceof Error ? err.message : 'Connection interrupted while scanning. Please try again.');
        })
        .finally(() => {
          setLoading(false);
          setProgress(null);
        });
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
      {/* Minimalist Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#ececef] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
          <a href="/" className="flex items-center gap-2.5 text-[15px] font-semibold tracking-tight text-[#0a0a0a]">
            <LiveFixMark className="h-4 w-4 text-[#0a0a0a]" />
            <span>LiveFix</span>
          </a>

          <nav aria-label="Primary" className="flex items-center gap-7">
            <a
              href="#studio"
              className="text-xs font-medium text-[#666666] transition hover:text-[#0a0a0a]"
            >
              Studio
            </a>
            <a
              href="#how-it-works"
              className="text-xs font-medium text-[#666666] transition hover:text-[#0a0a0a]"
            >
              How it Works
            </a>
            <a
              href="#docs"
              className="text-xs font-medium text-[#666666] transition hover:text-[#0a0a0a]"
            >
              Docs
            </a>
            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#e5e5e7] bg-[#fafafa] text-[#0a0a0a] transition hover:border-[#0a0a0a]"
            >
              {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
          </nav>
        </div>
      </header>

      {/* Gallery Hero */}
      <section className="relative overflow-hidden">
        <div className="mx-auto max-w-5xl px-5 pb-16 pt-20 sm:px-8 sm:pb-20 sm:pt-24">
          {/* Smoothly gliding collaborator cursors */}
          <div className="pointer-events-none hidden lg:block">
            <div className="animate-cursor-left absolute left-14 top-16 flex items-start gap-1">
              <CursorArrow className="mt-0.5 h-3.5 w-3.5" />
              <div className="flex flex-col items-start">
                <span className="font-mono-tech rounded-sm bg-[#0a0a0a] px-2 py-0.5 text-[10px] uppercase tracking-[0.14em] text-white">
                  NEXUS
                </span>
                <span className="font-mono-tech mt-1 text-[10px] text-[#8f8f8f]">
                  open-weight · auto
                </span>
              </div>
            </div>

            <div className="animate-cursor-right absolute right-14 top-28 flex items-start gap-1">
              <CursorArrow className="mt-0.5 h-3.5 w-3.5" />
              <div className="flex flex-col items-start">
                <span className="font-mono-tech rounded-sm bg-[#0a0a0a] px-2 py-0.5 text-[10px] uppercase tracking-[0.14em] text-[#d4f22e]">
                  CHROMIUM
                </span>
                <span className="font-mono-tech mt-1 text-[10px] text-[#8f8f8f]">
                  live verified diff
                </span>
              </div>
            </div>
          </div>

          <div className="mx-auto max-w-3xl text-center">
            <p className="font-mono-tech mb-6 text-[11px] uppercase tracking-[0.22em] text-[#71717a]">
              AUTONOMOUS LIVE SITE REPAIR
            </p>

            <h1 className="text-[44px] font-medium leading-[1.06] tracking-[-0.04em] text-[#0a0a0a] sm:text-[68px] md:text-[78px]">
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

            <p className="mx-auto mt-7 max-w-lg text-[15px] leading-relaxed text-[#666666]">
              Paste any live website URL. LiveFix audits it in real Chromium, patches it in parallel
              via Fireworks Nexus, and proves the score jumped.
            </p>

            {/* Built with Fireworks Nexus strip beneath subtitle */}
            <div className="mt-5 flex items-center justify-center">
              <a
                href="https://nexus.fireworks.ai"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-[#e5e5e7] bg-[#fafafa] px-3.5 py-1.5 text-xs text-[#52525b] transition hover:border-[#0a0a0a] hover:text-[#0a0a0a]"
              >
                <span>Built with</span>
                <FireworksLogo className="h-3 w-auto text-[#0a0a0a]" />
                <span className="font-medium text-[#0a0a0a]">Fireworks Nexus</span>
              </a>
            </div>

            {/* Elevated unified pill/rounded command bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                startAudit();
              }}
              className="mx-auto mt-7 flex max-w-2xl flex-col gap-1.5 rounded-2xl border border-[#d4d4d8] bg-white p-1.5 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.12)] transition focus-within:border-[#0a0a0a] sm:flex-row sm:items-center"
            >
              <div className="flex rounded-xl bg-[#f4f4f5] p-1">
                <button
                  type="button"
                  onClick={() => setViewport('desktop')}
                  disabled={loading}
                  className={`font-mono-tech inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-[11px] uppercase tracking-[0.08em] transition sm:flex-none ${
                    viewport === 'desktop'
                      ? 'bg-[#0a0a0a] text-white shadow-sm'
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
                  className={`font-mono-tech inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-[11px] uppercase tracking-[0.08em] transition sm:flex-none ${
                    viewport === 'mobile'
                      ? 'bg-[#0a0a0a] text-white shadow-sm'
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
                placeholder="https://wikipedia.org"
                disabled={loading}
                className="flex-1 bg-transparent px-3.5 py-2.5 text-sm text-[#0a0a0a] placeholder-[#a1a1aa] focus:outline-none"
              />

              <button
                type="submit"
                disabled={loading || !urlInput.trim()}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#d4f22e] px-5 py-2.5 text-sm font-semibold text-[#0a0a0a] transition hover:bg-[#c6e61a] disabled:cursor-not-allowed disabled:opacity-45"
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

            {/* Real modern site presets */}
            <div className="font-mono-tech mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-[#8f8f8f]">
              <span>TRY LIVE:</span>
              {LIVE_PRESETS.map((site) => (
                <button
                  key={site.url}
                  type="button"
                  disabled={loading}
                  onClick={() => startAudit(site.url)}
                  className="text-[#0a0a0a] underline decoration-[#d4d4d8] underline-offset-4 transition hover:decoration-[#0a0a0a] disabled:opacity-40"
                >
                  {site.label}
                </button>
              ))}
            </div>

            {error && (
              <div className="mx-auto mt-6 max-w-2xl rounded-xl border border-red-200 bg-red-50/70 px-4 py-3 text-left text-xs text-red-700">
                {error}
              </div>
            )}
          </div>

          {/* Live Pipeline Progress */}
          {loading && progress && (
            <div className="mx-auto mt-10 max-w-2xl rounded-2xl border border-[#0a0a0a] bg-white p-5 shadow-lg">
              <div className="flex items-center justify-between gap-4 text-xs">
                <span className="font-mono-tech text-[#0a0a0a]">{progress.message}</span>
                <span className="font-mono-tech font-medium text-[#0a0a0a]">{progress.percent}%</span>
              </div>
              <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-[#f4f4f5]">
                <div
                  className="h-full rounded-full bg-[#0a0a0a] transition-all duration-500"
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
                        active ? 'font-medium text-[#0a0a0a]' : done ? 'text-[#666666]' : 'text-[#bdbdbd]'
                      }`}
                    >
                      <span className={active ? 'rounded bg-[#d4f22e] px-1' : ''}>{st.num}</span>{' '}
                      <span className="hidden sm:inline">{st.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* UNIFIED STUDIO WORKSPACE — One cohesive, elevated card with 4 focused tabs */}
      {result && (
        <main id="studio" className="scroll-mt-20 mx-auto max-w-6xl px-5 pb-20 sm:px-8">
          <div className="overflow-hidden rounded-3xl border border-[#e4e4e7] bg-white shadow-[0_24px_70px_-30px_rgba(0,0,0,0.14)]">
            {/* Unified Studio Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#ececef] px-6 py-5 sm:px-8">
              <div className="min-w-0">
                <div className="font-mono-tech flex items-center gap-2 text-[10px] uppercase tracking-[0.14em] text-[#71717a]">
                  <ChromiumLogo className="h-3.5 w-3.5 text-[#0a0a0a]" />
                  <span>
                    {result.viewport} · {(result.durationMs / 1000).toFixed(1)}s · Verified Live
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2.5">
                  <h2 className="truncate text-lg font-semibold tracking-tight text-[#0a0a0a]">
                    {result.pageTitle}
                  </h2>
                  <a
                    href={result.finalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono-tech inline-flex items-center gap-1 text-xs text-[#71717a] hover:text-[#0a0a0a]"
                  >
                    {new URL(result.finalUrl).hostname}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  <span className="font-mono-tech rounded-full bg-[#d4f22e] px-2.5 py-0.5 text-[11px] font-semibold text-[#0a0a0a]">
                    {result.before.overallScore} → {result.after.overallScore} (+{result.scoreDelta})
                  </span>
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
                  className="font-mono-tech inline-flex items-center gap-1.5 rounded-full border border-[#e4e4e7] bg-white px-3.5 py-1.5 text-[11px] text-[#0a0a0a] transition hover:border-[#0a0a0a] disabled:opacity-40"
                >
                  {result.viewport === 'desktop' ? (
                    <Smartphone className="h-3.5 w-3.5" />
                  ) : (
                    <Monitor className="h-3.5 w-3.5" />
                  )}
                  {result.viewport === 'desktop' ? 'Scan Mobile' : 'Scan Desktop'}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    copyWithFeedback('share', `${window.location.origin}/?audit=${result.id}`)
                  }
                  className="font-mono-tech inline-flex items-center gap-1.5 rounded-full border border-[#e4e4e7] bg-white px-3.5 py-1.5 text-[11px] text-[#0a0a0a] transition hover:border-[#0a0a0a]"
                >
                  {copiedKey === 'share' ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
                  {copiedKey === 'share' ? 'Copied' : 'Share'}
                </button>

                <button
                  type="button"
                  onClick={() => copyWithFeedback('pr', result.patchFiles.prMarkdown || '')}
                  className="font-mono-tech inline-flex items-center gap-1.5 rounded-full border border-[#e4e4e7] bg-white px-3.5 py-1.5 text-[11px] text-[#0a0a0a] transition hover:border-[#0a0a0a]"
                >
                  {copiedKey === 'pr' ? <Check className="h-3.5 w-3.5" /> : <GitHubLogo className="h-3.5 w-3.5" />}
                  {copiedKey === 'pr' ? 'PR Copied' : 'GitHub PR'}
                </button>

                {result.patchedHtmlUrl && (
                  <a
                    href={`/api/audit/${result.id}/preview`}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono-tech inline-flex items-center gap-1.5 rounded-full border border-[#e4e4e7] bg-white px-3.5 py-1.5 text-[11px] text-[#0a0a0a] transition hover:border-[#0a0a0a]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Preview Fixed
                  </a>
                )}

                <button
                  type="button"
                  onClick={() =>
                    downloadText(`livefix-${result.id}.css`, result.patchFiles.css, 'text/css')
                  }
                  className="font-mono-tech inline-flex items-center gap-1.5 rounded-full bg-[#0a0a0a] px-4 py-1.5 text-[11px] font-medium text-white transition hover:bg-[#27272a]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSS
                </button>
              </div>
            </div>

            {/* Clean 4-Tab Workspace Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ececef] bg-[#fafafa] px-6 py-2.5 sm:px-8">
              <div className="flex items-center gap-1 overflow-x-auto">
                {[
                  { id: 'visual' as const, label: 'Visual Proof' },
                  { id: 'issues' as const, label: `Issues & Fixes (${result.issues.length})` },
                  { id: 'code' as const, label: 'Patch & HTML Export' },
                  { id: 'nexus' as const, label: 'Fireworks Nexus Telemetry' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setStudioTab(t.id)}
                    className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-medium transition ${
                      studioTab === t.id
                        ? 'bg-[#0a0a0a] text-white'
                        : 'text-[#666666] hover:bg-white hover:text-[#0a0a0a]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {analytics && analytics.totalAudits > 0 && (
                <button
                  type="button"
                  onClick={() => setStudioTab('nexus')}
                  className="font-mono-tech inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#e5e5e7] bg-white px-3 py-1 text-[10px] font-medium text-[#0a0a0a] transition hover:border-[#0a0a0a]"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[#d4f22e] ring-1 ring-[#0a0a0a]/25" />
                  <span>Nexus Savings · {analytics.savingsPct}%</span>
                </button>
              )}
            </div>

            {/* Tab Content Area */}
            <div className="p-6 sm:p-8">
              {/* TAB 1: VISUAL PROOF (Device Frame + Compact Metric Rail) */}
              {studioTab === 'visual' && (
                <div className="space-y-6">
                  <CompareSlider
                    beforeUrl={result.before.screenshotUrl}
                    afterUrl={result.after.screenshotUrl}
                    beforeScore={result.before.overallScore}
                    afterScore={result.after.overallScore}
                    url={result.finalUrl}
                    viewport={result.viewport}
                  />

                  {/* Clean 4-Column Metric Summary Rail */}
                  <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                    <div className="rounded-2xl border border-[#ececef] bg-[#fafafa] p-4">
                      <div className="font-mono-tech text-[10px] uppercase tracking-[0.12em] text-[#71717a]">
                        Verified Score
                      </div>
                      <div className="font-mono-tech mt-1.5 flex items-baseline gap-2">
                        <span className="text-lg text-[#8f8f8f]">{result.before.overallScore}</span>
                        <span className="text-xs text-[#bdbdbd]">→</span>
                        <span className="text-2xl font-semibold text-[#0a0a0a]">
                          {result.after.overallScore}
                        </span>
                        <span className="rounded-full bg-[#d4f22e] px-2 py-0.5 text-[10px] font-semibold text-[#0a0a0a]">
                          +{result.scoreDelta}
                        </span>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-[#ececef] bg-[#fafafa] p-4">
                      <div className="font-mono-tech text-[10px] uppercase tracking-[0.12em] text-[#71717a]">
                        Patched Live
                      </div>
                      <div className="font-mono-tech mt-1.5 flex items-baseline gap-2">
                        <span className="text-2xl font-semibold text-[#0a0a0a]">
                          {result.verifiedFixedCount}
                        </span>
                        <span className="text-xs text-[#71717a]">/ {result.issues.length} bugs</span>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-[#ececef] bg-[#fafafa] p-4">
                      <div className="font-mono-tech text-[10px] uppercase tracking-[0.12em] text-[#71717a]">
                        Nexus Throughput
                      </div>
                      <div className="font-mono-tech mt-1.5 flex items-baseline gap-1.5">
                        <span className="text-2xl font-semibold text-[#0a0a0a]">
                          {result.nexusTotals.avgTokensPerSec}
                        </span>
                        <span className="text-xs text-[#71717a]">tok/s</span>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-[#ececef] bg-[#fafafa] p-4">
                      <div className="font-mono-tech text-[10px] uppercase tracking-[0.12em] text-[#71717a]">
                        Open-Weight Savings
                      </div>
                      <div className="font-mono-tech mt-1.5 flex items-baseline gap-2">
                        <span className="text-2xl font-semibold text-[#0a0a0a]">
                          {result.nexusTotals.savingsPct}%
                        </span>
                        <span className="text-xs text-[#71717a]">
                          ${result.nexusTotals.totalCostUsd.toFixed(5)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Compact Category & Web Vitals Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#ececef] px-5 py-3.5 text-xs">
                    <div className="flex flex-wrap items-center gap-5">
                      {(['accessibility', 'seo', 'links', 'console'] as IssueCategory[]).map((cat) => (
                        <span key={cat} className="text-[#666666]">
                          {CATEGORY_LABELS[cat]}{' '}
                          <strong className="font-mono-tech font-medium text-[#0a0a0a]">
                            {result.before.categoryScores[cat]}→{result.after.categoryScores[cat]}
                          </strong>
                        </span>
                      ))}
                    </div>
                    {result.performance && (
                      <div className="font-mono-tech flex flex-wrap items-center gap-4 text-[11px] text-[#71717a]">
                        <span>FP {result.performance.firstPaintMs}ms</span>
                        <span>Load {result.performance.loadTimeMs}ms</span>
                        <span>{result.performance.transferKb} KB</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 2: ISSUES & FIXES */}
              {studioTab === 'issues' && (
                <div>
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm text-[#666666]">{result.patch.summary}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {(['all', 'accessibility', 'seo', 'links', 'console'] as const).map((tab) => (
                        <button
                          key={tab}
                          type="button"
                          onClick={() => setCategoryFilter(tab)}
                          className={`font-mono-tech rounded-full px-3 py-1 text-[10px] uppercase tracking-[0.1em] transition ${
                            categoryFilter === tab
                              ? 'bg-[#0a0a0a] text-white'
                              : 'border border-[#e4e4e7] text-[#666666] hover:text-[#0a0a0a]'
                          }`}
                        >
                          {tab === 'all' ? 'All' : CATEGORY_LABELS[tab]}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="divide-y divide-[#ececef] rounded-2xl border border-[#ececef]">
                    {filteredIssues.map((issue) => (
                      <div key={issue.id} className="p-4 sm:px-5">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <span className="font-mono-tech mr-2 text-[10px] uppercase tracking-[0.1em] text-[#8f8f8f]">
                              {issue.severity}
                            </span>
                            <span className="text-sm font-medium text-[#0a0a0a]">{issue.title}</span>
                          </div>
                          <span
                            className={`font-mono-tech shrink-0 rounded-full px-2.5 py-0.5 text-[10px] uppercase tracking-[0.08em] ${
                              issue.status === 'verified_fixed'
                                ? 'bg-[#d4f22e] font-medium text-[#0a0a0a]'
                                : 'border border-[#e4e4e7] text-[#666666]'
                            }`}
                          >
                            {issue.status === 'verified_fixed' ? 'Verified Fixed' : 'Server Fix'}
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[#666666]">{issue.detail}</p>
                        {issue.selector && (
                          <div className="font-mono-tech mt-2 text-[11px] text-[#8f8f8f]">
                            {issue.selector}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {result.securityHeaders && result.securityHeaders.length > 0 && (
                    <div className="pt-4">
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-sm font-medium text-[#0a0a0a]">
                            HTTP Security Headers
                          </div>
                          <div className="font-mono-tech text-[11px] text-[#8f8f8f]">
                            Captured live from main document response headers
                          </div>
                        </div>
                        {result.securityHeaders.some((h) => !h.present) && (
                          <button
                            type="button"
                            onClick={() => {
                              const missing = result.securityHeaders!
                                .filter((h) => !h.present)
                                .map((h) => `  ${h.header}: ${h.recommended}`)
                                .join('\n');
                              copyWithFeedback('sec-headers', `/*\n${missing}\n`);
                            }}
                            className="font-mono-tech inline-flex items-center gap-1.5 rounded-full border border-[#e4e4e7] bg-white px-3.5 py-1.5 text-[11px] text-[#0a0a0a] transition hover:border-[#0a0a0a]"
                          >
                            {copiedKey === 'sec-headers' ? (
                              <Check className="h-3.5 w-3.5" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                            {copiedKey === 'sec-headers' ? 'Copied' : 'Copy _headers Patch'}
                          </button>
                        )}
                      </div>

                      <div className="divide-y divide-[#ececef] border-y border-[#ececef]">
                        {result.securityHeaders.map((h) => (
                          <div
                            key={h.header}
                            className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs"
                          >
                            <div className="min-w-0">
                              <span className="font-mono-tech font-medium text-[#0a0a0a]">
                                {h.header}
                              </span>
                              <div className="font-mono-tech mt-0.5 truncate text-[11px] text-[#8f8f8f]">
                                {h.present ? h.value : `Recommended: ${h.recommended}`}
                              </div>
                            </div>
                            <span
                              className={`font-mono-tech shrink-0 rounded-full px-2.5 py-0.5 text-[10px] uppercase tracking-[0.08em] ${
                                h.present
                                  ? 'bg-[#d4f22e] font-medium text-[#0a0a0a]'
                                  : 'border border-[#e4e4e7] text-[#666666]'
                              }`}
                            >
                              {h.present ? 'Present' : 'Missing'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: PATCH & HTML EXPORT */}
              {studioTab === 'code' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {[
                        { id: 'css' as const, label: 'patch.css' },
                        { id: 'html' as const, label: '<head> meta' },
                        { id: 'script' as const, label: 'dom.js' },
                        { id: 'pr' as const, label: 'GitHub PR.md' },
                      ].map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setPatchTab(t.id)}
                          className={`font-mono-tech rounded-full px-3.5 py-1.5 text-[11px] transition ${
                            patchTab === t.id
                              ? 'bg-[#0a0a0a] text-white'
                              : 'border border-[#e4e4e7] text-[#666666] hover:text-[#0a0a0a]'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {result.patchedHtmlUrl && (
                        <>
                          <a
                            href={`/api/audit/${result.id}/preview`}
                            target="_blank"
                            rel="noreferrer"
                            className="font-mono-tech inline-flex items-center gap-1.5 rounded-full border border-[#e4e4e7] bg-white px-3.5 py-1.5 text-[11px] text-[#0a0a0a] transition hover:border-[#0a0a0a]"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            Preview Fixed Site
                          </a>
                          <a
                            href={result.patchedHtmlUrl}
                            download
                            className="font-mono-tech inline-flex items-center gap-1.5 rounded-full border border-[#e4e4e7] px-3.5 py-1.5 text-[11px] text-[#0a0a0a] transition hover:border-[#0a0a0a]"
                          >
                            <Download className="h-3.5 w-3.5" />
                            Download Patched HTML
                          </a>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => copyWithFeedback('code', activePatchCode)}
                        className="font-mono-tech inline-flex items-center gap-1.5 rounded-full bg-[#d4f22e] px-4 py-1.5 text-[11px] font-medium text-[#0a0a0a]"
                      >
                        {copiedKey === 'code' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        {copiedKey === 'code' ? 'Copied' : 'Copy Code'}
                      </button>
                    </div>
                  </div>

                  <pre className="font-mono-tech max-h-[500px] overflow-auto rounded-2xl bg-[#111113] p-5 text-xs leading-relaxed text-[#e4e4e7]">
                    {activePatchCode}
                  </pre>
                </div>
              )}

              {/* TAB 4: FIREWORKS NEXUS TELEMETRY (Per-Audit + Cumulative Savings) */}
              {studioTab === 'nexus' && (
                <div className="space-y-8">
                  {(() => {
                    const auditModels = Array.from(
                      new Set(result.nexusTraces.map((tr) => tr.routedModel)),
                    );
                    const allModels = Array.from(
                      new Set([...(analytics?.modelsUsed ?? []), ...auditModels]),
                    );
                    return (
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#ececef] bg-[#fafafa] px-5 py-4">
                        <div className="flex items-center gap-3">
                          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#0a0a0a] text-[#d4f22e]">
                            <FireworksLogo className="h-3.5 w-auto" />
                          </span>
                          <div>
                            <div className="text-xs font-semibold text-[#0a0a0a]">
                              {allModels.length > 1
                                ? `Multi-Model Open-Weight Auto-Routing (${allModels.length} models)`
                                : 'Fireworks Nexus Open-Weight Auto-Routing'}
                            </div>
                            <div className="font-mono-tech text-[11px] text-[#71717a]">
                              model=&quot;auto&quot; dynamically selects the fastest open model per parallel task
                            </div>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {allModels.map((m) => (
                            <span
                              key={m}
                              className="font-mono-tech rounded-full border border-[#e4e4e7] bg-white px-2.5 py-1 text-[10px] font-medium text-[#0a0a0a]"
                            >
                              {m}
                            </span>
                          ))}
                        </div>
                      </div>
                    );
                  })()}

                  <div>
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <FireworksLogo className="h-3.5 w-auto text-[#0a0a0a]" />
                        <span className="text-sm font-semibold text-[#0a0a0a]">
                          This Audit — Parallel Nexus Auto Calls
                        </span>
                      </div>
                      <span className="font-mono-tech text-[11px] text-[#71717a]">
                        model=&quot;auto&quot; · open-weight-only · {result.nexusTotals.totalTokens} tokens
                      </span>
                    </div>

                    <div className="overflow-x-auto rounded-2xl border border-[#ececef]">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="font-mono-tech border-b border-[#ececef] bg-[#fafafa] text-[10px] uppercase tracking-[0.12em] text-[#71717a]">
                            <th className="px-4 py-3 font-medium">Parallel Task</th>
                            <th className="px-4 py-3 font-medium">Routed Model</th>
                            <th className="px-4 py-3 text-right font-medium">Latency</th>
                            <th className="px-4 py-3 text-right font-medium">Speed</th>
                            <th className="px-4 py-3 text-right font-medium">Tokens</th>
                            <th className="px-4 py-3 text-right font-medium">Spend</th>
                            <th className="px-4 py-3 text-right font-medium">Savings</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#ececef]">
                          {result.nexusTraces.map((tr) => (
                            <tr key={tr.id}>
                              <td className="px-4 py-3 font-medium text-[#0a0a0a]">{tr.task}</td>
                              <td className="font-mono-tech px-4 py-3 text-[11px] text-[#666666]">
                                {tr.routedModel}
                              </td>
                              <td className="font-mono-tech px-4 py-3 text-right text-[#666666]">
                                {(tr.latencyMs / 1000).toFixed(2)}s
                              </td>
                              <td className="font-mono-tech px-4 py-3 text-right font-medium text-[#0a0a0a]">
                                {tr.tokensPerSec} tok/s
                              </td>
                              <td className="font-mono-tech px-4 py-3 text-right text-[#666666]">
                                {tr.totalTokens}
                              </td>
                              <td className="font-mono-tech px-4 py-3 text-right text-[#666666]">
                                ${tr.costUsd.toFixed(5)}
                              </td>
                              <td className="font-mono-tech px-4 py-3 text-right font-semibold text-[#0a0a0a]">
                                -{tr.savingsPct}%
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {analytics && analytics.totalAudits > 0 && (
                    <div>
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[#0a0a0a]">
                          Cumulative Fireworks Nexus Analytics &amp; Savings
                        </span>
                        <span className="font-mono-tech text-[11px] text-[#71717a]">
                          {analytics.modelsUsed.join(', ')}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                        {[
                          { label: 'Audits', val: String(analytics.totalAudits) },
                          { label: 'Issues Fixed', val: String(analytics.totalIssuesFixed) },
                          { label: 'Nexus Calls', val: String(analytics.totalNexusCalls) },
                          { label: 'Peak Speed', val: `${analytics.peakTokensPerSec} tok/s` },
                          { label: 'Total Spend', val: `$${analytics.totalCostUsd.toFixed(4)}` },
                          { label: 'Total Savings', val: `${analytics.savingsPct}%`, lime: true },
                        ].map((m) => (
                          <div
                            key={m.label}
                            className="rounded-2xl border border-[#ececef] bg-[#fafafa] p-4"
                          >
                            <div className="font-mono-tech text-[10px] uppercase tracking-[0.12em] text-[#71717a]">
                              {m.label}
                            </div>
                            <div className="font-mono-tech mt-1.5 text-lg font-semibold text-[#0a0a0a]">
                              <span className={m.lime ? 'rounded bg-[#d4f22e] px-1.5' : ''}>
                                {m.val}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Compact Recent Verified Audits Bar */}
          {history.length > 1 && (
            <div className="mt-8 flex flex-wrap items-center gap-2">
              <span className="font-mono-tech mr-2 text-[10px] uppercase tracking-[0.14em] text-[#8f8f8f]">
                Recent Scans:
              </span>
              {history.slice(0, 6).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectAudit(item)}
                  className={`font-mono-tech inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[11px] transition ${
                    result.id === item.id
                      ? 'border-[#0a0a0a] bg-[#0a0a0a] text-white'
                      : 'border-[#e4e4e7] bg-white text-[#52525b] hover:border-[#0a0a0a] hover:text-[#0a0a0a]'
                  }`}
                >
                  <span>{new URL(item.finalUrl).hostname}</span>
                  <span className="opacity-65">({item.viewport})</span>
                  <span
                    className={`rounded-full px-1.5 text-[10px] font-semibold ${
                      result.id === item.id
                        ? 'bg-[#d4f22e] text-[#0a0a0a]'
                        : 'bg-[#f4f4f5] text-[#0a0a0a]'
                    }`}
                  >
                    {item.before.overallScore}→{item.after.overallScore}
                  </span>
                </button>
              ))}
            </div>
          )}
        </main>
      )}

      {/* Architectural Swiss-Editorial How It Works */}
      <section id="how-it-works" className="scroll-mt-16 border-t border-[#ececef] bg-white">
        <div className="mx-auto max-w-6xl px-5 py-24 sm:px-8 sm:py-28">
          <div className="grid grid-cols-1 items-end gap-6 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <p className="font-mono-tech text-[11px] uppercase tracking-[0.2em] text-[#8f8f8f]">
                01 — WORKFLOW
              </p>
              <h2 className="mt-4 text-3xl font-medium leading-[1.12] tracking-[-0.035em] text-[#0a0a0a] sm:text-[42px]">
                From live URL to verified proof in three steps.
              </h2>
            </div>
            <div className="lg:col-span-4 lg:text-right">
              <button
                type="button"
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                className="font-mono-tech inline-flex items-center gap-2 border-b border-[#0a0a0a] pb-1 text-xs text-[#0a0a0a] transition hover:opacity-60"
              >
                Scan a live site
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="mt-16 grid grid-cols-1 divide-y divide-[#ececef] border-y border-[#ececef] md:grid-cols-3 md:divide-x md:divide-y-0">
            {[
              {
                num: '01',
                title: 'Real browser audit',
                body: 'Headless Chromium opens the live page on Desktop or Mobile, recording WCAG contrast, DOM structure, broken links, console errors, and Web Vitals.',
                spec: 'CHROMIUM · 1280×800 / 390×844',
              },
              {
                num: '02',
                title: 'Parallel Nexus repair',
                body: 'Three open-weight calls run concurrently through Fireworks Nexus Auto to author minimal CSS, metadata, and DOM patches with real token telemetry.',
                spec: 'NEXUS · MODEL="AUTO" · 3× PARALLEL',
              },
              {
                num: '03',
                title: 'Live injection & proof',
                body: 'Patches are injected into the running page, re-audited honestly, and packaged as Before/After device frames, live HTML preview, and GitHub PR Markdown.',
                spec: 'BEFORE/AFTER PNG · HTML · PR DIFF',
              },
            ].map((step, idx) => (
              <div
                key={step.num}
                className={`flex flex-col justify-between py-10 md:py-12 ${
                  idx === 0
                    ? 'md:pr-10'
                    : idx === 1
                      ? 'md:px-10'
                      : 'md:pl-10'
                }`}
              >
                <div>
                  <span className="font-mono-tech text-3xl font-normal tracking-tight text-[#d4d4d8]">
                    {step.num}
                  </span>
                  <h3 className="mt-6 text-lg font-medium tracking-[-0.02em] text-[#0a0a0a]">
                    {step.title}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-[#666666]">{step.body}</p>
                </div>
                <div className="font-mono-tech mt-8 pt-6 text-[10px] uppercase tracking-[0.14em] text-[#8f8f8f]">
                  {step.spec}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Architectural Interactive API Reference */}
      <section id="docs" className="scroll-mt-16 border-t border-[#ececef] bg-[#fafafa]">
        <div className="mx-auto max-w-6xl px-5 py-24 sm:px-8 sm:py-28">
          {(() => {
            const origin =
              typeof window !== 'undefined'
                ? window.location.origin
                : 'https://livefix--iq33a3i7.preview.devinapps.com';
            const sampleId = result?.id || 'd5b716032d32';
            const endpoints = [
              {
                method: 'POST',
                path: '/api/audit',
                summary: 'Run a full Chromium audit & Fireworks Nexus repair',
                curl: `curl -X POST ${origin}/api/audit \\\n  -H "Content-Type: application/json" \\\n  -d '{"url":"https://www.wikipedia.org","viewport":"desktop"}'`,
                response: `{
  "id": "${sampleId}",
  "viewport": "desktop",
  "scoreDelta": 38,
  "before": { "overallScore": 59, "screenshotUrl": "/screenshots/${sampleId}-before.png" },
  "after":  { "overallScore": 97, "screenshotUrl": "/screenshots/${sampleId}-after.png" },
  "patchedHtmlUrl": "/api/audit/${sampleId}/patched.html"
}`,
              },
              {
                method: 'GET',
                path: '/api/audit/stream',
                summary: 'Stream real-time SSE audit progress & final report',
                curl: `curl -N "${origin}/api/audit/stream?url=https://www.wikipedia.org&viewport=mobile"`,
                response: `event: progress
data: {"step":"nexus","message":"Routing 3 parallel patches via Fireworks Nexus Auto","percent":62}

event: result
data: {"id":"${sampleId}","scoreDelta":38,"after":{"overallScore":100}}`,
              },
              {
                method: 'GET',
                path: '/api/audit/:id/preview',
                summary: 'Open the live-repaired HTML page inline in a browser',
                curl: `open "${origin}/api/audit/${sampleId}/preview"`,
                response: `HTTP/1.1 200 OK
Content-Type: text/html; charset=utf-8

<!DOCTYPE html>
<html><head><base href="https://www.wikipedia.org/" />...`,
              },
              {
                method: 'GET',
                path: '/api/analytics',
                summary: 'Cumulative Fireworks Nexus tokens, throughput & savings',
                curl: `curl -s ${origin}/api/analytics`,
                response: `{
  "totalAudits": ${analytics?.totalAudits ?? 3},
  "totalNexusCalls": ${analytics?.totalNexusCalls ?? 9},
  "peakTokensPerSec": ${analytics?.peakTokensPerSec ?? 380},
  "savingsPct": ${analytics?.savingsPct ?? 78},
  "modelsUsed": ${JSON.stringify(analytics?.modelsUsed ?? ['deepseek-v4p1-flash-1214-ultrafast'])}
}`,
              },
            ];
            const active = endpoints[activeDocIdx] || endpoints[0];
            return (
              <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
                {/* Left Editorial Index */}
                <div className="lg:col-span-5">
                  <p className="font-mono-tech text-[11px] uppercase tracking-[0.2em] text-[#8f8f8f]">
                    02 — API REFERENCE
                  </p>
                  <h2 className="mt-4 text-3xl font-medium leading-[1.12] tracking-[-0.035em] text-[#0a0a0a] sm:text-[38px]">
                    Programmatic repair, one request away.
                  </h2>
                  <p className="mt-4 text-sm leading-relaxed text-[#666666]">
                    Every scan, live preview, and Fireworks Nexus telemetry readout is exposed over
                    a clean REST &amp; SSE API. Select an endpoint to inspect its live request.
                  </p>

                  <div className="mt-10 divide-y divide-[#ececef] border-y border-[#ececef]">
                    {endpoints.map((ep, idx) => {
                      const isSelected = idx === activeDocIdx;
                      return (
                        <button
                          key={ep.path}
                          type="button"
                          onClick={() => setActiveDocIdx(idx)}
                          className={`group flex w-full items-center justify-between py-4 text-left transition ${
                            isSelected ? 'opacity-100' : 'opacity-55 hover:opacity-100'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <span
                              className={`h-4 w-0.5 transition ${
                                isSelected ? 'bg-[#d4f22e]' : 'bg-transparent'
                              }`}
                            />
                            <span className="font-mono-tech w-10 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#8f8f8f]">
                              {ep.method}
                            </span>
                            <code className="font-mono-tech text-xs font-medium text-[#0a0a0a]">
                              {ep.path}
                            </code>
                          </div>
                          <ArrowRight
                            className={`h-3.5 w-3.5 text-[#8f8f8f] transition ${
                              isSelected ? 'translate-x-0.5 text-[#0a0a0a]' : 'opacity-0 group-hover:opacity-100'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Right Single-Surface Request/Response Inspector */}
                <div className="lg:col-span-7">
                  <div className="overflow-hidden rounded-2xl border border-[#27272a] bg-[#0e0e11] text-[#e4e4e7]">
                    <div className="flex items-center justify-between border-b border-[#222226] px-5 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono-tech rounded bg-[#d4f22e] px-2 py-0.5 text-[10px] font-semibold text-[#0a0a0a]">
                          {active.method}
                        </span>
                        <span className="font-mono-tech text-xs text-white">{active.path}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyWithFeedback('curl', active.curl)}
                        className="font-mono-tech inline-flex items-center gap-1.5 text-[11px] text-[#a1a1aa] transition hover:text-white"
                      >
                        {copiedKey === 'curl' ? (
                          <Check className="h-3.5 w-3.5 text-[#d4f22e]" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        {copiedKey === 'curl' ? 'Copied' : 'Copy'}
                      </button>
                    </div>

                    <div className="border-b border-[#222226] px-5 py-4">
                      <div className="font-mono-tech mb-2 text-[10px] uppercase tracking-[0.14em] text-[#71717a]">
                        REQUEST · {active.summary}
                      </div>
                      <pre className="font-mono-tech overflow-x-auto text-xs leading-relaxed text-[#fafafa]">
                        {active.curl}
                      </pre>
                    </div>

                    <div className="px-5 py-4">
                      <div className="font-mono-tech mb-2 text-[10px] uppercase tracking-[0.14em] text-[#71717a]">
                        LIVE RESPONSE
                      </div>
                      <pre className="font-mono-tech overflow-x-auto text-xs leading-relaxed text-[#a1a1aa]">
                        {active.response}
                      </pre>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-[#ececef] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-xs text-[#8f8f8f] sm:px-8">
          <div className="flex items-center gap-2 font-mono-tech text-[11px]">
            <FireworksLogo className="h-3 w-auto text-[#0a0a0a]" />
            <span>© 2026 LiveFix · Built with Fireworks Nexus</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => setLegalModal('privacy')}
              className="font-mono-tech text-[11px] text-[#666666] transition hover:text-[#0a0a0a]"
            >
              Privacy
            </button>
            <button
              type="button"
              onClick={() => setLegalModal('terms')}
              className="font-mono-tech text-[11px] text-[#666666] transition hover:text-[#0a0a0a]"
            >
              Terms
            </button>
            <a
              href="https://github.com/Munira001/livefix"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#e5e5e7] bg-[#fafafa] px-3.5 py-1.5 font-mono-tech text-[11px] font-medium text-[#0a0a0a] transition hover:border-[#0a0a0a]"
            >
              <GitHubLogo className="h-3.5 w-3.5" />
              <span>GitHub</span>
            </a>
          </div>
        </div>
      </footer>

      {/* Minimal Privacy & Terms Modal */}
      {legalModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLegalModal(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-5 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-[#e5e5e7] bg-white p-6 shadow-2xl sm:p-8"
          >
            <div className="flex items-center justify-between border-b border-[#ececef] pb-4">
              <h3 className="text-base font-semibold text-[#0a0a0a]">
                {legalModal === 'privacy' ? 'Privacy Policy' : 'Terms of Use'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="font-mono-tech text-xs text-[#666666] transition hover:text-[#0a0a0a]"
              >
                Close ✕
              </button>
            </div>
            {legalModal === 'privacy' ? (
              <div className="mt-4 space-y-3 text-xs leading-relaxed text-[#666666]">
                <p>
                  LiveFix only inspects publicly accessible URLs that you explicitly submit. Private,
                  localhost, and internal network addresses are blocked at the server level.
                </p>
                <p>
                  We do not collect user accounts, passwords, cookies, or personal tracking data.
                  Sanitized DOM summaries and issue metadata are routed to Fireworks Nexus (open-weight
                  models only) solely to generate live CSS, DOM, and SEO patches.
                </p>
                <p>
                  Generated screenshots, audit reports, and patched HTML snapshots are stored solely so
                  you can view, share, or download your results.
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-3 text-xs leading-relaxed text-[#666666]">
                <p>
                  LiveFix is provided as an open-source developer auditing and repair tool under the MIT
                  License. All live patch injections occur strictly inside an isolated headless Chromium
                  session and never modify the remote website&apos;s server.
                </p>
                <p>
                  Only audit websites you own or have permission to inspect. Review exported CSS, DOM,
                  HTML, and security header patches before deploying them to production.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
