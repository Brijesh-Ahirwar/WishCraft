import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type Request, type Response, type NextFunction } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'brijbaba05@gmail.com').toLowerCase();

function loadFirebaseProjectId(): string | null {
  const envProjectId = process.env.FIREBASE_PROJECT_ID?.trim();
  if (envProjectId) return envProjectId;
  try {
    const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (!fs.existsSync(cfgPath)) return null;
    const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as { projectId?: string };
    if (!parsed.projectId || parsed.projectId === 'remixed-project-id') return null;
    return parsed.projectId;
  } catch {
    return null;
  }
}

const projectId = loadFirebaseProjectId();
const adminApp = projectId
  ? getApps().length > 0
    ? getApp()
    : initializeApp({ projectId })
  : null;

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

const rateBuckets = new Map<string, RateLimitBucket>();

function pruneExpiredRateBuckets(now: number): void {
  if (rateBuckets.size < 500) return;
  for (const [k, v] of rateBuckets.entries()) {
    if (now > v.resetAt) {
      rateBuckets.delete(k);
    }
  }
}

function createRateLimiter(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${req.path}:${ip}`;
    const now = Date.now();
    pruneExpiredRateBuckets(now);
    const bucket = rateBuckets.get(key);

    if (!bucket || now > bucket.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }

    if (bucket.count >= maxRequests) {
      res.status(429).json({
        error: 'Too many requests. Please wait a moment and try again.',
      });
      return;
    }

    bucket.count += 1;
    next();
  };
}

async function verifyBearerToken(req: Request): Promise<DecodedIdToken | null> {
  if (!adminApp) return null;
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token || token.length > 8192) return null;
  try {
    return await getAuth(adminApp).verifyIdToken(token);
  } catch {
    return null;
  }
}

function hashPasswordScrypt(password: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString('hex');
    crypto.scrypt(password, salt, 64, (err, derivedKey) => {
      if (err) return reject(err);
      resolve(`${salt}:${derivedKey.toString('hex')}`);
    });
  });
}

function verifyPasswordScrypt(password: string, storedHash: string): Promise<boolean> {
  return new Promise((resolve) => {
    const parts = storedHash.split(':');
    if (parts.length !== 2) return resolve(false);
    const [salt, hexKey] = parts;
    if (!salt || !hexKey || !/^[a-f0-9]+$/i.test(hexKey)) return resolve(false);
    crypto.scrypt(password, salt, 64, (err, derivedKey) => {
      if (err) return resolve(false);
      const storedBuffer = Buffer.from(hexKey, 'hex');
      if (storedBuffer.length !== derivedKey.length) return resolve(false);
      resolve(crypto.timingSafeEqual(storedBuffer, derivedKey));
    });
  });
}

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const SAFE_MEDIA_FILENAME_REGEX = /^[a-zA-Z0-9_-]{1,128}\.(webp|jpg|png|gif)$/;
const SERVER_STORAGE_PATH_REGEX =
  /^server:cards\/([a-zA-Z0-9_-]{1,128})\/([a-zA-Z0-9_-]{1,128})\/([a-zA-Z0-9_-]{1,128}\.(webp|jpg|png|gif))$/;

const MEDIA_CONTENT_TYPES: Record<string, string> = {
  webp: 'image/webp',
  jpg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
};

function detectImageFormat(buf: Buffer): { ext: 'webp' | 'jpg' | 'png' | 'gif'; contentType: string } | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', contentType: 'image/jpeg' };
  }
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { ext: 'png', contentType: 'image/png' };
  }
  const header6 = buf.subarray(0, 6).toString('ascii');
  if (header6 === 'GIF87a' || header6 === 'GIF89a') {
    return { ext: 'gif', contentType: 'image/gif' };
  }
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', contentType: 'image/webp' };
  }
  return null;
}

let uploadsRoot = path.resolve(__dirname, 'uploads');

function isConfinedUploadPath(resolvedPath: string): boolean {
  return resolvedPath.startsWith(uploadsRoot + path.sep);
}

async function resolveWritableUploadsRoot(): Promise<string> {
  const configuredDir = process.env.UPLOADS_DIR?.trim();
  const candidates = [
    ...(configuredDir ? [path.resolve(configuredDir)] : []),
    path.resolve(__dirname, 'uploads'),
    path.resolve(os.tmpdir(), 'wishcraft-uploads'),
  ];

  for (const dir of candidates) {
    try {
      await fs.promises.mkdir(dir, { recursive: true });
      await fs.promises.access(dir, fs.constants.W_OK);
      return dir;
    } catch {
      // Try next writable directory candidate
    }
  }

  const fallback = path.resolve(os.tmpdir(), 'wishcraft-uploads');
  await fs.promises.mkdir(fallback, { recursive: true });
  return fallback;
}

async function startServer() {
  uploadsRoot = await resolveWritableUploadsRoot();

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  const standardLimiter = createRateLimiter(120, 60_000);
  const passwordVerifyLimiter = createRateLimiter(10, 60_000);

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      firebaseConfigured: Boolean(projectId),
    });
  });

  // Authenticated photo upload endpoint (used when Firebase Cloud Storage bucket is unavailable)
  app.post(
    '/api/uploads',
    standardLimiter,
    express.raw({
      type: ['image/webp', 'image/jpeg', 'image/png', 'image/gif', 'application/octet-stream'],
      limit: '6mb',
    }),
    async (req, res) => {
      const decoded = await verifyBearerToken(req);
      if (!decoded) {
        res.status(401).json({ error: 'Authentication required to upload photos.' });
        return;
      }

      if (!SAFE_ID_REGEX.test(decoded.uid)) {
        res.status(400).json({ error: 'Invalid user identifier.' });
        return;
      }

      const rawCardId =
        typeof req.headers['x-card-id'] === 'string'
          ? req.headers['x-card-id']
          : typeof req.query.cardId === 'string'
            ? req.query.cardId
            : '';
      const cardId = rawCardId.trim();
      if (!SAFE_ID_REGEX.test(cardId)) {
        res.status(400).json({ error: 'Valid cardId is required.' });
        return;
      }

      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        res.status(400).json({ error: 'Empty image payload.' });
        return;
      }

      if (req.body.length > 5 * 1024 * 1024) {
        res.status(413).json({ error: 'Compressed image exceeds the 5 MB upload limit.' });
        return;
      }

      const detected = detectImageFormat(req.body);
      if (!detected) {
        res.status(400).json({ error: 'Unsupported or corrupted image format.' });
        return;
      }

      const photoId = crypto.randomUUID();
      const fileName = `${photoId}.${detected.ext}`;
      const targetDir = path.resolve(uploadsRoot, 'cards', decoded.uid, cardId);
      const targetFile = path.resolve(targetDir, fileName);

      if (!isConfinedUploadPath(targetFile)) {
        res.status(400).json({ error: 'Invalid upload destination.' });
        return;
      }

      try {
        await fs.promises.mkdir(targetDir, { recursive: true });
        await fs.promises.writeFile(targetFile, req.body);
        res.status(201).json({
          id: photoId,
          url: `/api/media/${decoded.uid}/${cardId}/${fileName}`,
          storagePath: `server:cards/${decoded.uid}/${cardId}/${fileName}`,
        });
      } catch {
        res.status(500).json({ error: 'Failed to store uploaded photograph.' });
      }
    },
  );

  // Publicly readable media route for published birthday surprises (strictly confined & validated)
  app.get('/api/media/:ownerUid/:cardId/:fileName', async (req, res) => {
    const { ownerUid, cardId, fileName } = req.params;
    if (
      !SAFE_ID_REGEX.test(ownerUid) ||
      !SAFE_ID_REGEX.test(cardId) ||
      !SAFE_MEDIA_FILENAME_REGEX.test(fileName)
    ) {
      res.status(400).json({ error: 'Invalid media path.' });
      return;
    }

    const filePath = path.resolve(uploadsRoot, 'cards', ownerUid, cardId, fileName);
    if (!isConfinedUploadPath(filePath)) {
      res.status(403).json({ error: 'Forbidden media path.' });
      return;
    }

    try {
      const stat = await fs.promises.stat(filePath);
      if (!stat.isFile()) {
        res.status(404).json({ error: 'Photo not found.' });
        return;
      }
      const ext = fileName.split('.').pop() || 'webp';
      res.setHeader('Content-Type', MEDIA_CONTENT_TYPES[ext] || 'application/octet-stream');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.sendFile(filePath);
    } catch {
      res.status(404).json({ error: 'Photo not found.' });
    }
  });

  // Authenticated ownership-verified photo deletion endpoint
  app.delete('/api/uploads', standardLimiter, async (req, res) => {
    const decoded = await verifyBearerToken(req);
    if (!decoded) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const storagePath = typeof req.body?.storagePath === 'string' ? req.body.storagePath.trim() : '';
    const match = SERVER_STORAGE_PATH_REGEX.exec(storagePath);
    if (!match) {
      res.status(400).json({ error: 'Invalid media storage path.' });
      return;
    }

    const [, ownerUid, cardId, fileName] = match;
    const isAdmin =
      Boolean(decoded.email_verified) && (decoded.email || '').toLowerCase() === ADMIN_EMAIL;

    if (ownerUid !== decoded.uid && !isAdmin) {
      res.status(403).json({ error: 'Not authorized to delete this photograph.' });
      return;
    }

    const targetFile = path.resolve(uploadsRoot, 'cards', ownerUid, cardId, fileName);
    if (!isConfinedUploadPath(targetFile)) {
      res.status(403).json({ error: 'Invalid media path.' });
      return;
    }

    try {
      await fs.promises.unlink(targetFile);
      res.json({ deleted: true });
    } catch (err) {
      if ((err as NodeJS.ErrnoException)?.code === 'ENOENT') {
        res.json({ deleted: true });
        return;
      }
      res.status(500).json({ error: 'Unable to delete photograph.' });
    }
  });

  // Server-side password hashing (requires valid Firebase ID token)
  app.post('/api/cards/hash-password', standardLimiter, async (req, res) => {
    const decoded = await verifyBearerToken(req);
    if (!decoded) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (password.length < 4 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 4 and 128 characters.' });
      return;
    }

    try {
      const passwordHash = await hashPasswordScrypt(password);
      res.json({ passwordHash });
    } catch {
      res.status(500).json({ error: 'Unable to process password securely.' });
    }
  });

  // Server-side rate-limited password verification for locked public cards
  app.post('/api/cards/verify-password', passwordVerifyLimiter, async (req, res) => {
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const passwordHash = typeof req.body?.passwordHash === 'string' ? req.body.passwordHash : '';

    if (!password || password.length > 128 || !passwordHash || passwordHash.length > 256) {
      res.status(400).json({ valid: false, error: 'Invalid credentials payload.' });
      return;
    }

    const valid = await verifyPasswordScrypt(password, passwordHash);
    if (!valid) {
      res.status(403).json({ valid: false, error: 'Incorrect passcode.' });
      return;
    }

    res.json({ valid: true });
  });

  // Server-side Admin role verification endpoint (cryptographically verifies Firebase ID token)
  app.post('/api/admin/verify', standardLimiter, async (req, res) => {
    const decoded = await verifyBearerToken(req);
    if (!decoded) {
      res.status(401).json({ isAdmin: false, error: 'Invalid or missing auth token.' });
      return;
    }

    const tokenEmail = (decoded.email || '').toLowerCase();
    const isAdmin = Boolean(decoded.email_verified) && tokenEmail === ADMIN_EMAIL;

    if (!isAdmin) {
      res.status(403).json({
        isAdmin: false,
        error: 'Verified administrator credentials are required.',
      });
      return;
    }

    res.json({
      isAdmin: true,
      uid: decoded.uid,
      email: decoded.email,
      verifiedAt: new Date().toISOString(),
    });
  });

  // Unknown API routes return JSON 404 before SPA fallback
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Global API error handler
  app.use('/api', (err: Error & { status?: number; type?: string }, _req: Request, res: Response, _next: NextFunction) => {
    if (err.type === 'entity.too.large' || err.status === 413) {
      res.status(413).json({ error: 'Uploaded payload is too large.' });
      return;
    }
    console.error('API Error:', err.message);
    res.status(500).json({ error: 'Internal server error.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexHtmlPath = path.join(distDir, 'index.html');
    app.use(
      express.static(distDir, {
        index: false,
        maxAge: '7d',
      }),
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(indexHtmlPath);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`WishCraft server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
