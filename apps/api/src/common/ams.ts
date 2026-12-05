/**
 * Tích hợp AMS (T23) — nơi DUY NHẤT gọi AMS:
 *  - SSO kiểu OAuth2 authorization code: `Sso/Authorize` · `Sso/Token` (body JSON, AMS không cấp client secret) ·
 *    `Sso/UserInfo` (Bearer) · `Sso/Logout?client_id` (chỉ client_id) — docs/SSO-Integration-Guide.md;
 *  - tìm người dùng `Systems/Operators_Search {I_KEY}` bằng token SSO của chính quản trị (AMS không có khóa dịch vụ cho
 *    `Systems/*`). Envelope `{O_RESULT, O_MESSAGE, O_DATATABLE}`: 1 = thành công, -2…-5 = phiên AMS hết hạn.
 * Đọc biến môi trường lúc gọi (như phần còn lại của API). KHÔNG bao giờ ghi log token, code hay thân request.
 */
import { Injectable, Logger } from '@nestjs/common';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

export const AMS_DEFAULT_API_URL = 'https://ams.vienthongact.vn/Api/';
const TIMEOUT_MS = 10_000;

export type AmsErrorKind = 'SESSION_EXPIRED' | 'UNAVAILABLE' | 'REJECTED';

/** Lỗi khi gọi AMS — tách loại để nơi gọi quyết định (đăng nhập lại / báo AMS lỗi / không thử lại). */
export class AmsError extends Error {
  constructor(
    readonly kind: AmsErrorKind,
    message: string,
  ) {
    super(message);
    this.name = 'AmsError';
  }
}

export interface AmsTokens {
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
}

/** Phản hồi `Sso/UserInfo` (theo client đang chạy thật của TIMS: id = OPER_ID, sub = id). */
export interface AmsUserInfo {
  id?: string | number;
  sub?: string | number;
  name?: string;
  username?: string;
  employeeCode?: string;
  email?: string;
  departmentName?: string;
  position?: string;
}

/** Dòng `Systems/Operators_Search` (AMS web đọc OPER_ID, OPER_NAME, USERNAME, EMPLOYEE_CODE, POS_NAME, DEPT_NAME). */
export interface AmsOperator {
  OPER_ID: string | number;
  OPER_NAME?: string | null;
  USERNAME?: string | null;
  EMPLOYEE_CODE?: string | null;
  EMAIL?: string | null;
  POS_NAME?: string | null;
  DEPT_NAME?: string | null;
  STAT_ID?: string | null;
}

interface AmsEnvelope<T> {
  O_RESULT?: number;
  O_MESSAGE?: string;
  O_DATATABLE?: T[];
}

/** Cấu hình SSO. Bật khi có `SSO_CLIENT_ID` và địa chỉ callback (`SSO_REDIRECT_URI` hoặc `PUBLIC_APP_URL`). */
export function amsConfig() {
  const clientId = (process.env.SSO_CLIENT_ID ?? '').trim();
  const rawBase = (process.env.AMS_API_URL ?? '').trim() || AMS_DEFAULT_API_URL;
  const apiUrl = rawBase.endsWith('/') ? rawBase : rawBase + '/';
  const publicUrl = (process.env.PUBLIC_APP_URL ?? '').trim().replace(/\/+$/, '');
  const redirectUri = (process.env.SSO_REDIRECT_URI ?? '').trim() || (publicUrl ? publicUrl + '/api/auth/sso/callback' : '');
  return { clientId, apiUrl, redirectUri, enabled: !!clientId && !!redirectUri };
}

/** Đăng nhập bằng mật khẩu (tài khoản kiểu 'password') — mặc định bật; `PASSWORD_LOGIN_ENABLED=false` để tắt. */
export const passwordLoginEnabled = () => (process.env.PASSWORD_LOGIN_ENABLED ?? '').trim().toLowerCase() !== 'false';

/* ───────────── Mã hóa token AMS lưu trong phiên (AES-256-GCM, AAD = token_hash của phiên) ───────────── */

/** `SSO_TOKEN_KEY` = 32 byte dạng base64 (`openssl rand -base64 32`). Thiếu/sai độ dài → null (không lưu token). */
export function tokenKey(): Buffer | null {
  const raw = (process.env.SSO_TOKEN_KEY ?? '').trim();
  if (!raw) return null;
  const key = Buffer.from(raw, 'base64');
  return key.length === 32 ? key : null;
}

export function sealToken(plain: string, aad: string, key: Buffer | null = tokenKey()): string | null {
  if (!key) return null;
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(aad, 'utf8'));
  const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return ['v1', iv.toString('base64url'), cipher.getAuthTag().toString('base64url'), data.toString('base64url')].join('.');
}

