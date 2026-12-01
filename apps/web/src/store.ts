/**
 * Store zustand (PLAN §8.4): bootstrap, bundle theo gói, digest, phiên bản dữ liệu, hộp thoại, toast.
 * `act(fn)` = gọi API → gộp `recordPatch` → toast; 409 → hộp thoại tải lại. Từ bundle dựng lại mảng `items` kiểu v8
 * để các hàm hiển thị port từ v8 chạy không đổi.
 */
import { create } from 'zustand';
import type { ReactNode } from 'react';
import {
  Dataset,
  can as canFn,
  canSeeProject,
  type Action,
  type ActorPerms,
  type BootstrapResponse,
  type BundleResponse,
  type Digest,
  type ModuleKey,
  type RecordPatch,
  type Row,
} from '@goithau/shared';
import { ApiError, get, setPermVersionHandler, setUnauthorizedHandler } from './lib/api';

export interface Bundle {
  projectId: string;
  dataVersion: number;
  rows: Row[];
  lookups: Row[];
}

export type ToastKind = 'success' | 'info' | 'warning' | 'error';

interface State {
  status: 'loading' | 'login' | 'password' | 'ready';
  boot: Omit<BootstrapResponse, 'projects' | 'digests' | 'dataVersions'> | null;
  projects: Row[];
  digests: Record<string, Digest>;
  dataVersions: Record<string, number>;
  bundles: Record<string, Bundle>;
  /** Gói vừa được người khác cập nhật (dải "Dữ liệu vừa được cập nhật"). */
  updatedNotice: boolean;
  dialog: { key: number; node: ReactNode } | null;
  toastText: string;
  toastKey: number;
  /** Loại thông báo (message của antd). */
  toastKind: ToastKind;
  /** Số tệp đính kèm theo bản ghi (cột biểu tượng trong bảng). */
  fileCounts: Record<string, number>;
  /** Điều hướng (react-router) đăng ký bởi App — dùng ngoài component. */
  navigate?: (to: string) => void;
  loadFileCounts: (projectId: string) => Promise<void>;
  load: () => Promise<void>;
  loadBundle: (projectId: string, force?: boolean) => Promise<Bundle | null>;
  applyPatch: (patch?: RecordPatch) => void;
  openDialog: (node: ReactNode) => void;
  closeDialog: () => void;
  toast: (text: string, kind?: ToastKind) => void;
  checkVersions: () => Promise<void>;
  setStatus: (s: State['status']) => void;
}

const upsertRows = (list: Row[], rows: Row[], removeIds: string[] = []) => {
  const remove = new Set([...removeIds, ...rows.map((r) => r.id)]);
  // bản ghi vừa ghi chuyển xuống cuối như v8 (`[...db.items.filter(id≠), row]`)
  return [...list.filter((r) => !remove.has(r.id)), ...rows];
};

export const useStore = create<State>((set, getState) => ({
  status: 'loading',
  boot: null,
  projects: [],
  digests: {},
  dataVersions: {},
  bundles: {},
  updatedNotice: false,
  dialog: null,
  toastText: '',
  toastKey: 0,
  toastKind: 'info',
  fileCounts: {},

  loadFileCounts: async (projectId) => {
    const r = await get<{ files: { recordId: string }[] }>(`/files?projectId=${projectId}`).catch(() => null);
    if (!r) return;
    const counts: Record<string, number> = {};
    for (const f of r.files) counts[f.recordId] = (counts[f.recordId] ?? 0) + 1;
    set((s) => ({ fileCounts: { ...Object.fromEntries(Object.entries(s.fileCounts).filter(([id]) => !(id in counts))), ...counts } }));
  },

  setStatus: (status) => set({ status }),

  load: async () => {
    try {
      const b = await get<BootstrapResponse>('/bootstrap');
      const { projects, digests, dataVersions, ...boot } = b;
      set({ boot, projects, digests, dataVersions, status: 'ready' });
      // bỏ bundle của gói không còn quyền
      const keep = new Set(projects.map((p) => p.id));
      set((s) => ({ bundles: Object.fromEntries(Object.entries(s.bundles).filter(([id]) => keep.has(id))) }));
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) set({ status: 'login', boot: null });
      else if (e instanceof ApiError && e.code === 'MUST_CHANGE_PASSWORD') set({ status: 'password' });
      else throw e;
    }
  },

  loadBundle: async (projectId, force = false) => {
    const cur = getState().bundles[projectId];
    if (cur && !force && cur.dataVersion === getState().dataVersions[projectId]) return cur;
    try {
      const b = await get<BundleResponse>(`/projects/${projectId}/bundle`);
      const project = b.rows.find((r) => r.type === 'project');
      const bundle: Bundle = { projectId, dataVersion: b.dataVersion, rows: b.rows.filter((r) => r.type !== 'project'), lookups: b.lookups };
      set((s) => ({
        bundles: { ...s.bundles, [projectId]: bundle },
        digests: { ...s.digests, [projectId]: b.digest },
        dataVersions: { ...s.dataVersions, [projectId]: b.dataVersion },
        projects: project ? s.projects.map((p) => (p.id === projectId ? project : p)) : s.projects,
      }));
      return bundle;
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) return null;
      throw e;
    }
  },

  applyPatch: (patch) => {
    if (!patch) return;
    set((s) => {
      const bundles = { ...s.bundles };
      for (const [type, change] of Object.entries(patch.rows ?? {})) {
        const touched = new Set<string>([...change.upsert.map((r) => r.project!).filter(Boolean)]);
        if (!touched.size) for (const b of Object.values(bundles)) if (b.rows.some((r) => change.removeIds.includes(r.id))) touched.add(b.projectId);
        for (const pid of touched) {
          const b = bundles[pid];
          if (!b) continue;
          bundles[pid] = { ...b, rows: upsertRows(b.rows, change.upsert.filter((r) => r.project === pid), change.removeIds) };
          void type;
        }
      }
      let projects = s.projects;
      if (patch.projects) {
        const ups = patch.projects.upsert ?? [];
        const removed = new Set(patch.projects.removeIds ?? []);
        projects = [...projects.filter((p) => !removed.has(p.id) && !ups.some((u) => u.id === p.id)), ...ups];
        for (const id of removed) delete bundles[id];
      }
      const dataVersions = { ...s.dataVersions, ...(patch.dataVersions ?? {}) };
      for (const [pid, v] of Object.entries(patch.dataVersions ?? {})) if (bundles[pid]) bundles[pid] = { ...bundles[pid]!, dataVersion: v };
      return { bundles, projects, digests: { ...s.digests, ...(patch.digests ?? {}) }, dataVersions };
    });
  },

  openDialog: (node) => set((s) => ({ dialog: { key: (s.dialog?.key ?? 0) + 1, node } })),
  closeDialog: () => set({ dialog: null }),
  toast: (text, kind = 'info') => set((s) => ({ toastText: text, toastKey: s.toastKey + 1, toastKind: kind })),

  /** `/versions` khi quay lại cửa sổ và mỗi 60 giây: gói đổi → tải lại bundle, hiện dải thông báo; quyền đổi → bootstrap. */
  checkVersions: async () => {
    const s = getState();
    if (s.status !== 'ready' || !s.boot) return;
    const v = await get<{ serverToday: string; permVersion: number; projects: Record<string, number> }>('/versions').catch(() => null);
    if (!v) return;
    const ids = Object.keys(v.projects);
    const known = new Set(s.projects.map((p) => p.id));
    if (v.permVersion !== s.boot.permVersion || v.serverToday !== s.boot.serverToday || ids.length !== known.size || ids.some((id) => !known.has(id))) {
      await s.load();
      set({ updatedNotice: true });
      return;
    }
    let changed = false;
    for (const [id, dv] of Object.entries(v.projects))
      if (dv !== s.dataVersions[id]) {
        changed = true;
        set((st) => ({ dataVersions: { ...st.dataVersions, [id]: dv } }));
        if (getState().bundles[id]) await getState().loadBundle(id, true);
      }
    if (changed) {
      await getState().load();
      set({ updatedNotice: true });
    }
  },
}));

