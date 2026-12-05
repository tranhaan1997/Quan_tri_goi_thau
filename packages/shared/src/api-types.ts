/** Kiểu dữ liệu trao đổi API ↔ web (PLAN Phụ lục C). */
import type { Row } from './registry';
import type { Financial, Progress } from './calc';
import type { PermissionMap } from './access';

/** Một mục cảnh báo điều hành trong digest (đã gắn phân hệ để lọc theo quyền). */
export interface DigestAlert {
  id: string;
  type: string;
  module: string;
  title: string;
  due?: string;
  overdue: boolean;
  caption: string;
}

/** Giá trị tổng hợp theo gói (PLAN §6.5) — tính ở máy chủ bằng hàm shared, lọc theo quyền người xem. */
export interface Digest {
  projectId: string;
  today: string;
  dataVersion: number;
  progress: Progress | null;
  execution: [string, string] | null;
  legal: [string, string] | null;
  financial: Financial | null;
  alerts: DigestAlert[];
  gates: { current: number; outstanding: number } | null;
}

export interface RecordPatch {
  rows?: Record<string, { upsert: Row[]; removeIds: string[] }>;
  projects?: { upsert: Row[]; removeIds?: string[] };
  digests?: Record<string, Digest>;
  dataVersions?: Record<string, number>;
}

export interface UserLite {
  id: string;
  fullName: string;
}

export interface BootstrapResponse {
  success: true;
  user: {
    id: string;
    email: string;
    fullName: string;
    /** Kiểu tài khoản (T23): 'password' = đăng nhập mật khẩu nội bộ, 'sso' = đăng nhập qua AMS. */
    authSource: 'password' | 'sso';
    /** Mã nhân viên AMS (tài khoản SSO). */
    employeeCode: string | null;
    isSystemAdmin: boolean;
    canCreateProject: boolean;
    mustChangePassword: boolean;
  };
  serverToday: string;
  permVersion: number;
  permissions: PermissionMap;
  users: UserLite[];
  projects: Row[];
  digests: Record<string, Digest>;
  dataVersions: Record<string, number>;
  appVersion: string;
}

export interface BundleResponse {
  success: true;
  projectId: string;
  dataVersion: number;
  /** Bản ghi các phân hệ được Xem (dạng v8). */
  rows: Row[];
  /** Dữ liệu tra cứu tối thiểu của phân hệ không được Xem (LOOKUP_FIELDS). */
  lookups: Row[];
  digest: Digest;
}

export interface AuditRow {
  id: string;
  at: string;
  projectId: string | null;
  projectCode: string | null;
  module: string | null;
  action: string;
  detail: string;
  userName: string | null;
  recordId: string | null;
  before?: unknown;
  after?: unknown;
}