export function openToken(sealed: string, aad: string, key: Buffer | null = tokenKey()): string | null {
  if (!key) return null;
  const [version, iv, tag, data] = sealed.split('.');
  if (version !== 'v1' || !iv || !tag || !data) return null;
  try {
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64url'));
    decipher.setAAD(Buffer.from(aad, 'utf8'));
    decipher.setAuthTag(Buffer.from(tag, 'base64url'));
    return Buffer.concat([decipher.update(Buffer.from(data, 'base64url')), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}

/** Hạn của access token: `expires_in` → `exp` của JWT → mặc định 30 phút. */
export function tokenExpiry(accessToken: string, expiresIn: number | undefined, now = Date.now()): Date {
  if (typeof expiresIn === 'number' && Number.isFinite(expiresIn) && expiresIn > 0) return new Date(now + expiresIn * 1000);
  try {
    const part = accessToken.split('.')[1];
    if (part) {
      const payload = JSON.parse(Buffer.from(part, 'base64url').toString('utf8')) as { exp?: unknown };
      if (typeof payload.exp === 'number' && payload.exp > 0) return new Date(payload.exp * 1000);
    }
  } catch {
    // token không phải JWT — dùng mặc định
  }
  return new Date(now + 30 * 60_000);
}

function assertOk(data: AmsEnvelope<unknown> | null | undefined) {
  if (!data || typeof data.O_RESULT !== 'number') throw new AmsError('REJECTED', 'Phản hồi AMS không đúng định dạng.');
  if (data.O_RESULT === 1) return;
  if (data.O_RESULT <= -2 && data.O_RESULT >= -5) throw new AmsError('SESSION_EXPIRED', data.O_MESSAGE || 'Phiên AMS đã hết hạn.');
  throw new AmsError('REJECTED', data.O_MESSAGE || `AMS trả O_RESULT=${data.O_RESULT}.`);
}

@Injectable()
export class AmsService {
  private readonly log = new Logger('AMS');

  config() {
    return amsConfig();
  }

  enabled() {
    return amsConfig().enabled;
  }

  /** `Sso/Authorize` — AMS kiểm client_id/redirect_uri khớp CHÍNH XÁC bảng ACT.SSO_CLIENT (lệch → trang lỗi của AMS). */
  authorizeUrl(state: string) {
    const c = amsConfig();
    const q = new URLSearchParams({ client_id: c.clientId, redirect_uri: c.redirectUri, state, response_type: 'code' });
    return `${c.apiUrl}Sso/Authorize?${q.toString()}`;
  }

  /** `Sso/Logout?client_id` — AMS xóa phiên của nó rồi tự chuyển về LOGOUT_REDIRECT_URI đã đăng ký. Không có client → null. */
  logoutUrl(): string | null {
    const c = amsConfig();
    return c.clientId ? `${c.apiUrl}Sso/Logout?${new URLSearchParams({ client_id: c.clientId }).toString()}` : null;
  }

  async exchangeCode(code: string): Promise<AmsTokens> {
    const c = amsConfig();
    const data = await this.request<AmsTokens>('Sso/Token', 'POST', {
      body: { grant_type: 'authorization_code', code, client_id: c.clientId, redirect_uri: c.redirectUri },
    });
    if (!data || typeof data.access_token !== 'string' || !data.access_token) throw new AmsError('REJECTED', 'AMS không trả access_token.');
    return data;
  }

  async userInfo(accessToken: string): Promise<AmsUserInfo & { amsId: string }> {
    const data = await this.request<AmsUserInfo>('Sso/UserInfo', 'GET', { token: accessToken });
    const id = data?.id ?? data?.sub;
    if (id === undefined || id === null || String(id).trim() === '') throw new AmsError('REJECTED', 'UserInfo của AMS thiếu id.');
    return { ...data, amsId: String(id).trim() };
  }

  /** I_KEY 3–100 ký tự; AMS khớp mã NV, họ tên, email, tên phòng ban. */
  async operatorsSearch(accessToken: string, key: string): Promise<AmsOperator[]> {
    const data = await this.request<AmsEnvelope<AmsOperator>>('Systems/Operators_Search', 'POST', { token: accessToken, body: { I_KEY: key } });
    assertOk(data);
    return Array.isArray(data.O_DATATABLE) ? data.O_DATATABLE.filter((r) => r && r.OPER_ID !== undefined && r.OPER_ID !== null) : [];
  }

  private async request<T>(path: string, method: 'GET' | 'POST', opts: { token?: string; body?: unknown } = {}): Promise<T> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
    if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
    let res: Response;
    try {
      res = await fetch(amsConfig().apiUrl + path, {
        method,
        headers,
        body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (e) {
      const reason = (e as Error)?.name === 'TimeoutError' ? 'quá thời gian chờ' : 'lỗi mạng';
      this.log.warn(`${path}: ${reason}`);
      throw new AmsError('UNAVAILABLE', `${path}: ${reason}`);
    }
    if (res.status === 401 || res.status === 403) throw new AmsError('SESSION_EXPIRED', `${path}: AMS từ chối (HTTP ${res.status})`);
    if (res.status >= 400 && res.status < 500) throw new AmsError('REJECTED', `${path}: HTTP ${res.status}`);
    if (!res.ok) {
      this.log.warn(`${path}: HTTP ${res.status}`);
      throw new AmsError('UNAVAILABLE', `${path}: HTTP ${res.status}`);
    }
    const text = await res.text();
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new AmsError('REJECTED', `${path}: phản hồi không phải JSON`);
    }
  }
}
