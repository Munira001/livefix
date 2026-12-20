import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  computeNexusAnalytics,
  getAuditById,
  loadHistory,
  PATCHED_DIR,
  runLiveFixAudit,
  SCREENSHOTS_DIR,
} from './auditor.js';
import type { ViewportMode } from './types.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '..', 'dist');
const PORT = Number(process.env.PORT || 4000);

const app = express();
app.use(express.json({ limit: '1mb' }));

function parseViewport(val: unknown): ViewportMode {
  return val === 'mobile' ? 'mobile' : 'desktop';
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'LiveFix',
    nexusMode: 'open-weight-only',
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/history', (_req, res) => {
  res.json({ items: loadHistory() });
});

app.get('/api/analytics', (_req, res) => {
  res.json(computeNexusAnalytics());
});

app.get('/api/audit/:id/patched.html', (req, res) => {
  const safeId = req.params.id.replace(/[^a-z0-9]/gi, '');
  const filePath = path.join(PATCHED_DIR, `${safeId}.html`);
  if (!fs.existsSync(filePath)) {
    res.status(404).json({ error: 'Patched HTML not found for this audit.' });
    return;
  }
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="livefix-patched-${safeId}.html"`);
  res.sendFile(filePath);
});

app.get('/api/audit/:id/preview', (req, res) => {
  const safeId = req.params.id.replace(/[^a-z0-9]/gi, '');
  const filePath = path.join(PATCHED_DIR, `${safeId}.html`);
  if (!fs.existsSync(filePath)) {
    res.status(404).json({ error: 'Patched preview not found for this audit.' });
    return;
  }
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.sendFile(filePath);
});

app.get('/api/audit/stream', async (req, res) => {
  const url = typeof req.query.url === 'string' ? req.query.url : '';
  const viewport = parseViewport(req.query.viewport);
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const heartbeat = setInterval(() => {
    if (!res.writableEnded) res.write(': ping\n\n');
  }, 3000);
  req.on('close', () => clearInterval(heartbeat));

  const send = (event: string, data: unknown) => {
    if (!res.writableEnded) {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    }
  };

  try {
    const result = await runLiveFixAudit(url, viewport, (step, message, percent) => {
      send('progress', { step, message, percent });
    });
    send('result', result);
    clearInterval(heartbeat);
    res.end();
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Audit failed unexpectedly.';
    send('error', { error: message });
    clearInterval(heartbeat);
    res.end();
  }
});

app.get('/api/audit/:id', (req, res) => {
  const item = getAuditById(req.params.id);
  if (!item) {
    res.status(404).json({ error: 'Audit report not found.' });
    return;
  }
  res.json(item);
});

app.post('/api/audit', async (req, res) => {
  const url = typeof req.body?.url === 'string' ? req.body.url : '';
  const viewport = parseViewport(req.body?.viewport);
  try {
    const result = await runLiveFixAudit(url, viewport);
    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Audit failed unexpectedly.';
    res.status(400).json({ error: message });
  }
});

app.use('/screenshots', express.static(SCREENSHOTS_DIR, { maxAge: '1d' }));

if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`LiveFix server listening on http://0.0.0.0:${PORT}`);
});
