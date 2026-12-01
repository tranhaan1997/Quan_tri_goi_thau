/**
 * Port `diagramSvg`, `diagramPanel`, `applyDiagramZoom`, kéo thả, xuất SVG (v8 diagrams.js) — PLAN §8.5:
 * SVG khối/đường nối (foreignObject cho nội dung, KHÔNG dangerouslySetInnerHTML), kéo bằng Pointer Events → PATCH toạ độ,
 * thu nhỏ/phóng to/vừa màn hình/100%, ResizeObserver, xuất SVG/PNG/PDF; trên điện thoại sửa X/Y trong biểu mẫu.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { clampCoord, diagramColors, diagramInfo, diagramKinds, diagramSize, diagramTitle, edgeGeometry, fitDiagramScale, type Dataset, type Row } from '@goithau/shared';
import { Btn, Empty, Panel } from '../ui';
import { canNow, run, useStore } from '../store';
import { patch, post, saveBlob } from '../lib/api';
import { openRecord } from './RecordDialog';

/** Trạng thái thu phóng theo gói|sơ đồ: 'fit' hoặc tỷ lệ (giữ khi đổi kích thước — như v8 `diagramZoomState`). */
const zoomState = new Map<string, 'fit' | number>();

export function DiagramPanel({ p, kind, ds }: { p: Row; kind: string; ds: Dataset }) {
  const nodes = ds.projectRows(p.id, 'diagramNode').filter((n) => n.diagram === kind);
  const edges = ds.projectRows(p.id, 'diagramEdge').filter((n) => n.diagram === kind);
  const canEdit = canNow(p.id, 'organization', 'edit');
  const key = p.id + '|' + kind;
  const [zoom, setZoom] = useState<'fit' | number>(zoomState.get(key) ?? 'fit');
  const [scale, setScale] = useState(1);
  const canvasRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const { width, height } = diagramSize(nodes);
  const recompute = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const available = Math.max(1, canvas.clientWidth - 24);
    const maxHeight = Math.max(200, Math.min(850, window.innerHeight * 0.72));
    canvas.style.maxHeight = maxHeight + 'px';
    setScale(zoom === 'fit' ? fitDiagramScale(width, height, available, maxHeight - 24) : zoom);
  };
  useLayoutEffect(recompute, [zoom, width, height, nodes.length]);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => recompute());
    ro.observe(canvas);
    const onResize = () => recompute();
    window.addEventListener('resize', onResize);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', onResize);
    };
  });
  const setZoomTo = (z: 'fit' | number, reset = true) => {
    zoomState.set(key, z);
    setZoom(z);
    if (reset && canvasRef.current) {
      canvasRef.current.scrollLeft = 0;
      canvasRef.current.scrollTop = 0;
    }
  };
  const create = (mode: 'template' | 'from-existing') => {
    const count = nodes.length;
    if (count) return useStore.getState().toast('Sơ đồ đã có thiết kế. Hãy chỉnh các khối / đường nối hiện có; không ghi đè để tránh mất tùy chỉnh.');
    void run(() => post(`/projects/${p.id}/diagrams/${encodeURIComponent(kind)}/${mode}`, {}));
  };
  const fileBase = 'ACT-so-do-' + (kind === diagramKinds[0] ? 'quan-he' : 'to-chuc');
  return (
    <Panel title={diagramTitle(kind)} subtitle={p.title}>
      <div className="panel-body">
        <p className="notes">
          Nhấn tên khối hoặc nhãn đường nối để sửa. Kéo ô vuông ở góc dưới phải để di chuyển; trên điện thoại có thể nhập X/Y trong biểu mẫu. Mẫu theo ảnh là bản tham khảo, không tự xác nhận vai trò pháp lý.
        </p>
        <div className="actions diagram-tools">
          {canEdit ? (
            <>
              <Btn icon="plus" onClick={() => create('template')}>
                Thêm mẫu theo ảnh
              </Btn>
              <Btn icon="users" onClick={() => create('from-existing')}>
                Tạo từ dữ liệu hiện có
              </Btn>
            </>
          ) : null}
          <Btn onClick={() => setZoomTo(Math.max(0.03, Math.min(3, scale * 0.8)))}>− Thu nhỏ</Btn>
          <Btn onClick={() => setZoomTo(Math.max(0.03, Math.min(3, scale * 1.25)))}>+ Phóng to</Btn>
          <Btn onClick={() => setZoomTo('fit')}>Vừa màn hình</Btn>
          <Btn onClick={() => setZoomTo(1)}>100%</Btn>
          <span className="diagram-zoom-level" role="status" aria-live="polite">
            {Math.round(scale * 100) + '%' + (zoom === 'fit' ? ' · Vừa màn hình' : '')}
          </span>
          {nodes.length ? (
            <>
              <Btn icon="download" onClick={() => svgRef.current && saveBlob(svgBlob(svgRef.current), fileBase + '.svg')}>
                Tải SVG
              </Btn>
              <Btn icon="download" onClick={() => svgRef.current && exportRaster(svgRef.current, fileBase, 'png')}>
                Tải PNG
              </Btn>
              <Btn icon="download" onClick={() => svgRef.current && exportRaster(svgRef.current, fileBase, 'pdf')}>
                Tải PDF
              </Btn>
            </>
          ) : null}
        </div>
      </div>
      {nodes.length ? (
        <div className="diagram-scroll" data-canvas={kind} ref={canvasRef}>
          <DiagramSvg ref={svgRef} p={p} kind={kind} nodes={nodes} edges={edges} ds={ds} width={width} height={height} scale={scale} canEdit={canEdit} />
        </div>
      ) : (
        <>
          <div ref={canvasRef} />
          <Empty message="Chưa thiết kế sơ đồ này. Chọn mẫu theo ảnh hoặc tạo từ dữ liệu đã khai báo." />
        </>
      )}
    </Panel>
  );
}

