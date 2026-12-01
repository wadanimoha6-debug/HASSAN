import express from 'express';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', true);
app.use(express.json({ limit: '1mb' }));

function isPrivateOrLoopbackIp(ip: string): boolean {
  if (!ip) return true;
  const normalized = ip.replace(/^::ffff:/, '').trim();
  if (
    normalized === '127.0.0.1' ||
    normalized === '::1' ||
    normalized === '0.0.0.0' ||
    normalized.startsWith('10.') ||
    normalized.startsWith('192.168.') ||
    normalized.startsWith('169.254.') ||
    normalized.startsWith('fc') ||
    normalized.startsWith('fd') ||
    normalized.startsWith('fe80:')
  ) {
    return true;
  }
  const parts = normalized.split('.');
  if (parts.length === 4 && parts[0] === '172') {
    const second = Number(parts[1]);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

function extractClientIp(req: express.Request): string {
  const cfIp = req.headers['cf-connecting-ip'];
  if (typeof cfIp === 'string' && net.isIP(cfIp.trim())) return cfIp.trim();

  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string') {
    const first = xff.split(',')[0]?.trim();
    if (first && net.isIP(first)) return first;
  }

  const rawIp = (req.ip || req.socket.remoteAddress || '').replace(/^::ffff:/, '').trim();
  return net.isIP(rawIp) ? rawIp : 'Unknown';
}

app.get('/api/client-telemetry', async (req, res) => {
  const ipAddress = extractClientIp(req);
  const headerCountry =
    (typeof req.headers['cf-ipcountry'] === 'string' && req.headers['cf-ipcountry']) ||
    (typeof req.headers['x-appengine-country'] === 'string' && req.headers['x-appengine-country']) ||
    '';
  const headerCity =
    (typeof req.headers['x-appengine-city'] === 'string' && req.headers['x-appengine-city']) || '';
  const headerRegion =
    (typeof req.headers['x-appengine-region'] === 'string' && req.headers['x-appengine-region']) || '';

  let location = [headerCity, headerRegion, headerCountry].filter(Boolean).join(', ');

  if (!location && net.isIP(ipAddress) && !isPrivateOrLoopbackIp(ipAddress)) {
    try {
      const geoResp = await fetch(`https://ipapi.co/${encodeURIComponent(ipAddress)}/json/`, {
        headers: { 'User-Agent': 'risk-razor-telemetry' },
        signal: AbortSignal.timeout(2500),
      });
      if (geoResp.ok) {
        const geo = (await geoResp.json()) as {
          city?: string;
          region?: string;
          country_name?: string;
          error?: boolean;
        };
        if (!geo.error) {
          location = [geo.city, geo.region, geo.country_name].filter(Boolean).join(', ');
        }
      }
    } catch {
      // Non-fatal fallback below
    }
  }

  if (!location) {
    location = isPrivateOrLoopbackIp(ipAddress) ? 'Local / Private Network' : 'Location Pending';
  }

  const ua = typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : 'Unknown Device';
  let deviceSummary = 'Desktop Browser';
  if (/iphone|ipad|ipod/i.test(ua)) deviceSummary = 'iOS Device';
  else if (/android/i.test(ua)) deviceSummary = 'Android Device';
  else if (/macintosh/i.test(ua)) deviceSummary = 'macOS Desktop';
  else if (/windows/i.test(ua)) deviceSummary = 'Windows Desktop';
  else if (/linux/i.test(ua)) deviceSummary = 'Linux Desktop';

  res.json({
    ipAddress,
    location,
    deviceInfo: deviceSummary,
    timestamp: new Date().toISOString(),
  });
});

async function startServer() {
  const PORT = 3000;

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });

    // Prevent @vite/client from attempting WebSocket connections when HMR is disabled
    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.send(`
const sheetsMap = new Map();
export class ErrorOverlay extends HTMLElement {}
export function createHotContext() {
  return {
    accept() {},
    prune() {},
    dispose() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url) { return url; }
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style && style.parentNode) {
    style.parentNode.removeChild(style);
    sheetsMap.delete(id);
  }
}
`);
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RISK RAZOR server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
