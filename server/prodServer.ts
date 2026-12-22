import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { handleApiRequest } from './sqliteApi.ts';
import { fetchUploadedAssetFromTurso } from './tursoSync.ts';

const PORT = Number(process.env.PORT || 3001);
const HOST = process.env.HOST || '0.0.0.0';
const PUBLIC_UPLOADS_DIR = path.resolve(process.cwd(), 'public', 'uploads');

const MIME_TYPES: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.json': 'application/json',
};

async function tryServeUploadedFile(
  req: http.IncomingMessage,
  res: http.ServerResponse
): Promise<boolean> {
  const method = (req.method || 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') return false;

  const rawUrl = req.url || '/';
  let pathname = '/';
  try {
    pathname = new URL(rawUrl, 'http://localhost').pathname;
  } catch {
    return false;
  }
  if (!pathname.startsWith('/uploads/')) return false;

  const relPath = decodeURIComponent(pathname.slice('/uploads/'.length));
  if (!relPath || relPath.includes('..') || relPath.includes('\0')) {
    res.statusCode = 400;
    res.end('Invalid path');
    return true;
  }

  const fullPath = path.resolve(PUBLIC_UPLOADS_DIR, relPath);
  if (!fullPath.startsWith(PUBLIC_UPLOADS_DIR)) {
    res.statusCode = 403;
    res.end('Forbidden');
    return true;
  }

  if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
    const ext = path.extname(fullPath).toLowerCase();
    const stat = fs.statSync(fullPath);
    res.statusCode = 200;
    res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
    res.setHeader('Content-Length', String(stat.size));
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    if (method === 'HEAD') {
      res.end();
    } else {
      fs.createReadStream(fullPath).pipe(res);
    }
    return true;
  }

  // Fallback: restore from Turso uploaded_assets if ephemeral disk was wiped
  const safeName = path.basename(relPath);
  const restored = await fetchUploadedAssetFromTurso(safeName);
  if (restored) {
    try {
      fs.mkdirSync(PUBLIC_UPLOADS_DIR, { recursive: true });
      fs.writeFileSync(path.join(PUBLIC_UPLOADS_DIR, safeName), restored.buffer);
    } catch {
      // Non-fatal cache write failure
    }
    res.statusCode = 200;
    res.setHeader('Content-Type', restored.mimeType || 'application/octet-stream');
    res.setHeader('Content-Length', String(restored.buffer.length));
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.end(method === 'HEAD' ? undefined : restored.buffer);
    return true;
  }

  res.statusCode = 404;
  res.end('Not found');
  return true;
}

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath === '/health' || urlPath === '/') {
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(
      JSON.stringify({
        ok: true,
        service: 'jmc-carmoto-api',
        timestamp: new Date().toISOString(),
      })
    );
    return;
  }

  if (await tryServeUploadedFile(req, res)) {
    return;
  }

  try {
    const handled = await handleApiRequest(req, res);
    if (!handled && !res.writableEnded) {
      res.statusCode = 404;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: 'Not found.' }));
    }
  } catch (err) {
    console.error('[ProdServer] Unhandled error:', err);
    if (!res.writableEnded) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: 'Internal server error.' }));
    }
  }
});

server.listen(PORT, HOST, () => {
  console.log(`[JMC CarMoto API] Production server listening on http://${HOST}:${PORT}`);
});
