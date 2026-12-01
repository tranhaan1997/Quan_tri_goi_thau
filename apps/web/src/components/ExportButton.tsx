import { Button } from 'antd';
import { DownloadOutlined } from '@ant-design/icons';
import type { ExportColumn } from '../lib/export-xlsx';
import { useStore } from '../store';

/**
 * Nút "Xuất Excel" của mọi bảng (cột như đang hiển thị, theo bộ lọc hiện tại). Thư viện Excel (exceljs) chỉ nạp khi bấm
 * để gói JS ban đầu nhẹ hơn.
 */
export function ExportButton({ name, columns, rows }: { name: string; columns: ExportColumn[]; rows: Record<string, unknown>[] }) {
  return (
    <Button
      size="small"
      icon={<DownloadOutlined />}
      className="ui-export"
      onClick={() =>
        import('../lib/export-xlsx')
          .then((m) => m.exportTable(name, columns.filter((c) => c.header), rows))
          .catch((e) => useStore.getState().toast((e as Error).message, 'error'))
      }
      title="Xuất Excel"
    >
      Xuất Excel
    </Button>
  );
}
