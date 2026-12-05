/**
 * AMS giả lập (T23) cho test API, Playwright và chạy thử ở máy dev — mô phỏng đúng các endpoint phần mềm gọi
 * (docs/SSO-Integration-Guide.md; tham khảo mock AMS của Meeting_Room):
 *
 *   GET  /Api/Sso/Authorize?client_id&redirect_uri&state&response_type=code
 *        Kiểm client_id/redirect_uri khớp CHÍNH XÁC (không phân biệt hoa thường) như AMS thật — lệch → trang lỗi.
 *        Chưa có phiên AMS → trang chọn người dùng mẫu; `&as=<OPER_ID>` chọn thẳng (test tự động). Chọn xong ghi cookie
 *        fake_ams_sid (như cookie phiên của AMS) → lần Authorize sau cấp code ngay, không hỏi lại.
 *   POST /Api/Sso/Token        {grant_type, code, client_id, redirect_uri} — JSON hoặc form; code dùng một lần, hạn 2 phút
 *   GET  /Api/Sso/UserInfo     Bearer
 *   GET  /Api/Sso/Logout?client_id   xóa phiên → 302 về địa chỉ đăng xuất đã đăng ký (không nhận redirect_uri)
 *   POST /Api/Systems/Operators_Search {I_KEY}  Bearer — envelope {O_RESULT, O_MESSAGE, O_DATATABLE}; token hết hạn → -2
 *   GET  /health
 */
import { randomBytes } from 'node:crypto';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';

export interface FakeAmsUser {
  OPER_ID: number;
  OPER_NAME: string;
  USERNAME: string;
  EMAIL: string;
  EMPLOYEE_CODE: string;
  POS_NAME: string;
  DEPT_NAME: string;
  STAT_ID: 'ENABLE' | 'DISABLE';
}

/** Người dùng mẫu (email miền .test — không có thật). */
export const FAKE_AMS_USERS: FakeAmsUser[] = [
  { OPER_ID: 101, OPER_NAME: 'Nguyễn Văn Quản Trị', USERNAME: 'quantri', EMAIL: 'quantri@ams.test', EMPLOYEE_CODE: 'ACT001', POS_NAME: 'Trưởng phòng', DEPT_NAME: 'Phòng Công nghệ thông tin', STAT_ID: 'ENABLE' },
  { OPER_ID: 102, OPER_NAME: 'Trần Thị Kế Hoạch', USERNAME: 'kehoach', EMAIL: 'kehoach@ams.test', EMPLOYEE_CODE: 'ACT002', POS_NAME: 'Chuyên viên', DEPT_NAME: 'Phòng Kế hoạch', STAT_ID: 'ENABLE' },
  { OPER_ID: 103, OPER_NAME: 'Lê Văn Kỹ Thuật', USERNAME: 'kythuat.ams', EMAIL: 'kythuat@ams.test', EMPLOYEE_CODE: 'ACT003', POS_NAME: 'Kỹ sư', DEPT_NAME: 'Phòng Kỹ thuật', STAT_ID: 'ENABLE' },
  { OPER_ID: 104, OPER_NAME: 'Phạm Thị Nhân Viên', USERNAME: 'nhanvien.moi', EMAIL: '', EMPLOYEE_CODE: 'ACT004', POS_NAME: 'Nhân viên', DEPT_NAME: 'Phòng Kế hoạch', STAT_ID: 'ENABLE' },
  { OPER_ID: 105, OPER_NAME: 'Hoàng Văn Nghỉ Việc', USERNAME: 'nghiviec', EMAIL: 'nghiviec@ams.test', EMPLOYEE_CODE: 'ACT005', POS_NAME: 'Nhân viên', DEPT_NAME: 'Phòng Kỹ thuật', STAT_ID: 'DISABLE' },
  { OPER_ID: 106, OPER_NAME: 'Đỗ Thị Chờ Gắn', USERNAME: 'chogan', EMAIL: 'chogan@ams.test', EMPLOYEE_CODE: 'ACT006', POS_NAME: 'Kế toán viên', DEPT_NAME: 'Phòng Tài chính kế toán', STAT_ID: 'ENABLE' },
];

export interface FakeAmsOptions {
  port?: number;
  host?: string;
  /** client_id đã đăng ký; bỏ trống = nhận mọi client_id */
  clientId?: string;
  /** redirect_uri đã đăng ký (khớp chính xác, không phân biệt hoa thường); bỏ trống = nhận mọi giá trị */
  redirectUri?: string;
  /** LOGOUT_REDIRECT_URI đã đăng ký; bỏ trống → trang "Đã đăng xuất" */
  logoutRedirect?: string;
  users?: FakeAmsUser[];
  tokenTtlSec?: number;
}

