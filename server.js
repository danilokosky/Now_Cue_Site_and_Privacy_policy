import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp() {
  const app = express();

  app.disable('x-powered-by');

  app.use('/assets', express.static(path.join(__dirname, 'assets'), {
    fallthrough: false,
    maxAge: '1h',
  }));

  app.get('/styles.css', (_req, res) => {
    res.sendFile(path.join(__dirname, 'styles.css'));
  });

  app.get(['/', '/index.html'], (_req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
  });

  app.get(['/privacy', '/privacy.html'], (_req, res) => {
    res.sendFile(path.join(__dirname, 'privacy.html'));
  });

  app.use((_req, res) => {
    res.status(404).sendFile(path.join(__dirname, 'index.html'));
  });

  return app;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;

if (isMain) {
  const port = Number(process.env.PORT) || 3000;
  const app = createApp();
  app.listen(port, '0.0.0.0', () => {
    console.log(`NowCue static site listening on http://0.0.0.0:${port}`);
  });
}
