import argon2 from 'argon2';
import { randomBytes } from 'node:crypto';

/** Mật khẩu argon2id (như ACTES). Chính sách: ≥ 8 ký tự (PLAN §7.11, §13 #15). */
export const hashPassword = (plain: string) => argon2.hash(plain, { type: argon2.argon2id });
export const verifyPassword = (stored: string, plain: string) => argon2.verify(stored, plain).catch(() => false);
export const PASSWORD_MIN = 8;
export const passwordProblem = (p: unknown) =>
  typeof p !== 'string' || p.length < PASSWORD_MIN ? `Mật khẩu cần tối thiểu ${PASSWORD_MIN} ký tự.` : p.length > 200 ? 'Mật khẩu quá dài.' : null;

/** Mật khẩu tạm ngẫu nhiên (quản trị đặt lại / seed). */
export function tempPassword() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  const bytes = randomBytes(12);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}