export interface FakeAms {
  /** Địa chỉ gốc API, có '/' cuối — đặt vào AMS_API_URL */
  url: string;
  port: number;
  users: FakeAmsUser[];
  /** Mô phỏng AMS không nhận token SSO ở Systems/* (O_RESULT = -1) */
  rejectSystems: boolean;
  /** Số lần gọi Operators_Search và khóa tìm gần nhất (kiểm máy chủ tìm lại khi thêm người dùng) */
  searchCalls: number;
  lastSearchKey: string | null;
  /** Làm mọi access token đã cấp hết hạn */
  expireTokens(): void;
  close(): Promise<void>;
}

const SESSION_COOKIE = 'fake_ams_sid';
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const rnd = () => randomBytes(24).toString('base64url');
const esc = (s: string) => s.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);

function send(res: ServerResponse, status: number, body: unknown, headers: Record<string, string> = {}) {
  const text = typeof body === 'string';
  res.writeHead(status, { 'Content-Type': text ? 'text/html; charset=utf-8' : 'application/json; charset=utf-8', ...headers });
  res.end(text ? body : JSON.stringify(body));
}

async function readBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return {};
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return Object.fromEntries(new URLSearchParams(raw));
  }
}

function readCookie(req: IncomingMessage, name: string): string | undefined {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return undefined;
}

const page = (title: string, body: string) =>
  `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>AMS giả lập — ${esc(title)}</title>
<style>body{font-family:Segoe UI,Roboto,sans-serif;margin:32px;color:#1f2937}table{border-collapse:collapse}
td,th{border:1px solid #d1d5db;padding:6px 10px;text-align:left}th{background:#f3f4f6}a{color:#1d4ed8;font-weight:600}</style></head>
<body><h2>${esc(title)}</h2>${body}</body></html>`;

