/**
 * Registry = schema hiệu lực v8 (schema-v8.json, trích bằng tools/schema-extract) + overrides.ts.
 * Nguồn duy nhất của siêu dữ liệu (PLAN §2.4, §4.3): bảng, biểu mẫu, bộ lọc, CHECK, zod, mapper đều sinh/suy từ đây.
 */
import schema from './schema-v8.json';

export type FieldType =
  | 'text'
  | 'textarea'
  | 'select'
  | 'date'
  | 'money'
  | 'moneyOptional'
  | 'signed'
  | 'url'
  | 'ref'
  | 'quantity'
  | 'percent'
  | 'suggest';

export interface FieldDef {
  key: string;
  label: string;
  type: FieldType;
  required: boolean;
  options?: string[];
  source?: string;
}

export interface RegisterDef {
  label: string;
  help: string;
  icon: string;
  add: string;
  columns: string[];
  fields: FieldDef[];
}

export interface BidStep {
  n: number;
  label: string;
  days: number[];
}

/** Bản ghi "dạng v8": khóa = khóa v8, giá trị rỗng = không có khóa (PLAN §7.5). */
export type Row = { id: string; type: string; project?: string; [key: string]: any };

const s = schema as unknown as {
  projectFields: FieldDef[];
  registers: Record<string, RegisterDef>;
  registerOrder: string[];
  editRequired: Record<string, string[]>;
  featureLabels: Record<string, string>;
  columnLabels: Record<string, string>;
  issueTypes: Record<string, string>;
  virtualKeys: string[];
  bidKeys: string[];
  catalogTypes: string[];
  financeTypes: string[];
  projectTabs: string[];
  importParents: Record<string, string>;
  groups: [string, [string, string, string][]][];
  constants: {
    stages: string[];
    gateTemplates: string[][];
    lifecycle: string[];
    issueStates: string[];
    noInfo: string;
    priceStates: string[];
    actUnits: string[];
    provinces: string[];
    bidMethods: string[];
    bidSteps: string[];
    partnerRoles: string[];
    departmentNames: string[];
    personRoles: string[];
    phaseStates: string[];
    countryNames: string[];
    termMilestones: string[];
    termKinds: string[];
    raciGroups: string[];
    diagramKinds: string[];
    diagramColors: Record<string, string>;
    resourceStates: string[];
  };
  bidTimeline: BidStep[];
  iconPaths: Record<string, string>;
};

export const projectFields: FieldDef[] = s.projectFields;
export const registers: Record<string, RegisterDef> = s.registers;
export const registerTypes: string[] = s.registerOrder;
export const editRequired = s.editRequired;
export const featureLabels = s.featureLabels;
export const columnLabels = s.columnLabels;
export const issueTypes = s.issueTypes;
export const virtualKeys = s.virtualKeys;
export const bidKeys = new Set(s.bidKeys);
export const catalogTypes = s.catalogTypes;
export const financeTypes = s.financeTypes;
export const projectTabs = s.projectTabs;
export const importParents = s.importParents;
export const groups = s.groups;
export const C = s.constants;
export const bidTimeline: BidStep[] = s.bidTimeline;
export const iconPaths = s.iconPaths;
export const SCHEMA = s;

/** Mọi loại bản ghi (gói + 30 sổ). */
export const ALL_TYPES = ['project', ...registerTypes];

/** Trường của một loại (project → projectFields). */
export const fieldsOf = (type: string): FieldDef[] => (type === 'project' ? projectFields : registers[type]?.fields ?? []);

export * from './overrides';