import { forwardRef } from 'react';

const DiagramSvg = forwardRef<SVGSVGElement, { p: Row; kind: string; nodes: Row[]; edges: Row[]; ds: Dataset; width: number; height: number; scale: number; canEdit: boolean }>(function DiagramSvg(
  { p, kind, nodes, edges, ds, width, height, scale, canEdit },
  ref,
) {
  const prefix = kind === diagramKinds[0] ? 'rel' : 'org';
  const [drag, setDrag] = useState<{ id: string; x0: number; y0: number; cx: number; cy: number; k: number; nx?: number; ny?: number } | null>(null);
  const pos = (n: Row) => (drag && drag.id === n.id && drag.nx !== undefined ? { x: drag.nx, y: drag.ny! } : { x: n.x, y: n.y });
  const placed = nodes.map((n) => ({ ...n, ...pos(n) }) as Row);
  const card = (n: Row) => {
    const zone = n.kind === 'Phân khu';
    const c = diagramColors[n.color] || diagramColors.Xanh!;
    const info = diagramInfo(ds, n);
    return (
      <g key={n.id} data-node={n.id} transform={`translate(${n.x} ${n.y})`}>
        <rect width={n.width} height={n.height} rx={18} fill={zone ? c + '15' : '#fff'} stroke={c} strokeWidth={zone ? 1 : 2} strokeDasharray={zone ? '8 6' : undefined} />
        {zone ? null : <path d={`M18 0 H${n.width - 18} Q${n.width} 0 ${n.width} 18 V52 H0 V18 Q0 0 18 0`} fill={c} />}
        <foreignObject x={12} y={8} width={n.width - 24} height={n.height - 16}>
          <div {...{ xmlns: 'http://www.w3.org/1999/xhtml' }} style={{ fontFamily: 'Arial,sans-serif', color: zone ? c : '#243a50', height: '100%', overflow: 'auto', boxSizing: 'border-box' }}>
            <button
              type="button"
              onClick={() => openRecord(n)}
              style={{ background: 'none', border: 0, color: zone ? c : 'white', font: '700 17px Arial', cursor: 'pointer', textAlign: 'left', minHeight: 36, width: '100%' }}
            >
              {info.title}
            </button>
            {zone ? null : (
              <div style={{ fontSize: 15, lineHeight: 1.5, whiteSpace: 'pre-wrap', padding: '14px 6px' }}>
                {info.body}
                {info.staff ? '\n\n' + info.staff : ''}
              </div>
            )}
          </div>
        </foreignObject>
        {canEdit ? (
          <rect
            data-drag-node={n.id}
            x={n.width - 24}
            y={n.height - 24}
            width={20}
            height={20}
            rx={4}
            fill={c}
            opacity={0.6}
            style={{ cursor: 'move', touchAction: 'none' }}
            onPointerDown={(e) => {
              const svg = (e.currentTarget.ownerSVGElement ?? e.currentTarget.closest('svg')) as SVGSVGElement;
              const rect = svg.getBoundingClientRect();
              e.currentTarget.setPointerCapture(e.pointerId);
              setDrag({ id: n.id, x0: e.clientX, y0: e.clientY, cx: n.x, cy: n.y, k: svg.viewBox.baseVal.width / rect.width });
              e.preventDefault();
            }}
            onPointerMove={(e) => {
              if (!drag || drag.id !== n.id) return;
              setDrag({ ...drag, nx: clampCoord(drag.cx + (e.clientX - drag.x0) * drag.k), ny: clampCoord(drag.cy + (e.clientY - drag.y0) * drag.k) });
            }}
            onPointerUp={() => {
              const d = drag;
              setDrag(null);
              if (!d || d.nx === undefined) return;
              const node = nodes.find((x) => x.id === d.id)!;
              void run(() => patch(`/projects/${p.id}/diagram-nodes/${d.id}/position`, { x: d.nx, y: d.ny, version: node.version }));
            }}
            onPointerCancel={() => setDrag(null)}
          >
            <title>Kéo để di chuyển khối</title>
          </rect>
        ) : null}
      </g>
    );
  };
  const lines = edges
    .map((e) => {
      const a = placed.find((n) => n.id === e.fromNode),
        b = placed.find((n) => n.id === e.toNode);
      if (!a || !b) return null;
      return { e, g: edgeGeometry(a, b, e) };
    })
    .filter(Boolean) as { e: Row; g: ReturnType<typeof edgeGeometry> }[];
  return (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      className="diagram-svg"
      data-project={p.id}
      data-diagram={kind}
      data-scale={scale}
      viewBox={`0 0 ${width} ${height}`}
      style={{ width: width * scale + 'px', height: height * scale + 'px' }}
      role="group"
      aria-label={kind}
    >
      <defs>
        <marker id={prefix + '-arrow'} viewBox="0 0 10 10" refX={9} refY={5} markerWidth={8} markerHeight={8} orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 Z" fill="#52667a" />
        </marker>
      </defs>
      {placed.filter((n) => n.kind === 'Phân khu').map(card)}
      {lines.map(({ e, g }) => (
        <path
          key={e.id}
          d={g.d}
          fill="none"
          stroke="#52667a"
          strokeWidth={2.5}
          strokeDasharray={e.lineStyle === 'Đứt' ? '9 7' : undefined}
          markerEnd={e.direction !== 'Không mũi tên' ? `url(#${prefix}-arrow)` : undefined}
          markerStart={e.direction === 'Hai chiều' ? `url(#${prefix}-arrow)` : undefined}
        />
      ))}
      {placed.filter((n) => n.kind !== 'Phân khu').map(card)}
      {lines.map(({ e, g }) => (
        <g key={'l' + e.id} onClick={() => openRecord(e)} style={{ cursor: 'pointer' }}>
          <title>Sửa đường nối</title>
          <text x={g.labelX} y={g.labelY} textAnchor="middle" fill="#243a50" stroke="white" strokeWidth={7} paintOrder="stroke" style={{ font: '14px Arial' }}>
            {e.title}
          </text>
        </g>
      ))}
    </svg>
  );
});

