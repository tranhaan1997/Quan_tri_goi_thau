/**
 * Phần siêu dữ liệu KHÔNG suy ra được từ v8 (PLAN §4.3): tên bảng/model, phân hệ phân quyền, trường cũ không tạo cột,
 * dữ liệu tra cứu tối thiểu, CHECK liên trường, chỉ mục duy nhất, quan hệ cha–con.
 * Sửa tệp này → `pnpm codegen` → migration mới (PLAN §5.6).
 */

/** 14 phân hệ phân quyền (PLAN §6.2). */
export const MODULES = [
  ['project', 'Thông tin gói'],
  ['gates', 'Điều kiện & chuyển giai đoạn'],
  ['docs', 'Pháp lý & hồ sơ'],
  ['raci', 'Phân công RACI'],
  ['organization', 'Sơ đồ tổ chức dự án'],
  ['resources', 'Nguồn lực'],
  ['tasks', 'Kế hoạch & tiến độ thi công'],
  ['coord', 'Phối hợp & vướng mắc'],
  ['catalogs', 'Danh mục & điều khoản'],
  ['quality', 'Chất lượng & an toàn'],
  ['close', 'Hoàn công & quyết toán'],
  ['finance', 'P&L & công nợ'],
  ['history', 'Nhật ký thay đổi'],
  ['members', 'Thành viên & phân quyền gói'],
] as const;
export type ModuleKey = (typeof MODULES)[number][0];
export const MODULE_KEYS = MODULES.map((m) => m[0]) as ModuleKey[];
export const MODULE_LABEL: Record<string, string> = Object.fromEntries(MODULES);
/** Thao tác hợp lệ theo phân hệ (PLAN §6.2). */
export const MODULE_ACTIONS: Record<ModuleKey, ('view' | 'edit' | 'delete' | 'advance')[]> = {
  project: ['view', 'edit', 'delete'],
  gates: ['view', 'edit', 'advance'],
  docs: ['view', 'edit', 'delete'],
  raci: ['view', 'edit', 'delete'],
  organization: ['view', 'edit', 'delete'],
  resources: ['view', 'edit', 'delete'],
  tasks: ['view', 'edit', 'delete'],
  coord: ['view', 'edit', 'delete'],
  catalogs: ['view', 'edit', 'delete'],
  quality: ['view', 'edit', 'delete'],
  close: ['view', 'edit', 'delete'],
  finance: ['view', 'edit', 'delete'],
  history: ['view'],
  members: ['view', 'edit'],
};

export interface TableDef {
  table: string;
  model: string;
  module: ModuleKey;
}

/** Loại v8 → bảng / model / phân hệ (Phụ lục E). */
export const TABLES: Record<string, TableDef> = {
  project: { table: 'bid_packages', model: 'BidPackage', module: 'project' },
  gates: { table: 'stage_gates', model: 'StageGate', module: 'gates' },
  docs: { table: 'legal_documents', model: 'LegalDocument', module: 'docs' },
  raci: { table: 'raci_tasks', model: 'RaciTask', module: 'raci' },
  raciFlow: { table: 'raci_flows', model: 'RaciFlow', module: 'raci' },
  raciResult: { table: 'raci_results', model: 'RaciResult', module: 'raci' },
  partners: { table: 'project_parties', model: 'ProjectParty', module: 'organization' },
  departments: { table: 'project_departments', model: 'ProjectDepartment', module: 'organization' },
  people: { table: 'project_people', model: 'ProjectPerson', module: 'organization' },
  diagramNode: { table: 'diagram_nodes', model: 'DiagramNode', module: 'organization' },
  diagramEdge: { table: 'diagram_edges', model: 'DiagramEdge', module: 'organization' },
  resources: { table: 'resources', model: 'Resource', module: 'resources' },
  resourceLog: { table: 'resource_commitments', model: 'ResourceCommitment', module: 'resources' },
  tasks: { table: 'construction_tasks', model: 'ConstructionTask', module: 'tasks' },
  phases: { table: 'task_phases', model: 'TaskPhase', module: 'tasks' },
  reports: { table: 'daily_reports', model: 'DailyReport', module: 'tasks' },
  norms: { table: 'productivity_norms', model: 'ProductivityNorm', module: 'tasks' },
  conditions: { table: 'site_conditions', model: 'SiteCondition', module: 'tasks' },
  coord: { table: 'coordination_items', model: 'CoordinationItem', module: 'coord' },
  materials: { table: 'materials', model: 'Material', module: 'catalogs' },
  equipment: { table: 'equipment', model: 'Equipment', module: 'catalogs' },
  protective: { table: 'protective_gear', model: 'ProtectiveGear', module: 'catalogs' },
  vendors: { table: 'vendors', model: 'Vendor', module: 'catalogs' },
  workitems: { table: 'work_items', model: 'WorkItem', module: 'catalogs' },
  terms: { table: 'contract_terms', model: 'ContractTerm', module: 'catalogs' },
  quality: { table: 'quality_checks', model: 'QualityCheck', module: 'quality' },
  close: { table: 'closeout_items', model: 'CloseoutItem', module: 'close' },
  changes: { table: 'contract_changes', model: 'ContractChange', module: 'finance' },
  revenue: { table: 'revenue_entries', model: 'RevenueEntry', module: 'finance' },
  cost: { table: 'cost_entries', model: 'CostEntry', module: 'finance' },
  invoice: { table: 'invoices', model: 'Invoice', module: 'finance' },
};

