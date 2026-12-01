/** Port sơ đồ v8 (diagrams.js): mẫu theo ảnh, tạo từ dữ liệu, điểm nối, nội dung khối, tỷ lệ vừa màn hình. PLAN §1.4.9, Phụ lục G.7. */
import type { Dataset } from './dataset';
import { C, type Row } from './registry';
import { fail } from './text';
import { shortRow } from './refs';
import type { MakeId } from './prepareWrite';

export const diagramKinds = C.diagramKinds;
export const diagramColors = C.diagramColors;

export function diagramSource(ds: Dataset, n: Row) {
  return ds.lookup(n.partnerId || n.departmentId || n.personId);
}

export function diagramInfo(ds: Dataset, n: Row) {
  const s = diagramSource(ds, n);
  return {
    title: n.useSource === 'Tên từ dữ liệu liên kết' && s ? shortRow(s) : (n.title as string),
    body: (n.body || s?.duty || '') as string,
    staff: n.departmentId
      ? ds
          .projectRows(n.project, 'people')
          .filter((r) => r.parentId === n.departmentId)
          .map((r) => [r.fullName || r.title, r.kind].filter(Boolean).join(' · '))
          .join('\n')
      : '',
  };
}

export function diagramPort(n: Row, side: string): [number, number] {
  return side === 'Trên'
    ? [n.x + n.width / 2, n.y]
    : side === 'Dưới'
      ? [n.x + n.width / 2, n.y + n.height]
      : side === 'Trái'
        ? [n.x, n.y + n.height / 2]
        : [n.x + n.width, n.y + n.height / 2];
}

/** Đường nối: chuỗi `d` của path + vị trí nhãn (v8 `diagramSvg`). */
export function edgeGeometry(a: Row, b: Row, e: Row) {
  const [x1, y1] = diagramPort(a, e.fromPort);
  const [x2, y2] = diagramPort(b, e.toPort);
  const mid = (y1 + y2) / 2;
  const horizontal = ['Trái', 'Phải'].includes(e.fromPort) && ['Trái', 'Phải'].includes(e.toPort);
  const elbow = e.fromPort === e.toPort ? (e.fromPort === 'Trái' ? Math.min(x1, x2) - 35 : Math.max(x1, x2) + 35) : (x1 + x2) / 2;
  const d =
    e.route === 'Gấp khúc'
      ? horizontal
        ? 'M' + x1 + ' ' + y1 + ' H' + elbow + ' V' + y2 + ' H' + x2
        : 'M' + x1 + ' ' + y1 + ' V' + mid + ' H' + x2 + ' V' + y2
      : 'M' + x1 + ' ' + y1 + ' L' + x2 + ' ' + y2;
  return { d, labelX: (x1 + x2) / 2 + (e.labelDx || 0), labelY: (y1 + y2) / 2 + (e.labelDy || 0) };
}

/** Kích thước khung vẽ (viewBox). */
export function diagramSize(nodes: Row[]) {
  return {
    width: Math.max(1500, ...nodes.map((n) => n.x + n.width + 40)),
    height: Math.max(800, ...nodes.map((n) => n.y + n.height + 40)),
  };
}

export function fitDiagramScale(width: number, height: number, availableWidth: number, availableHeight: number) {
  return Math.min(1, Math.max(1, availableWidth) / width, Math.max(1, availableHeight) / height);
}

type Spec = [string, number, number, number, number, string, string?, string?];

export function diagramNodes(p: Row, kind: string, spec: Spec[], makeId: MakeId): Row[] {
  return spec.map((s) => ({
    id: makeId(),
    project: p.id,
    type: 'diagramNode',
    diagram: kind,
    title: s[0],
    x: s[1],
    y: s[2],
    width: s[3],
    height: s[4],
    color: s[5],
    kind: s[6] || 'Đơn vị / Bộ phận',
    body: s[7] || '',
    useSource: 'Tên khối đã nhập',
    notes: 'Khung tham khảo theo ảnh; cần cập nhật theo dự án.',
  }));
}

