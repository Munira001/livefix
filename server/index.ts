import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadHistory, runLiveFixAudit, SCREENSHOTS_DIR } from './auditor.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '..', 'dist');
const PORT = Number(process.env.PORT || 4000);

const app = express();
app.use(express.json({ limit: '1mb' }));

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

app.post('/api/audit', async (req, res) => {
  const url = typeof req.body?.url === 'string' ? req.body.url : '';
  try {
    const result = await runLiveFixAudit(url);
    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Audit failed unexpectedly.';
    res.status(400).json({ error: message });
  }
});

app.get('/api/audit/stream', async (req, res) => {
  const url = typeof req.query.url === 'string' ? req.query.url : '';
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const send = (event: string, data: unknown) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  try {
    const result = await runLiveFixAudit(url, (step, message, percent) => {
      send('progress', { step, message, percent });
    });
    send('result', result);
    res.end();
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Audit failed unexpectedly.';
    send('error', { error: message });
    res.end();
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
