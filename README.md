<div align="center">

# LiveFix

### Autonomous Live Website Auditing & Self-Healing — Powered by Fireworks Nexus

Paste any public website URL. LiveFix opens it in a real headless Chromium browser, detects real accessibility, SEO, link, console, and mobile bugs, dispatches **3 parallel open-weight calls through Fireworks Nexus (`model="auto"`)**, injects the generated fixes straight into the live DOM, and re-audits the page to prove the score jumped—with **Before/After screenshots**, **live HTML preview**, and **one-click GitHub PR export**.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Open%20LiveFix-d4f22e?style=for-the-badge&logo=googlechrome&logoColor=0a0a0a)](https://livefix--iq33a3i7.preview.devinapps.com)
[![Fireworks Nexus](https://img.shields.io/badge/Fireworks%20Nexus-Open--Weight%20Auto-0a0a0a?style=for-the-badge)](https://nexus.fireworks.ai)
[![Buildathon](https://img.shields.io/badge/Fireworks%20Buildathon-Indie%20Track-111113?style=for-the-badge)](https://github.com/Munira001/livefix)
[![License: MIT](https://img.shields.io/badge/License-MIT-e4e4e7?style=for-the-badge)](./LICENSE)

<br />

<img src="./docs/screenshots/hero-v8.png" alt="LiveFix Studio — Light Mode" width="100%" />

<br />

<img src="./docs/screenshots/hero-dark.png" alt="LiveFix Studio — Obsidian Dark Mode" width="100%" />

</div>

---

## Why LiveFix?

Most websites ship with quiet production bugs—unreadable color contrast, missing `alt` attributes and ARIA labels, broken outbound links, missing Open Graph/canonical tags, and mobile layout issues. Hunting these down manually in Chrome DevTools and writing clean fixes takes hours.

**LiveFix turns that into a 5–10 second verified repair loop with zero mock data:**
1. **Real Chromium Inspection:** Opens any live public URL in Desktop (`1280×800`) or Mobile (`390×844`) Chromium, capturing real DOM issues, network/console errors, and Web Vitals (`First Paint`, `DOMContentLoaded`, `Load`, transfer KB).
2. **Parallel Fireworks Nexus Auto Patching:** Fires 3 concurrent open-weight API calls (`Accessibility & Contrast CSS`, `SEO & Metadata`, and `Diagnosis & Patch Plan`) using `model: "auto"` so Nexus dynamically picks the fastest open model for each step.
3. **Live Injection & Honest Re-Audit:** Injects the generated CSS/DOM/meta patches into the running browser page, captures real Before & After PNG screenshots, and re-runs the full audit. Anything that requires a server-side change (like upstream 404s or runtime JS errors) is reported honestly as remaining.

---

## Verified Real-Site Benchmarks

Every number below was produced from a live Chromium + Fireworks Nexus run (zero mocks):

| Live Site | Viewport | Score Jump | Delta | Issues Patched Live | Throughput | Nexus Savings |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **`wikipedia.org`** | Desktop (`1280×800`) | `59 → 97` | **+38 pts** | `17 / 18` | `298.6 tok/s` | **82%** |
| **`wikipedia.org`** | Mobile (`390×844`) | `62 → 100` | **+38 pts** | `18 / 18` | `256.5 tok/s` | **77%** |
| **`news.ycombinator.com`** | Desktop (`1280×800`) | `55 → 64` | **+9 pts** | `12 / 21` | `300+ tok/s` | **80%+** |

---

## Visual Proof — Desktop & Mobile Studio Frames

<table>
  <tr>
    <td width="50%">
      <strong>MacBook Pro Studio · Desktop (1280×800)</strong><br />
      <sub>Live <code>wikipedia.org</code> audit: <code>59 → 97 (+38 pts)</code> with interactive Before/After drag slider.</sub>
      <br /><br />
      <img src="./docs/screenshots/studio-desktop-macbook.png" alt="LiveFix Desktop MacBook Studio" width="100%" />
    </td>
    <td width="50%">
      <strong>Titanium iPhone 15 Pro · Mobile (390×844)</strong><br />
      <sub>Live <code>wikipedia.org</code> mobile audit: <code>62 → 100 (+38 pts)</code> inside Dynamic Island & Safari frame.</sub>
      <br /><br />
      <img src="./docs/screenshots/studio-mobile-iphone.png" alt="LiveFix Mobile iPhone Studio" width="100%" />
    </td>
  </tr>
</table>

---

## Fireworks Nexus Open-Weight Proof

LiveFix routes all parallel patch generation through `https://api.fireworks.ai/inference/v1/chat/completions` with `model: "auto"` (Open-Weight Only). Below are real captures from our live Fireworks Nexus dashboard showing **18.30K real tokens**, automatic multi-model routing across **`deepseek-v4p1-flash-1214`** and **`glm-5p3`**, and **96.9% cost savings** vs. Claude Opus 5.5.

<table>
  <tr>
    <td width="50%">
      <strong>Nexus Analytics — Multi-Model Open-Weight Routing</strong><br />
      <sub>18.30K tokens dynamically routed across <code>deepseek-v4p1-flash-1214</code> &amp; <code>glm-5p3</code>.</sub>
      <br /><br />
      <img src="./docs/screenshots/nexus-analytics.png" alt="Fireworks Nexus Analytics Proof" width="100%" />
    </td>
    <td width="50%">
      <strong>Nexus Savings — 96.9% Lower Cost vs. Closed Models</strong><br />
      <sub>Verified live spend vs. Claude Opus 5.5 baseline on <code>nexus.fireworks.ai/savings</code>.</sub>
      <br /><br />
      <img src="./docs/screenshots/nexus-savings.png" alt="Fireworks Nexus Savings Proof" width="100%" />
    </td>
  </tr>
</table>

---

## Architecture

```text
  Public URL + Viewport (Desktop 1280x800 | Mobile 390x844)
                            │
                            ▼
            ┌───────────────────────────────┐
            │   Express + SSE Backend API   │  (/api/audit/stream)
            └───────────────┬───────────────┘
                            │
                            ▼
            ┌───────────────────────────────┐
            │   Real Headless Chromium      │  Before screenshot, DOM/WCAG,
            │   (Playwright Core)           │  links, console, Web Vitals
            └───────────────┬───────────────┘
                            │
            ┌───────────────┼───────────────┐
            ▼               ▼               ▼
   [Nexus Auto Call 1] [Nexus Auto Call 2] [Nexus Auto Call 3]
    A11y & Contrast     SEO & Social Meta   Diagnosis & Plan
    (model="auto")      (model="auto")      (model="auto")
            └───────────────┼───────────────┘
                            ▼
            ┌───────────────────────────────┐
            │   Live DOM / CSS Injection    │  After screenshot, honest
            │   + Full Re-Audit             │  re-scoring, patched HTML
            └───────────────┬───────────────┘
                            │
                            ▼
      Unified 4-Tab Studio UI · Live HTML Preview · GitHub PR Export
```

---

## What LiveFix Audits & Repairs

- **Accessibility & Contrast:** Missing `<html lang>`, `<main>` landmark, `<h1>`, image `alt` text, unlabeled buttons/inputs, WCAG text contrast ratios, and mobile touch target sizes.
- **SEO & Social Metadata:** Weak/missing `<title>`, `<meta name="description">`, viewport tag, Open Graph tags, and canonical URL.
- **Links, Images & Runtime:** Empty/`#`/`javascript:` links, sampled broken outbound links, broken images, browser console errors, and failed network requests.
- **Performance Telemetry:** Real Chromium `First Paint`, `DOMContentLoaded`, `Load Time`, resource count, and total transfer KB.
- **Developer Exports:** Copyable `.css`, `<head>` meta snippet, `dom.js` patch, **one-click GitHub PR Markdown**, downloadable `patched.html`, **live inline HTML preview** (`/api/audit/:id/preview`), and shareable report links (`/?audit=<id>`).

---

## API Reference

| Method & Endpoint | Description |
| :--- | :--- |
| `GET /api/health` | Service health and Nexus open-weight mode status |
| `GET /api/audit/stream?url=...&viewport=...` | Live Server-Sent Events (SSE) streaming audit & repair |
| `POST /api/audit` | Run a full audit & repair (`{ url, viewport }`) and return JSON |
| `GET /api/audit/:id` | Retrieve a persisted shareable audit report |
| `GET /api/audit/:id/preview` | Open the live-repaired HTML page inline in the browser |
| `GET /api/audit/:id/patched.html` | Download the full live-repaired HTML file |
| `GET /api/history` | List recent verified audits |
| `GET /api/analytics` | Cumulative Fireworks Nexus tokens, throughput, spend & savings |

---

## Quick Start

### Prerequisites
- Node.js 20+
- Chrome / Chromium installed locally
- A **Fireworks Nexus** API key ([nexus.fireworks.ai](https://nexus.fireworks.ai))

### Run Locally

```bash
git clone https://github.com/Munira001/livefix.git
cd livefix
npm install
cp .env.example .env
# Add your FIREWORKS_API_KEY inside .env
npm run build
npm run start
```

Open `http://localhost:4000` in your browser.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Vite, Lucide Icons, Poppins + IBM Plex Mono
- **Backend:** Node.js, Express 5, Playwright Core (real headless Chromium), Server-Sent Events
- **AI Routing:** Fireworks Nexus (`https://api.fireworks.ai/inference/v1/chat/completions`, `model: "auto"`, Open-Weight Only)

---

## Team — Fireworks Ultra-fast Buildathon (Indie Track)

- **Munira Mohammed** ([@Munira001](https://github.com/Munira001))
- **Shadrack Muusya** ([@benja4c](https://github.com/benja4c))
- **Archilles Jacob** ([@Archillesjakins](https://github.com/Archillesjakins))
