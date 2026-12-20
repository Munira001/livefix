# LiveFix

**Autonomous website auditor & verified auto-patcher powered by Fireworks Nexus Auto (Open-Weight Only).**

Built for the **Fireworks Ultra-fast Buildathon** (Indie Track · Open-Weight Only).

## What It Does

Paste any live public website URL into LiveFix:

1. **Real Browser Scan (Desktop `1280×800` & Mobile `390×844`):** Opens the target URL in headless Chromium via `playwright-core`, captures a Before screenshot, and audits real WCAG contrast ratios, missing `alt` attributes, unlabeled interactive controls, missing landmarks/headings, broken images/links, console & network errors, mobile horizontal overflow, small touch targets, and SEO/Open Graph metadata.
2. **Parallel Open-Weight Patching via Fireworks Nexus Auto:** Runs 3 parallel structured JSON calls (`Accessibility & Visual Contrast Patch`, `SEO & Social Metadata Patch`, and `Audit Diagnosis & Patch Plan`) against `https://api.fireworks.ai/inference/v1/chat/completions` using `model="auto"` in open-weight-only mode, recording exact routed models, latency, throughput (`tok/s`), token usage, real spend, and savings vs. closed models.
3. **Live Injection & Verified Re-Audit:** Injects the generated CSS, DOM, and metadata fixes directly into the live page, captures the After screenshot, and re-runs the real DOM audit to prove the score jump.
4. **Developer Exports & Shareable Proof:** Interactive Before/After slider, shareable report URL (`/?audit=<id>`), cumulative Fireworks Nexus Analytics & Savings ledger, downloadable `.css` / `<head>` / `dom.js` patches, and one-click GitHub PR Markdown export.

## Stack

- **Frontend:** React 19, Vite 6, Tailwind CSS 4, TypeScript
- **Backend:** Express 5, TypeScript, `playwright-core` (headless Chromium)
- **AI Routing:** Fireworks Nexus (`model="auto"`, open-weight-only)

## Quick Start

```bash
npm install
cp .env.example .env
# Add your FIREWORKS_API_KEY to .env (or /home/ubuntu/.livefix-env)
npm run build
npm run start
```

Server starts on `http://localhost:4000` (configurable via `PORT`).

## API Endpoints

- `GET /api/health` — Service health & Nexus mode
- `GET /api/audit/stream?url=<url>&viewport=desktop|mobile` — SSE live audit & patch stream
- `POST /api/audit` — Run synchronous audit (`{ "url": "...", "viewport": "desktop" | "mobile" }`)
- `GET /api/audit/:id` — Fetch a saved audit report by ID
- `GET /api/history` — List recent verified audits
- `GET /api/analytics` — Cumulative Fireworks Nexus throughput, spend, and savings summary