export async function startFakeAms(opts: FakeAmsOptions = {}): Promise<FakeAms> {
  const users = opts.users ?? FAKE_AMS_USERS;
  const ttl = opts.tokenTtlSec ?? 1800;
  const sessions = new Map<string, number>();
  const codes = new Map<string, { operId: number; redirectUri: string; exp: number }>();
  const tokens = new Map<string, { operId: number; exp: number }>();
  const now = () => Math.floor(Date.now() / 1000);
  const byId = (id: string | number | undefined | null) => users.find((u) => String(u.OPER_ID) === String(id ?? ''));
  const bearer = (req: IncomingMessage) => {
    const h = req.headers.authorization ?? '';
    const hit = tokens.get(h.startsWith('Bearer ') ? h.slice(7) : '');
    return hit && hit.exp > now() ? hit.operId : null;
  };
  const clientOk = (id: string | null) => !opts.clientId || id === opts.clientId;
  const redirectOk = (uri: string | null) => !!uri && (!opts.redirectUri || uri.toLowerCase() === opts.redirectUri.toLowerCase());

  const state: FakeAms = {
    url: '',
    port: 0,
    users,
    rejectSystems: false,
    searchCalls: 0,
    lastSearchKey: null,
    expireTokens: () => {
      for (const t of tokens.values()) t.exp = 0;
    },
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };

  const server: Server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', 'http://localhost');
      const path = url.pathname.replace(/\/+$/, '');
      const method = req.method ?? 'GET';

      if (path === '/health') return send(res, 200, { status: 'ok' });

      if (method === 'GET' && path === '/Api/Sso/Authorize') {
        const redirectUri = url.searchParams.get('redirect_uri');
        if (!clientOk(url.searchParams.get('client_id')) || !redirectOk(redirectUri))
          return send(res, 400, page('Lỗi SSO', '<p>client_id hoặc redirect_uri không hợp lệ.</p>'));
        const as = url.searchParams.get('as');
        const sid = readCookie(req, SESSION_COOKIE);
        const sessionOper = sid ? sessions.get(sid) : undefined;
        const operId = as ?? (sessionOper === undefined ? null : String(sessionOper));
        if (!operId) {
          const rows = users
            .map((u) => {
              const link = new URLSearchParams(url.searchParams);
              link.set('as', String(u.OPER_ID));
              return `<tr><td><a href="/Api/Sso/Authorize?${esc(link.toString())}">${esc(u.OPER_NAME)}</a></td><td>${esc(u.EMPLOYEE_CODE)}</td><td>${esc(u.DEPT_NAME)}</td><td>${u.STAT_ID}</td></tr>`;
            })
            .join('');
          return send(res, 200, page('Đăng nhập AMS (giả lập)', `<p>Chọn người dùng mẫu:</p><table><tr><th>Họ tên</th><th>Mã NV</th><th>Phòng ban</th><th>Trạng thái</th></tr>${rows}</table>`));
        }
        const user = byId(operId);
        if (!user) return send(res, 400, page('Lỗi SSO', '<p>Không có người dùng này.</p>'));
        if (user.STAT_ID !== 'ENABLE') return send(res, 403, page('Lỗi SSO', '<p>Tài khoản AMS đã bị khóa.</p>'));
        const code = rnd();
        codes.set(code, { operId: user.OPER_ID, redirectUri: redirectUri!, exp: now() + 120 });
        const target = new URL(redirectUri!);
        target.searchParams.set('code', code);
        target.searchParams.set('state', url.searchParams.get('state') ?? '');
        const headers: Record<string, string> = { Location: target.toString() };
        if (as) {
          if (sid) sessions.delete(sid);
          const newSid = rnd();
          sessions.set(newSid, user.OPER_ID);
          headers['Set-Cookie'] = `${SESSION_COOKIE}=${newSid}; Path=/; HttpOnly; SameSite=Lax`;
        }
        return send(res, 302, '', headers);
      }

      if (method === 'POST' && path === '/Api/Sso/Token') {
        const body = await readBody(req);
        const code = String(body.code ?? '');
        const hit = codes.get(code);
        codes.delete(code);
        if (body.grant_type !== 'authorization_code' || !hit || hit.exp < now() || !clientOk(String(body.client_id ?? '')))
          return send(res, 400, { error: 'invalid_grant' });
        if (String(body.redirect_uri ?? '').toLowerCase() !== hit.redirectUri.toLowerCase()) return send(res, 400, { error: 'invalid_grant', error_description: 'redirect_uri mismatch' });
        const access = rnd();
        tokens.set(access, { operId: hit.operId, exp: now() + ttl });
        return send(res, 200, { access_token: access, refresh_token: rnd(), token_type: 'Bearer', expires_in: ttl });
      }

      if (method === 'GET' && path === '/Api/Sso/UserInfo') {
        const user = byId(bearer(req));
        if (!user) return send(res, 401, { error: 'invalid_token' });
        return send(res, 200, {
          id: String(user.OPER_ID),
          sub: String(user.OPER_ID),
          name: user.OPER_NAME,
          username: user.USERNAME,
          employeeCode: user.EMPLOYEE_CODE,
          email: user.EMAIL,
          roles: [],
          departmentId: '1',
          departmentName: user.DEPT_NAME,
          departmentFullName: user.DEPT_NAME,
          departmentGroup: '',
          position: user.POS_NAME,
        });
      }

      if (method === 'GET' && path === '/Api/Sso/Logout') {
        if (!url.searchParams.get('client_id')) return send(res, 400, page('Lỗi SSO', '<p>Thiếu client_id.</p>'));
        const sid = readCookie(req, SESSION_COOKIE);
        if (sid) sessions.delete(sid);
        const clear = `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
        if (!opts.logoutRedirect) return send(res, 200, page('Đã đăng xuất', '<p>Bạn đã đăng xuất khỏi AMS (giả lập).</p>'), { 'Set-Cookie': clear });
        return send(res, 302, '', { Location: opts.logoutRedirect, 'Set-Cookie': clear });
      }

      if (method === 'POST' && path === '/Api/Systems/Operators_Search') {
        const body = await readBody(req);
        state.searchCalls++;
        state.lastSearchKey = String(body.I_KEY ?? '');
        if (!bearer(req)) return send(res, 200, { O_RESULT: -2, O_MESSAGE: 'Phiên đăng nhập đã hết hạn' });
        if (state.rejectSystems) return send(res, 200, { O_RESULT: -1, O_MESSAGE: 'Không có quyền truy cập chức năng này' });
        const key = fold(state.lastSearchKey.trim());
        const rows =
          key.length < 3
            ? []
            : users
                .filter((u) => [u.OPER_NAME, u.EMPLOYEE_CODE, u.EMAIL, u.USERNAME, u.DEPT_NAME].some((v) => fold(v).includes(key)))
                .map((u) => ({ OPER_ID: u.OPER_ID, OPER_NAME: u.OPER_NAME, USERNAME: u.USERNAME, EMPLOYEE_CODE: u.EMPLOYEE_CODE, EMAIL: u.EMAIL, POS_NAME: u.POS_NAME, DEPT_NAME: u.DEPT_NAME, MOBILE: '', STAT_ID: u.STAT_ID }));
        return send(res, 200, { O_RESULT: 1, O_MESSAGE: 'Thành công', O_DATATABLE: rows, O_CUSTOMS: {} });
      }

      send(res, 404, { error: 'not_found', path });
    } catch (e) {
      send(res, 500, { error: (e as Error).message });
    }
  });

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(opts.port ?? 0, opts.host ?? '127.0.0.1', () => resolve());
  });
  const port = (server.address() as AddressInfo).port;
  state.port = port;
  state.url = `http://${opts.host === '0.0.0.0' ? 'localhost' : (opts.host ?? '127.0.0.1')}:${port}/Api/`;
  return state;
}