/** Phân hệ của một loại bản ghi. */
export const REGISTER_MODULE: Record<string, ModuleKey> = Object.fromEntries(
  Object.entries(TABLES).map(([type, t]) => [type, t.module]),
) as Record<string, ModuleKey>;

/** Trường dữ liệu cũ đã ẩn khỏi biểu mẫu v8 → KHÔNG tạo cột (PLAN §13 #6). Hàm tính giữ nhánh xử lý giá trị trống. */
export const LEGACY_FIELDS: Record<string, string[]> = {
  project: ['unit'],
  resources: ['ready', 'work', 'owner'],
  docs: ['owner'],
  tasks: ['owner', 'weight', 'plan', 'actual', 'status', 'start', 'due', 'done'],
};
export const isLegacy = (type: string, key: string) => (LEGACY_FIELDS[type] ?? []).includes(key);

/** Loại có mã duy nhất trong gói (cột code_norm + chỉ mục duy nhất). Điều khoản không áp dụng. */
export const CODE_UNIQUE_TYPES = ['tasks', 'materials', 'equipment', 'protective', 'vendors', 'workitems'];

/**
 * Loại không có trường `title` trong schema nhưng v8 lưu tiêu đề sinh (`linkedTitle`) cố định lúc ghi và `parseBackup` giữ lại
 * (PLAN §1.4.8, §13 #19) → thêm cột `title varchar(1000)` (quyết định kỹ thuật, ghi ở docs/TRIEN_KHAI.md).
 */
export const GENERATED_TITLE_TYPES = ['resourceLog', 'norms', 'phases', 'reports'];

/** Sổ con mở trong biểu mẫu cha (`relatedEditor` v8). */
export const CHILD_REGISTERS: Record<string, string[]> = { resources: ['resourceLog'], tasks: ['phases'], phases: ['reports'] };

/**
 * Dữ liệu tra cứu tối thiểu luôn trả kèm bundle (PLAN §6.3) để biểu mẫu và phép tính chạy đúng
 * dù người xem không có quyền phân hệ nguồn.
 */
export const LOOKUP_FIELDS: Record<string, string[]> = {
  people: ['title', 'fullName', 'kind', 'status', 'parentId'],
  workitems: ['code', 'title', 'unit', 'quantity', 'parentId'],
  partners: ['title'],
  departments: ['title', 'parentId'],
  docs: ['title', 'ref'],
  raci: ['title'],
  resources: ['title'],
};

/** Nhóm trường tài chính của gói (PLAN §6.4) — Xem/Sửa theo quyền `finance`. */
export const FINANCE_PROJECT_FIELDS = [
  'estimateStatus',
  'estimateGross',
  'bidStatus',
  'bidGross',
  'contractStatus',
  'contractGross',
  'contractVat',
  'contract',
  'budget',
  'remaining',
];

/** Trường `signed` lưu số nguyên nhỏ (dịch nhãn sơ đồ) — vẫn dùng numeric(18,0) để giữ đúng miền ±1e15 của v8. */
export const SIGNED_SMALL: string[] = [];

/** Miền số bổ sung (CHECK sinh; lớp bảo vệ thứ hai — thông điệp cho người dùng đến từ hàm shared). */
export const POSITIVE_FIELDS: Record<string, string[]> = {
  tasks: ['assigned'],
  resources: ['needed'],
  resourceLog: ['quantity'],
  phases: ['quantity'],
  norms: ['productivity'],
};
export const RANGE_FIELDS: Record<string, Record<string, [number, number]>> = {
  diagramNode: { x: [0, 2400], y: [0, 2400], width: [180, 1500], height: [80, 1800] },
  raciResult: { share: [0, 100] },
};

