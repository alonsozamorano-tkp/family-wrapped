import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { jwtVerify, SignJWT } from 'jose';
import { members } from '@fw/db';
import type { Member } from '@fw/shared';
import { ApiError } from './api';

const MEMBER_COOKIE = 'fw_member';
const ADMIN_COOKIE = 'fw_admin';
// Los navegadores aceptan cookies de hasta 400 días. Además se renuevan solas con el uso (ver refreshIfOld),
// así que mientras alguien abra la app de vez en cuando, nunca tiene que volver a poner su PIN.
const MAX_AGE = 60 * 60 * 24 * 400;
const REFRESH_AFTER_S = 60 * 60 * 12; // renovar si la cookie tiene más de 12 horas

function secretKey() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error('SESSION_SECRET debe tener al menos 32 caracteres');
  return new TextEncoder().encode(s);
}

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: MAX_AGE,
  };
}

const sha256 = (s: string) => createHash('sha256').update(s).digest();

// ───────────── PIN ─────────────

export function hashPin(pin: string) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(pin, salt, 32).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

export function verifyPin(pin: string, stored: string) {
  const [alg, salt, hash] = stored.split('$');
  if (alg !== 'scrypt' || !salt || !hash) return false;
  const a = scryptSync(pin, salt, 32);
  const b = Buffer.from(hash, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

// ───────────── Sesión de integrante ─────────────

export async function startMemberSession(m: { id: number; sessionVersion: number }) {
  const token = await new SignJWT({ v: m.sessionVersion })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(String(m.id))
    .setIssuedAt()
    .setExpirationTime('400d')
    .sign(secretKey());
  (await cookies()).set(MEMBER_COOKIE, token, cookieOptions());
}

export async function endMemberSession() {
  (await cookies()).delete(MEMBER_COOKIE);
}

/** Renueva la cookie si es antigua. Solo funciona en rutas de la API (en páginas se ignora sin problema). */
async function refreshIfOld(iat: number | undefined, renew: () => Promise<void>) {
  if (iat && Date.now() / 1000 - iat < REFRESH_AFTER_S) return;
  try {
    await renew();
  } catch {
    /* en componentes de servidor no se pueden escribir cookies: se renovará en la próxima llamada a la API */
  }
}

/** Id del integrante según la cookie, sin consultar la BD (solo para el registro). */
export async function peekMemberId(): Promise<number | null> {
  try {
    const token = (await cookies()).get(MEMBER_COOKIE)?.value;
    if (!token) return null;
    const { payload } = await jwtVerify(token, secretKey());
    const id = Number(payload.sub);
    return Number.isInteger(id) ? id : null;
  } catch {
    return null;
  }
}

export async function getSessionMember(): Promise<Member | null> {
  const token = (await cookies()).get(MEMBER_COOKIE)?.value;
  if (!token) return null;
  let id: number;
  let version: unknown;
  let iat: number | undefined;
  try {
    const { payload } = await jwtVerify(token, secretKey());
    id = Number(payload.sub);
    version = payload.v;
    iat = typeof payload.iat === 'number' ? payload.iat : undefined;
  } catch {
    return null;
  }
  const m = await members.getAuth(id);
  if (!m || m.sessionVersion !== version) return null;
  await refreshIfOld(iat, () => startMemberSession(m));
  return { id: m.id, name: m.name, emoji: m.emoji, color: m.color, photoUrl: m.photoUrl };
}

export async function requireMember(): Promise<Member> {
  const m = await getSessionMember();
  if (!m) throw new ApiError(401, 'Tienes que entrar de nuevo');
  return m;
}

// ───────────── Sesión de admin ─────────────
// El token incluye una huella de ADMIN_PASSWORD: si cambias la clave, se cierran las sesiones.

function adminFingerprint() {
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw) throw new ApiError(500, 'Falta ADMIN_PASSWORD en las variables de entorno');
  return sha256(pw).toString('hex').slice(0, 16);
}

export function checkAdminPassword(password: string) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) throw new ApiError(500, 'Falta ADMIN_PASSWORD en las variables de entorno');
  return timingSafeEqual(sha256(password), sha256(expected));
}

export async function startAdminSession() {
  const token = await new SignJWT({ role: 'admin', fp: adminFingerprint() })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('400d')
    .sign(secretKey());
  (await cookies()).set(ADMIN_COOKIE, token, cookieOptions());
}

export async function endAdminSession() {
  (await cookies()).delete(ADMIN_COOKIE);
}

export async function isAdmin(): Promise<boolean> {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, secretKey());
    const ok = payload.role === 'admin' && payload.fp === adminFingerprint();
    if (ok) await refreshIfOld(typeof payload.iat === 'number' ? payload.iat : undefined, startAdminSession);
    return ok;
  } catch {
    return false;
  }
}

export async function requireAdmin() {
  if (!(await isAdmin())) throw new ApiError(401, 'Solo el admin puede hacer esto');
}
