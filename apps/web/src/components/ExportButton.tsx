import { Button } from 'antd';
import { DownloadOutlined } from '@ant-design/icons';
import { shortRow, type Row } from '@goithau/shared';
import type { ExportColumn } from '../lib/export-xlsx';
import { useStore } from '../store';

/**
 * Nút "Xuất Excel" của mọi bảng (cột như đang hiển thị, theo bộ lọc hiện tại). Thư viện Excel (exceljs) chỉ nạp khi bấm
 * để gói JS ban đầu nhẹ hơn. `info` = dòng phạm vi · bộ lọc; `tones` = màu từng ô như nhãn trên màn hình (T22).
 */
export function ExportButton({
  name,
  columns,
  rows,
  info,
  tones,
}: {
  name: string;
  columns: ExportColumn[];
  rows: Record<string, unknown>[];
  info?: string;
  tones?: (Record<string, string | undefined> | undefined)[];
}) {
  return (
    <Button
      size="small"
      icon={<DownloadOutlined />}
      className="ui-export"
      onClick={() =>
        import('../lib/export-xlsx')
          .then((m) => m.exportTable(name, columns.filter((c) => c.header), rows, { info, tones, author: useStore.getState().boot?.user.fullName }))
          .catch((e) => useStore.getState().toast((e as Error).message, 'error'))
      }
      title="Xuất Excel"
    >
      Xuất Excel
    </Button>
  );
}

/** Phần phạm vi của dòng thông tin: một gói → "Gói thầu: <mã> · <tên>", không chọn gói → "Phạm vi: Tất cả gói thầu". */
export const exportScope = (p: Row | null | undefined) => (p ? 'Gói thầu: ' + shortRow(p) : 'Phạm vi: Tất cả gói thầu');

/** Ghép dòng thông tin: phạm vi, từ khóa tìm, các bộ lọc đang chọn (bỏ phần trống). */
export const exportInfo = (scope: string, query?: string, filters: [string, string | undefined][] = []) =>
  [scope, query?.trim() ? 'Tìm: ' + query.trim() : '', ...filters.filter(([, v]) => v).map(([label, v]) => label + ': ' + v)].filter(Boolean).join(' · ');