/** CHECK liên trường viết tay (PLAN §5.4c). Tên cột snake_case, đã đặt trong dấu ngoặc kép. */
export const CROSS_CHECKS: Record<string, { name: string; sql: string }[]> = {
  project: [
    ...['estimate', 'bid', 'contract'].map((k) => ({
      name: `${k}_status_gross`,
      sql: `("${k}_status" IS DISTINCT FROM 'Chưa có thông tin') = ("${k}_gross" IS NOT NULL)`,
    })),
    {
      name: 'contract_vat',
      sql: `"contract_vat" IS NULL OR ("contract_gross" IS NOT NULL AND "contract_vat" <= "contract_gross" AND "contract" = "contract_gross" - "contract_vat")`,
    },
    { name: 'start_due', sql: `"start" IS NULL OR "due" IS NULL OR "start" <= "due"` },
    { name: 'stage_range', sql: `"stage" BETWEEN 0 AND 6` },
  ],
  docs: [
    { name: 'bid_required', sql: `"kind" <> 'Hồ sơ thầu' OR ("bid_method" IS NOT NULL AND "bid_channel" IS NOT NULL AND "bid_step" IS NOT NULL)` },
    {
      name: 'bid_only',
      sql: `"kind" = 'Hồ sơ thầu' OR ("bid_method" IS NULL AND "bid_channel" IS NULL AND "direct_mode" IS NULL AND "bid_scenario" IS NULL AND "bid_step" IS NULL AND "bid_date" IS NULL AND "bid_date_basis" IS NULL AND "approval_date" IS NULL AND "bid_overrides" IS NULL)`,
    },
    { name: 'expiry_effective', sql: `"expiry" IS NULL OR "effective" IS NULL OR "expiry" >= "effective"` },
  ],
  people: [{ name: 'assigned_name', sql: `"status" <> 'Đã phân công' OR "full_name" IS NOT NULL` }],
  gates: [
    { name: 'na_reason', sql: `"status" <> 'Không áp dụng' OR "notes" IS NOT NULL` },
    { name: 'stage_range', sql: `"stage" BETWEEN 0 AND 5` },
  ],
  phases: [
    { name: 'done_status', sql: `("status" = 'Hoàn thành') = ("done" IS NOT NULL)` },
    { name: 'start_due', sql: `"start" <= "due"` },
    { name: 'done_start', sql: `"done" IS NULL OR "done" >= "start"` },
    { name: 'number_format', sql: `"number" ~ '^[1-9][0-9]{0,3}$'` },
  ],
  invoice: [
    { name: 'issued', sql: `"status" <> 'Đã xuất' OR ("date" IS NOT NULL AND "amount" + "vat" > 0)` },
    { name: 'paid', sql: `"paid" <= "amount" + "vat"` },
    { name: 'retained', sql: `"retained" <= "amount" + "vat" - "paid"` },
    { name: 'unissued', sql: `"status" = 'Đã xuất' OR ("paid" = 0 AND "retained" = 0)` },
  ],
  diagramNode: [{ name: 'one_source', sql: `num_nonnulls("partner_id", "department_id", "person_id") <= 1` }],
  diagramEdge: [{ name: 'distinct_nodes', sql: `"from_node_id" <> "to_node_id"` }],
  raciResult: [{ name: 'share_pool', sql: `"share" IS NULL OR ("pool" IS NOT NULL AND "period" IS NOT NULL AND "metric" IS NOT NULL)` }],
};

/** Chỉ mục duy nhất bổ sung (ngoài code_norm). */
export const UNIQUE_INDEXES: Record<string, { name: string; sql: string }[]> = {
  phases: [{ name: 'parent_number', sql: `("parent_id", "number")` }],
  reports: [{ name: 'parent_date', sql: `("parent_id", "date")` }],
};

/** camelCase → snake_case. */
export const snake = (key: string) => key.replace(/([A-Z])/g, '_$1').toLowerCase();

/** Tên cột CSDL của một trường (tham chiếu không kết thúc bằng `Id` thêm hậu tố `_id`). */
export function columnName(key: string, type?: string): string {
  const base = snake(key);
  if (type === 'ref' && !key.endsWith('Id')) return base + '_id';
  return base;
}
