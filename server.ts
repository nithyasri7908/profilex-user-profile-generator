import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import express, {type NextFunction, type Request, type Response} from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MAX_NAME_LENGTH = 120;
const MAX_BIO_LENGTH = 300;
const MAX_URL_LENGTH = 2048;
const ALLOWED_THEMES = new Set(['blue', 'purple', 'dark', 'minimal']);

interface ValidationResult {
  valid: boolean;
  error?: string;
}

function validateHttpsUrl(rawUrl: string): ValidationResult {
  if (!rawUrl.startsWith('https://')) {
    return {valid: false, error: 'Profile image URL must start with https://'};
  }
  if (rawUrl.length > MAX_URL_LENGTH) {
    return {
      valid: false,
      error: 'Profile image URL is too long (maximum 2048 characters).',
    };
  }
  if (/\s/.test(rawUrl)) {
    return {valid: false, error: 'Profile image URL must not contain spaces.'};
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return {valid: false, error: 'Profile image URL is malformed.'};
  }

  if (parsed.protocol !== 'https:' || !parsed.host) {
    return {
      valid: false,
      error: 'Profile image URL must be a valid https:// address.',
    };
  }

  const hostname = parsed.hostname;
  if (!hostname || (!hostname.includes('.') && hostname !== 'localhost')) {
    return {
      valid: false,
      error: 'Profile image URL must include a valid domain name.',
    };
  }

  return {valid: true};
}

function sendError(
  res: Response,
  message: string,
  field?: string,
  statusCode = 400,
) {
  const payload: {status: string; error: string; field?: string} = {
    status: 'error',
    error: message,
  };
  if (field) {
    payload.field = field;
  }
  return res.status(statusCode).json(payload);
}

async function startServer() {
  const app = express();

  app.use(express.json({limit: '32kb'}));

  // Handle malformed JSON request bodies cleanly with HTTP 400 JSON
  app.use((err: Error, _req: Request, res: Response, next: NextFunction) => {
    if (err instanceof SyntaxError && 'body' in err) {
      return sendError(
        res,
        'Request body must be a valid JSON object.',
        'body',
        400,
      );
    }
    return next(err);
  });

  app.get('/health', (_req: Request, res: Response) => {
    return res.status(200).json({
      status: 'healthy',
      service: 'PROFILEX API',
      timestamp: new Date().toISOString(),
    });
  });

  app.post('/profile', (req: Request, res: Response) => {
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return sendError(
        res,
        'Request body must be a valid JSON object.',
        'body',
        400,
      );
    }

    const record = body as Record<string, unknown>;
    const rawName = record.name;
    const rawBio = record.bio;
    const rawImageUrl = record.image_url;
    const rawTheme = record.theme;

    if (typeof rawName !== 'string' || rawName.trim().length === 0) {
      return sendError(
        res,
        'Full Name is required and cannot be empty or whitespace.',
        'name',
        400,
      );
    }
    const name = rawName.trim();
    if (name.length > MAX_NAME_LENGTH) {
      return sendError(
        res,
        `Full Name must not exceed ${MAX_NAME_LENGTH} characters.`,
        'name',
        400,
      );
    }

    if (typeof rawBio !== 'string' || rawBio.trim().length === 0) {
      return sendError(
        res,
        'Bio is required and cannot be empty or whitespace.',
        'bio',
        400,
      );
    }
    const bio = rawBio.trim();
    if (bio.length > MAX_BIO_LENGTH) {
      return sendError(
        res,
        `Bio must not exceed ${MAX_BIO_LENGTH} characters (received ${bio.length}).`,
        'bio',
        400,
      );
    }

    if (typeof rawImageUrl !== 'string' || rawImageUrl.trim().length === 0) {
      return sendError(
        res,
        'Profile Image URL is required and cannot be empty or whitespace.',
        'image_url',
        400,
      );
    }
    const imageUrl = rawImageUrl.trim();
    const urlCheck = validateHttpsUrl(imageUrl);
    if (!urlCheck.valid) {
      return sendError(
        res,
        urlCheck.error || 'Invalid Profile Image URL.',
        'image_url',
        400,
      );
    }

    let theme = 'blue';
    if (rawTheme !== undefined && rawTheme !== null) {
      if (
        typeof rawTheme !== 'string' ||
        !ALLOWED_THEMES.has(rawTheme.trim().toLowerCase())
      ) {
        return sendError(
          res,
          'Card theme must be one of: blue, purple, dark, minimal.',
          'theme',
          400,
        );
      }
      theme = rawTheme.trim().toLowerCase();
    }

    const profile = {
      id: crypto.randomUUID(),
      name,
      bio,
      image_url: imageUrl,
      theme,
      bio_length: bio.length,
      created_at: new Date().toISOString(),
    };

    return res.status(200).json({
      status: 'success',
      message: 'Profile card generated successfully.',
      profile,
    });
  });

  app.all('/profile', (_req: Request, res: Response) => {
    return sendError(
      res,
      'HTTP method not allowed for this endpoint.',
      undefined,
      405,
    );
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Unhandled Express error:', err);
    return sendError(res, 'An unexpected server error occurred.', undefined, 500);
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PROFILEX server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
