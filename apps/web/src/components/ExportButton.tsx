import { exportTable, type ExportColumn } from '../lib/export-xlsx';
import { useStore } from '../store';

/** Nút "Xuất Excel" của mọi bảng (cột như đang hiển thị, theo bộ lọc hiện tại). */
export function ExportButton({ name, columns, rows }: { name: string; columns: ExportColumn[]; rows: Record<string, unknown>[] }) {
  return (
    <button
      type="button"
      className="btn ui-export"
      onClick={() => exportTable(name, columns.filter((c) => c.header), rows).catch((e) => useStore.getState().toast((e as Error).message))}
      title="Xuất Excel"
    >
      Xuất Excel
    </button>
  );
}