/** Bản SVG để tải (bỏ ô kéo, kích thước theo viewBox). */
function svgClone(svg: SVGSVGElement) {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  copy.querySelectorAll('[data-drag-node]').forEach((n) => n.remove());
  copy.setAttribute('style', 'width:100%;height:auto');
  return copy;
}
function svgBlob(svg: SVGSVGElement) {
  return new Blob([new XMLSerializer().serializeToString(svgClone(svg))], { type: 'image/svg+xml;charset=utf-8' });
}

/** PNG/PDF: vẽ SVG lên canvas (foreignObject giữ được chữ tiếng Việt). */
async function exportRaster(svg: SVGSVGElement, base: string, format: 'png' | 'pdf') {
  const { width, height } = svg.viewBox.baseVal;
  const url = URL.createObjectURL(svgBlob(svg));
  try {
    const img = new Image();
    img.width = width;
    img.height = height;
    await new Promise((ok, fail) => ((img.onload = ok), (img.onerror = fail), (img.src = url)));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    if (format === 'png') {
      canvas.toBlob((b) => b && saveBlob(b, base + '.png'), 'image/png');
      return;
    }
    const { jsPDF } = await import('jspdf');
    const pdf = new jsPDF({ orientation: width > height ? 'landscape' : 'portrait', unit: 'pt', format: [width, height] });
    pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, width, height);
    pdf.save(base + '.pdf');
  } catch {
    useStore.getState().toast('Trình duyệt không xuất được ảnh sơ đồ. Hãy dùng Tải SVG.');
  } finally {
    URL.revokeObjectURL(url);
  }
}