export function diagramTemplate(p: Row, kind: string, makeId: MakeId): Row[] {
  const relation = kind === diagramKinds[0];
  const specs: Spec[] = relation
    ? [
        ['Quản lý chung dự án', 30, 25, 1440, 250, 'Xanh', 'Phân khu'],
        ['Phạm vi gói thầu', 30, 310, 1440, 760, 'Lục', 'Phân khu'],
        ['PMU / Ban quản lý dự án', 70, 110, 480, 120, 'Xanh', '', 'Đại diện quản lý chung — cập nhật tên và đầu mối'],
        ['Tổng thầu dự án', 970, 110, 450, 120, 'Vàng'],
        ['Chủ đầu tư gói thầu', 70, 420, 480, 160, 'Đỏ', '', 'Tên pháp nhân / Đại diện / Thông tin liên hệ'],
        ['Nhà thầu chính · ACT', 970, 420, 450, 160, 'Cam', '', 'Xác nhận pháp nhân ký hợp đồng theo hồ sơ thầu'],
        ['Tư vấn thiết kế', 60, 830, 390, 170, 'Xanh'],
        ['Tư vấn giám sát', 560, 830, 390, 170, 'Lục'],
        ['Nhà thầu phụ', 1060, 830, 360, 170, 'Xám'],
      ]
    : [
        ['Các bộ phận chức năng', 25, 390, 680, 960, 'Xanh', 'Phân khu'],
        ['Điều hành thi công trực tiếp', 805, 390, 670, 960, 'Cam', 'Phân khu'],
        ['Ban Giám đốc dự án · ACT', 500, 25, 500, 115, 'Xám', '', 'Chỉ đạo tổng thể / Phê duyệt theo thẩm quyền'],
        ['Ban Điều hành Dự án', 500, 220, 500, 115, 'Xanh', '', 'Điều phối nguồn lực, tiến độ và phối hợp các bộ phận'],
        [
          'Quản lý dự án · PM, QA/QC, Admin',
          55,
          470,
          620,
          300,
          'Xanh',
          '',
          '• Lập kế hoạch và quản lý nguồn lực\n• Quản lý chất lượng, đánh giá nhà cung cấp\n• Hỗ trợ thủ tục hành chính\n• Kiểm tra vật tư, thi công và nghiệm thu\n• Báo cáo và đảm bảo tiến độ',
        ],
        ['Pháp lý & hoàn công quyết toán', 55, 825, 620, 190, 'Lục', '', '• Đấu thầu, hợp đồng và phụ lục\n• Hoàn công, bàn giao và quyết toán'],
        [
          'Quản lý chi phí',
          55,
          1070,
          620,
          230,
          'Vàng',
          '',
          '• Lập dự toán và quản lý ngân sách\n• Hợp đồng thầu phụ, mua sắm, nhân công\n• Theo dõi chi phí và báo cáo sai lệch',
        ],
        ['Chỉ huy trưởng công trình', 850, 470, 570, 130, 'Cam', '', 'Trực tiếp điều hành thi công tại công trường'],
        ['Giám sát thi công', 920, 690, 500, 100, 'Cam'],
        ['Giám sát ATLĐ & PCCN', 920, 860, 500, 100, 'Cam'],
        ['Các tổ / đội thi công', 920, 1030, 500, 100, 'Cam', '', 'Truyền dẫn / Kết nối / Cơ điện / Thiết bị'],
        ['Nhà thầu phụ', 920, 1200, 500, 100, 'Xám'],
        [
          'Các bên phối hợp tại công trường',
          1530,
          470,
          400,
          220,
          'Lục',
          '',
          'CĐT / PMU / Tổng thầu / Tư vấn thiết kế / Tư vấn giám sát\nCập nhật đơn vị và đầu mối theo dự án',
        ],
      ];
  const nodes = diagramNodes(p, kind, specs, makeId);
  const edges: Row[] = [];
  const edge = (a: number, b: number, label: string, fromPort = 'Dưới', toPort = 'Trên', direction = 'Một chiều', lineStyle = 'Liền') =>
    edges.push({
      id: makeId(),
      project: p.id,
      type: 'diagramEdge',
      diagram: kind,
      title: label,
      fromNode: nodes[a]!.id,
      toNode: nodes[b]!.id,
      fromPort,
      toPort,
      direction,
      lineStyle,
      route: 'Thẳng',
      relation: label.includes('Hợp đồng') ? 'Hợp đồng' : 'Phối hợp',
      labelDx: 0,
      labelDy: -8,
    });
  if (relation) {
    edge(2, 3, 'Quản lý / Giám sát chung', 'Phải', 'Trái', 'Hai chiều');
    edge(2, 4, 'Chấp thuận / Phối hợp', 'Dưới', 'Trên', 'Hai chiều', 'Đứt');
    edge(3, 5, 'Bàn giao mặt bằng');
    edge(4, 5, 'Hợp đồng thi công', 'Phải', 'Trái');
    edge(4, 6, 'Hợp đồng thiết kế');
    edge(4, 7, 'Hợp đồng giám sát');
    edge(6, 5, 'Phối hợp kỹ thuật', 'Phải', 'Trái');
    edge(7, 5, 'Giám sát chất lượng', 'Trên', 'Dưới');
    edge(5, 8, 'Giao thầu phụ');
    edge(7, 8, 'Giám sát chất lượng', 'Phải', 'Trái');
  } else {
    edge(2, 3, 'Chỉ đạo / Báo cáo');
    edge(3, 4, 'Điều phối');
    edge(3, 7, 'Điều hành');
    edge(4, 7, 'Hỗ trợ / Phối hợp', 'Phải', 'Trái', 'Hai chiều', 'Đứt');
    edge(4, 5, 'Phối hợp hồ sơ');
    edge(5, 6, 'Đối soát chi phí');
    edge(7, 12, 'Phối hợp tại công trường', 'Phải', 'Trái', 'Hai chiều');
    for (const b of [8, 9, 10, 11]) {
      edge(7, b, 'Chỉ đạo', 'Trái', 'Trái');
      edges.at(-1)!.route = 'Gấp khúc';
      edges.at(-1)!.labelDx = -90;
    }
  }
  return [...nodes, ...edges];
}

