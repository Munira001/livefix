import fs from 'node:fs';
import type { DomSnapshot, GeneratedPatch, NexusTrace } from './types.js';

const NEXUS_ENDPOINT = 'https://api.fireworks.ai/inference/v1/chat/completions';

function loadApiKey(): string {
  if (process.env.FIREWORKS_API_KEY) {
    return process.env.FIREWORKS_API_KEY.trim();
  }
  const envFile = '/home/ubuntu/.livefix-env';
  if (fs.existsSync(envFile)) {
    const content = fs.readFileSync(envFile, 'utf8');
    for (const line of content.split('\n')) {
      const m = line.match(/^FIREWORKS_API_KEY=(.+)$/);
      if (m) return m[1].trim();
    }
  }
  throw new Error('FIREWORKS_API_KEY is not configured');
}

interface NexusCallResult<T> {
  data: T;
  trace: NexusTrace;
}

function extractJson(raw: string): Record<string, unknown> {
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
  }
  return JSON.parse(cleaned);
}

async function callNexusJson<T>(
  id: string,
  task: string,
  systemPrompt: string,
  userPrompt: string,
  maxTokens = 1100
): Promise<NexusCallResult<T>> {
  const apiKey = loadApiKey();
  const started = Date.now();

  const res = await fetch(NEXUS_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'auto',
      temperature: 0.2,
      max_tokens: maxTokens,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  });

  const latencyMs = Math.max(1, Date.now() - started);

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Fireworks Nexus error (${res.status}): ${errText.slice(0, 240)}`);
  }

  const json = (await res.json()) as {
    model?: string;
    choices?: Array<{ message?: { content?: string } }>;
    usage?: {
      prompt_tokens?: number;
      completion_tokens?: number;
      total_tokens?: number;
      cost?: number;
    };
  };

  const content = json.choices?.[0]?.message?.content ?? '{}';
  const promptTokens = json.usage?.prompt_tokens ?? 0;
  const completionTokens = json.usage?.completion_tokens ?? 0;
  const totalTokens = json.usage?.total_tokens ?? promptTokens + completionTokens;
  const tokensPerSec = completionTokens > 0 ? Math.round((completionTokens / (latencyMs / 1000)) * 10) / 10 : 0;

  // Real Fireworks Nexus cost if returned, else conservative open-weight serverless rate
  const costUsd =
    typeof json.usage?.cost === 'number' && json.usage.cost > 0
      ? json.usage.cost
      : (promptTokens * 0.35 + completionTokens * 1.2) / 1_000_000;

  // Frontier closed-model reference rate ($3/M input, $15/M output)
  const closedBaselineUsd = (promptTokens * 3.0 + completionTokens * 15.0) / 1_000_000;
  const savingsPct =
    closedBaselineUsd > 0
      ? Math.max(0, Math.min(99, Math.round(((closedBaselineUsd - costUsd) / closedBaselineUsd) * 100)))
      : 0;

  let parsed: T;
  try {
    parsed = extractJson(content) as T;
  } catch {
    parsed = {} as T;
  }

  return {
    data: parsed,
    trace: {
      id,
      task,
      requestedModel: 'auto',
      routedModel: json.model || 'fireworks-open-auto',
      mode: 'open-weight-only',
      latencyMs,
      promptTokens,
      completionTokens,
      totalTokens,
      tokensPerSec,
      costUsd,
      closedBaselineUsd,
      savingsPct,
    },
  };
}

export async function generateLivePatchesWithNexus(snapshot: DomSnapshot): Promise<{
  patch: GeneratedPatch;
  traces: NexusTrace[];
}> {
  const compactIssues = snapshot.issues.slice(0, 18).map((i) => ({
    category: i.category,
    severity: i.severity,
    code: i.code,
    title: i.title,
    detail: i.detail,
    selector: i.selector,
    snippet: i.snippet?.slice(0, 140),
  }));

  const a11yIssues = compactIssues.filter((i) => i.category === 'accessibility' || i.category === 'links');
  const seoIssues = compactIssues.filter((i) => i.category === 'seo');

  // Run 3 specialized Fireworks Nexus Auto calls in parallel
  const [a11yRes, seoRes, summaryRes] = await Promise.all([
    callNexusJson<{
      css?: string;
      domFixes?: GeneratedPatch['domFixes'];
    }>(
      'nexus-a11y-patch',
      'Accessibility & Visual Contrast Patch',
      'You are LiveFix, an expert web accessibility and CSS repair engineer. Return ONLY valid JSON with keys "css" (string of safe, clean, high-contrast CSS fixes that never break layout) and "domFixes" (array of {selector, action, attr, value, reason} where action is one of setAttribute, addAlt, addRole, fixLink). Keep CSS focused on real WCAG contrast, readable typography, visible :focus-visible outlines, and broken image styling.',
      JSON.stringify({
        url: snapshot.finalUrl,
        title: snapshot.title,
        issues: a11yIssues,
        instructions:
          'Generate targeted CSS and DOM attribute fixes for these real detected issues. Only fix what is broken. Use safe high-contrast colors (#111111 on #ffffff or #f5f5f5 on #111111) where contrast is low.',
      }),
      1000
    ),
    callNexusJson<{
      metaFixes?: GeneratedPatch['metaFixes'];
    }>(
      'nexus-seo-patch',
      'SEO & Social Metadata Patch',
      'You are LiveFix, an expert technical SEO engineer. Return ONLY valid JSON with key "metaFixes" containing optional string fields: lang, title, description, viewport, ogTitle, ogDescription, canonical. Write concise, accurate metadata grounded strictly in the provided page content.',
      JSON.stringify({
        url: snapshot.finalUrl,
        currentTitle: snapshot.title,
        currentLang: snapshot.lang,
        currentDescription: snapshot.metaDescription,
        h1: snapshot.h1Text,
        bodySample: snapshot.bodyTextSample.slice(0, 600),
        seoIssues,
      }),
      600
    ),
    callNexusJson<{
      summary?: string;
      highlights?: string[];
    }>(
      'nexus-exec-summary',
      'Audit Diagnosis & Patch Plan',
      'You are LiveFix. Return ONLY valid JSON with keys "summary" (2 concise plain-English sentences explaining what was found and fixed) and "highlights" (array of 3-4 short bullet strings, max 12 words each). No fluff.',
      JSON.stringify({
        url: snapshot.finalUrl,
        overallScore: snapshot.overallScore,
        categoryScores: snapshot.categoryScores,
        issueCount: snapshot.issues.length,
        topIssues: compactIssues.slice(0, 8),
      }),
      450
    ),
  ]);

  const rawMeta = seoRes.data.metaFixes ?? {};
  const patch: GeneratedPatch = {
    css: typeof a11yRes.data.css === 'string' ? a11yRes.data.css.trim() : '',
    domFixes: Array.isArray(a11yRes.data.domFixes) ? a11yRes.data.domFixes.slice(0, 20) : [],
    metaFixes: {
      lang: rawMeta.lang || (!snapshot.lang ? 'en' : undefined),
      title: rawMeta.title || (!snapshot.title || snapshot.title.length < 10 ? `${snapshot.h1Text || new URL(snapshot.finalUrl).hostname} — Official Site` : undefined),
      description:
        rawMeta.description ||
        (!snapshot.metaDescription
          ? snapshot.bodyTextSample.slice(0, 150).trim() || `Explore ${new URL(snapshot.finalUrl).hostname}.`
          : undefined),
      viewport: rawMeta.viewport || (!snapshot.hasViewport ? 'width=device-width, initial-scale=1' : undefined),
      ogTitle: rawMeta.ogTitle || (!snapshot.hasOgTitle ? snapshot.title || new URL(snapshot.finalUrl).hostname : undefined),
      ogDescription:
        rawMeta.ogDescription ||
        (!snapshot.hasOgDescription
          ? rawMeta.description || snapshot.metaDescription || snapshot.bodyTextSample.slice(0, 140).trim()
          : undefined),
      canonical: rawMeta.canonical || (!snapshot.hasCanonical ? snapshot.finalUrl : undefined),
    },
    summary:
      typeof summaryRes.data.summary === 'string' && summaryRes.data.summary.trim()
        ? summaryRes.data.summary.trim()
        : `LiveFix scanned ${snapshot.finalUrl}, found ${snapshot.issues.length} live issue(s), and synthesized targeted accessibility, contrast, and SEO patches via Fireworks Nexus.`,
    highlights:
      Array.isArray(summaryRes.data.highlights) && summaryRes.data.highlights.length > 0
        ? summaryRes.data.highlights.slice(0, 4)
        : [
            'Scanned live DOM, contrast ratios, links, console errors, and metadata',
            'Routed parallel open-weight fixes through Fireworks Nexus Auto',
            'Injected patches live and re-audited to verify score gain',
          ],
  };

  return {
    patch,
    traces: [a11yRes.trace, seoRes.trace, summaryRes.trace],
  };
}
