/** Port `wfFields`, `formDefaults`, `formNote` (v8 workflow.js) — biểu mẫu sinh từ registry. */
import type { Dataset } from './dataset';
import { C, editRequired, projectFields, registers, type FieldDef, type Row } from './registry';
const actUnitsOf = () => C.actUnits;
import { vnd } from './format';
import { dateText } from './datetime';
import { resourceData, phaseStats, weightShare } from './progress';

/** Trường hiển thị trên biểu mẫu (bỏ trường cũ), cộng bắt buộc theo `editRequired`. */
export function wfFields(type: string, existing?: Row | null): FieldDef[] {
  const fields = type === 'project' ? projectFields : registers[type]!.fields;
  return fields
    .filter((field) => {
      if (type === 'project' && field.key === 'unit') return false;
      if (['docs', 'resources', 'tasks'].includes(type) && field.key === 'owner') return false;
      if (type === 'resources' && (field.key === 'work' || (field.key === 'ready' && !existing?.ready))) return false;
      if (type === 'tasks' && ['weight', 'plan', 'actual', 'status', 'start', 'due', 'done'].includes(field.key)) return false;
      return true;
    })
    .map((field) => ({ ...field, required: field.required || (editRequired[type] || []).includes(field.key) }));
}

export function formDefaults(type: string, existing: Row | Record<string, any> = {}): Record<string, any> {
  const noInfo = C.noInfo;
  if (type === 'project')
    return {
      estimateStatus: noInfo,
      bidStatus: noInfo,
      contractStatus: existing.contractGross != null ? 'Chính thức' : noInfo,
      startStatus: existing.start ? 'Kế hoạch' : noInfo,
      dueStatus: existing.due ? 'Kế hoạch' : noInfo,
      ...existing,
      leadUnit: existing.leadUnit || (actUnitsOf().includes(existing.unit) ? existing.unit : ''),
    };
  if (type === 'docs') return { bidScenario: 'Thông thường', directMode: 'Thông thường', bidDateBasis: 'Đã hoàn thành bước', ...existing };
  return existing;
}

const FORM_NOTES: Record<string, string> = {
  docs: 'Người phụ trách lấy từ Sơ đồ tổ chức dự án. Chọn nhóm Hồ sơ thầu để hiển thị các trường tiến độ đấu thầu.',
  resources: 'Người phụ trách lấy từ danh sách nhân sự dự án. Lưu nguồn lực trước để ghi các mốc dự kiến và đã đảm bảo.',
  tasks: 'Lấy hạng mục từ Danh mục. Đội trưởng và Giám sát lấy từ nhân lực thi công đã phân công. Lưu công việc trước để lập đợt và báo cáo ngày.',
  phases: 'Lưu đợt trước để ghi báo cáo ngày. Lũy kế và phần trăm hoàn thành được tính từ báo cáo theo thứ tự ngày.',
  reports: 'Nhập riêng sản lượng của ngày báo cáo. Hệ thống tính lại lũy kế theo ngày sau mỗi lần lưu.',
};

/** Các dòng ghi chú đầu biểu mẫu (v8 `formNote`, mỗi phần tử = một đoạn `<p class="notes">`). */
export function formNote(ds: Dataset, type: string, existing?: Row | null): string[] {
  const lines: string[] = [];
  if (FORM_NOTES[type]) lines.push(FORM_NOTES[type]!);
  if (existing?.owner && ['docs', 'resources', 'tasks'].includes(type)) lines.push('Phụ trách trước đây · ' + existing.owner);
  if (type === 'resources' && existing) {
    const r = resourceData(ds, existing);
    lines.push(r.status + ' · Đã đảm bảo ' + vnd(r.ready) + ' · Còn thiếu ' + vnd(r.gap) + ' · Dự kiến bổ sung ' + vnd(r.pending));
  }
  if (type === 'phases' && existing) {
    const s = phaseStats(ds, existing);
    lines.push('Báo cáo gần nhất ' + dateText(s.latest) + ' · Lũy kế ' + vnd(s.cumulative) + ' · Hoàn thành ' + vnd(Math.round(s.actual * 100) / 100) + '%');
  }
  if (type === 'tasks' && existing) {
    const w = weightShare(ds, existing);
    lines.push('Tỷ trọng hạng mục ' + (w === null ? '—' : vnd(Math.round(w * 100) / 100) + '%'));
  }
  return lines;
}

/** Ghi chú cố định dưới biểu mẫu gói thầu (`projectEditor`). */
export const PROJECT_FORM_NOTE =
  'Tình trạng pháp lý và tình trạng thực hiện hợp đồng cập nhật tự động từ các phân hệ. Nhập tiền thuế GTGT nếu muốn tính giá hợp đồng trước VAT từ giá hợp đồng gồm VAT.';