export function diagramFromExisting(ds: Dataset, p: Row, kind: string, makeId: MakeId): Row[] {
  const source = ds.projectRows(p.id, kind === diagramKinds[0] ? 'partners' : 'departments');
  if (!source.length) fail('Chưa có đơn vị / bộ phận. Hãy khai báo trong danh sách bên dưới.');
  const map = new Map(source.map((r) => [r.id, r]));
  const levels = new Map<string, number>();
  const depth = (r: Row): number => {
    if (levels.has(r.id)) return levels.get(r.id)!;
    levels.set(r.id, 0);
    const d = map.has(r.parentId) ? depth(map.get(r.parentId)!) + 1 : 0;
    levels.set(r.id, d);
    return d;
  };
  source.forEach(depth);
  const counts = new Map<number, number>(),
    ids = new Map<string, string>();
  const nodes = source.map((r) => {
    const level = levels.get(r.id)!,
      col = counts.get(level) || 0;
    counts.set(level, col + 1);
    const n = diagramNodes(p, kind, [[r.title, 40 + col * 430, 40 + level * 300, 380, 220, level === 0 ? 'Xanh' : 'Cam']], makeId)[0]!;
    n[kind === diagramKinds[0] ? 'partnerId' : 'departmentId'] = r.id;
    n.useSource = 'Tên từ dữ liệu liên kết';
    n.notes = 'Liên kết dữ liệu dự án';
    ids.set(r.id, n.id);
    return n;
  });
  const edges = source
    .filter((r) => ids.has(r.parentId))
    .map((r) => ({
      id: makeId(),
      project: p.id,
      type: 'diagramEdge',
      diagram: kind,
      title: 'Quan hệ đã khai báo',
      fromNode: ids.get(r.parentId)!,
      toNode: ids.get(r.id)!,
      relation: kind === diagramKinds[0] ? 'Phối hợp' : 'Chỉ đạo / Báo cáo',
      lineStyle: 'Liền',
      direction: 'Một chiều',
      route: 'Gấp khúc',
      fromPort: 'Dưới',
      toPort: 'Trên',
    }));
  return [...nodes, ...edges];
}

/** Toạ độ sau khi kéo: làm tròn, giới hạn 0–2400 (v8 pointermove). */
export const clampCoord = (v: number) => Math.round(Math.max(0, Math.min(2400, v)));

export const DIAGRAM_EXISTS = 'Sơ đồ đã có thiết kế. Hãy chỉnh các khối / đường nối hiện có; không ghi đè để tránh mất tùy chỉnh.';
export const diagramTitle = (kind: string) =>
  kind === diagramKinds[0] ? 'Sơ đồ mối quan hệ các đơn vị tham gia' : 'Sơ đồ tổ chức quản lý dự án của ACT';