setUnauthorizedHandler(() => useStore.setState({ status: 'login', boot: null, bundles: {}, dialog: null }));
setPermVersionHandler((v) => {
  const s = useStore.getState();
  if (s.boot && v !== s.boot.permVersion) void s.load();
});

/* ───────── truy vấn dữ liệu ───────── */

export const actorOf = (s: Pick<State, 'boot'>): ActorPerms | null =>
  s.boot ? { isSystemAdmin: s.boot.user.isSystemAdmin, canCreateProject: s.boot.user.canCreateProject, permissions: s.boot.permissions } : null;

export function useCan() {
  const boot = useStore((s) => s.boot);
  const actor = actorOf({ boot });
  return (projectId: string | null | undefined, module: ModuleKey, action: Action) => canFn(actor, projectId, module, action);
}
export const canNow = (projectId: string | null | undefined, module: ModuleKey, action: Action) => canFn(actorOf(useStore.getState()), projectId, module, action);
export const seeNow = (projectId: string) => canSeeProject(actorOf(useStore.getState()), projectId);

/** Mảng items kiểu v8 của các gói (gói + bản ghi đã tải + tra cứu tối thiểu). */
export function itemsOf(state: Pick<State, 'projects' | 'bundles'>, projectIds?: string[]): Row[] {
  const ids = projectIds ?? state.projects.map((p) => p.id);
  const out: Row[] = [];
  const projects = state.projects;
  for (const p of projects) out.push(p);
  for (const id of ids) {
    const b = state.bundles[id];
    if (b) out.push(...b.rows, ...b.lookups);
  }
  return out;
}

export function useDataset(projectIds?: string[]): Dataset {
  const projects = useStore((s) => s.projects);
  const bundles = useStore((s) => s.bundles);
  const today = useStore((s) => s.boot?.serverToday ?? '');
  return new Dataset(itemsOf({ projects, bundles }, projectIds), today);
}

/** Gọi API ghi → gộp recordPatch → toast. Lỗi (kể cả 409) ném lại cho nơi gọi hiển thị trong hộp thoại như v8. */
export async function act<T extends { recordPatch?: RecordPatch; message?: string }>(fn: () => Promise<T>, okMessage = 'Đã lưu dữ liệu.'): Promise<T> {
  const r = await fn();
  useStore.getState().applyPatch(r.recordPatch);
  useStore.getState().toast(r.message ?? okMessage, 'success');
  return r;
}

/** Như act nhưng tự hiện lỗi bằng toast (thao tác không có biểu mẫu). */
export async function run<T extends { recordPatch?: RecordPatch; message?: string }>(fn: () => Promise<T>, okMessage?: string): Promise<T | null> {
  try {
    return await act(fn, okMessage);
  } catch (e) {
    useStore.getState().toast((e as Error).message, 'error');
    if (e instanceof ApiError && e.status === 409) void refreshAll();
    return null;
  }
}

export async function refreshAll() {
  const s = useStore.getState();
  await s.load();
  for (const id of Object.keys(useStore.getState().bundles)) await useStore.getState().loadBundle(id, true);
}
