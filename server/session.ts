import crypto from 'node:crypto';
import type express from 'express';

const SESSION_COOKIE_NAME = 'yaguttara_sid';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

export interface VerifiedSession {
  sid: string;
  fanId: number;
  iat: number;
}

function signPayload(payloadB64: string): string {
  return crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');
}

export function createSignedSessionToken(fanId: number): string {
  const payload = {
    sid: crypto.randomBytes(16).toString('hex'),
    fanId,
    iat: Date.now(),
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url',
  );
  const sig = signPayload(payloadB64);
  return `${payloadB64}.${sig}`;
}

export function verifySignedSessionToken(
  token: string | undefined,
): VerifiedSession | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [payloadB64, providedSig] = parts;
  if (!payloadB64 || !providedSig) return null;

  const expectedSig = signPayload(payloadB64);
  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');

  if (providedBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null;

  try {
    const raw = Buffer.from(payloadB64, 'base64url').toString('utf8');
    const parsed = JSON.parse(raw) as Partial<VerifiedSession>;
    if (
      typeof parsed.sid !== 'string' ||
      parsed.sid.length < 16 ||
      typeof parsed.fanId !== 'number' ||
      !Number.isInteger(parsed.fanId) ||
      parsed.fanId <= 0 ||
      typeof parsed.iat !== 'number'
    ) {
      return null;
    }

    if (Date.now() - parsed.iat > SESSION_TTL_MS || parsed.iat > Date.now() + 60_000) {
      return null;
    }

    return {
      sid: parsed.sid,
      fanId: parsed.fanId,
      iat: parsed.iat,
    };
  } catch {
    return null;
  }
}

function parseCookieValue(
  cookieHeader: string | undefined,
  cookieName: string,
): string | undefined {
  if (!cookieHeader) return undefined;
  const segments = cookieHeader.split(';');
  for (const segment of segments) {
    const eqIndex = segment.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = segment.slice(0, eqIndex).trim();
    if (key === cookieName) {
      return decodeURIComponent(segment.slice(eqIndex + 1).trim());
    }
  }
  return undefined;
}

export function getSessionFromRequest(
  req: express.Request,
): VerifiedSession | null {
  const token = parseCookieValue(req.headers.cookie, SESSION_COOKIE_NAME);
  return verifySignedSessionToken(token);
}

function isHttpsRequest(req: express.Request): boolean {
  if (req.secure) return true;
  const forwarded = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  return forwarded.split(',').some((proto) => proto.trim() === 'https');
}

export function setSessionCookie(
  req: express.Request,
  res: express.Response,
  fanId: number,
): void {
  const token = createSignedSessionToken(fanId);
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
  const base = `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAgeSec}; HttpOnly`;
  if (isHttpsRequest(req)) {
    res.setHeader(
      'Set-Cookie',
      `${base}; Secure; SameSite=None; Partitioned`,
    );
  } else {
    res.setHeader('Set-Cookie', `${base}; SameSite=Lax`);
  }
}

export function clearSessionCookie(
  req: express.Request,
  res: express.Response,
): void {
  const base = `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly`;
  if (isHttpsRequest(req)) {
    res.setHeader(
      'Set-Cookie',
      `${base}; Secure; SameSite=None; Partitioned`,
    );
  } else {
    res.setHeader('Set-Cookie', `${base}; SameSite=Lax`);
  }
}

function extractHost(hostHeader: unknown): string {
  const raw = String(hostHeader || '').split(',')[0]?.trim().toLowerCase() ?? '';
  return raw;
}

export function verifyMutationCsrf(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction,
): void {
  const requestedWith = String(req.headers['x-requested-with'] || '');
  const originHeader = req.headers.origin;
  const expectedHost =
    extractHost(req.headers['x-forwarded-host']) || extractHost(req.headers.host);

  if (originHeader) {
    try {
      const originHost = new URL(String(originHeader)).host.toLowerCase();
      if (!expectedHost || originHost !== expectedHost) {
        res.status(403).json({
          ok: false,
          errorCode: 'CSRF_ORIGIN_MISMATCH',
          safeMessage: '허용되지 않은 출처에서의 요청입니다.',
        });
        return;
      }
    } catch {
      res.status(403).json({
        ok: false,
        errorCode: 'INVALID_ORIGIN',
        safeMessage: '유효하지 않은 요청 출처입니다.',
      });
      return;
    }
  }

  if (requestedWith !== 'XMLHttpRequest') {
    res.status(403).json({
      ok: false,
      errorCode: 'CSRF_HEADER_REQUIRED',
      safeMessage: '요청 검증 헤더가 누락되었습니다.',
    });
    return;
  }

  next();
}
