/** Port RACI v8 (raci.js) + khung bộ phận (workflow.js `seedDepartments`). PLAN §1.4.9, Phụ lục G.4–G.5. */
import type { Dataset } from './dataset';
import { C, type Row } from './registry';
import type { MakeId } from './prepareWrite';

export const raciGroups = C.raciGroups;

/** Kiểm tra phân bổ chỉ tiêu theo (mã nhóm, kỳ, chỉ tiêu). */
export function raciAllocations(results: Row[]) {
  const pools = new Map<string, Row[]>();
  for (const r of results)
    if (r.pool && r.period && r.metric) {
      const key = JSON.stringify([r.pool, r.period, r.metric]);
      if (!pools.has(key)) pools.set(key, []);
      pools.get(key)!.push(r);
    }
  return [...pools].map(([key, list]) => {
    const total = list.reduce((a, r) => a + (r.share ?? 0), 0),
      missing = list.some((r) => r.share == null);
    const label =
      total > 100 ? 'Vượt 100% — cần đối soát' : missing ? 'Còn tỷ trọng chưa nhập' : total < 100 ? 'Chưa phân bổ đủ 100%' : 'Đủ 100% về số học';
    return { key: (JSON.parse(key) as string[]).join(' · '), total, label, color: total > 100 ? 'red' : 'amber' };
  });
}

/** "Bổ sung khung nghiệp vụ": các nhóm chưa có. Trả về [] nếu đã đủ ("Đã có đủ nhóm nghiệp vụ trong khung."). */
export function seedRaci(ds: Dataset, p: Row, makeId: MakeId): Row[] {
  const existing = ds.projectRows(p.id, 'raci');
  const missing = raciGroups.filter((kind) => !existing.some((r) => r.kind === kind));
  return missing.map((kind) => ({ id: makeId(), project: p.id, type: 'raci', title: kind, kind, status: 'Dự thảo' }));
}

const DEPARTMENT_DUTIES = [
  'Chỉ đạo tổng thể, phê duyệt theo thẩm quyền và xử lý vấn đề vượt thẩm quyền Ban Điều hành Dự án.',
  'Điều phối thực hiện dự án, quản lý tiến độ và phối hợp các bộ phận; báo cáo Ban Giám đốc.',
  'Đảm bảo vật tư, nhân lực, thiết bị, phương tiện và kho bãi theo kế hoạch.',
  'Tổ chức đội thi công, phân bổ khối lượng và cập nhật tiến độ.',
  'Giám sát hiện trường, tiến độ, chất lượng và nghiệm thu công việc.',
  'Theo dõi an toàn lao động, vệ sinh môi trường và phòng chống cháy nổ.',
  'Tập hợp hồ sơ nghiệm thu, hoàn công, bàn giao và quyết toán.',
];

/** "Bổ sung bộ phận mẫu": các bộ phận chưa có (không trùng tên). [] → "Các bộ phận mẫu đã có trong gói thầu." */
export function seedDepartments(ds: Dataset, p: Row, makeId: MakeId): Row[] {
  const names = C.departmentNames;
  const current = ds.projectRows(p.id, 'departments');
  const matches = (name: string) => current.find((r) => r.title === name);
  const rootId = matches(names[0]!)?.id || makeId();
  const executionId = matches(names[1]!)?.id || makeId();
  return names.flatMap((name, i) =>
    matches(name)
      ? []
      : [
          {
            id: i === 0 ? rootId : i === 1 ? executionId : makeId(),
            title: name,
            kind: i < 2 ? name : 'Bộ phận',
            ...(i ? { parentId: i === 1 ? rootId : executionId } : {}),
            duty: DEPARTMENT_DUTIES[i],
            project: p.id,
            type: 'departments',
          } as Row,
        ],
  );
}
