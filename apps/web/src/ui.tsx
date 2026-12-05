/**
 * Khối giao diện dùng chung trên Ant Design 6 (quyết định T14 — giao diện antd chuẩn, chức năng giữ nguyên v8).
 * Mọi trang dựng từ các thành phần ở đây; nhãn, thông điệp và thứ tự cột lấy nguyên văn từ registry/hàm port v8.
 */
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Alert,
  App as AntApp,
  Button,
  Card,
  Col,
  Descriptions,
  Empty as AntEmpty,
  Flex,
  Form,
  Grid,
  Input,
  Modal as AntModal,
  Pagination,
  Progress,
  Row as AntRow,
  Select,
  Spin,
  Statistic,
  Table as AntTable,
  Tag,
  Typography,
} from 'antd';
import {
  CheckOutlined,
  CloseOutlined,
  DeleteOutlined,
  DownloadOutlined,
  EditOutlined,
  EyeOutlined,
  MenuOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
  TeamOutlined,
  UploadOutlined,
} from '@ant-design/icons';
import { C, STAGE_TONES, iconPaths, normalized, shortRow, tone, type Row } from '@goithau/shared';
import { useStore } from './store';

/* ───────── biểu tượng ───────── */

/** Biểu tượng SVG của v8 (`paths`) — dùng cho menu và thẻ số liệu (tên lấy từ registry). */
export function Icon({ name, className = '' }: { name: string; className?: string }) {
  return <svg className={'ui-icon ' + className} viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: iconPaths[name] ?? '' }} />;
}

const ANT_ICONS: Record<string, ReactNode> = {
  plus: <PlusOutlined />,
  edit: <EditOutlined />,
  download: <DownloadOutlined />,
  upload: <UploadOutlined />,
  check: <CheckOutlined />,
  info: <EyeOutlined />,
  users: <TeamOutlined />,
  close: <CloseOutlined />,
  menu: <MenuOutlined />,
  search: <SearchOutlined />,
  reload: <ReloadOutlined />,
  delete: <DeleteOutlined />,
};
/** Biểu tượng cho nút: ưu tiên bộ @ant-design/icons, không có thì dùng biểu tượng v8. */
export const iconOf = (name?: string) => (name ? ANT_ICONS[name] ?? <Icon name={name} /> : undefined);

/* ───────── nhãn trạng thái, thanh tiến độ, thẻ số liệu ───────── */

/** Màu `tone()` của v8 → màu Tag của antd. */
const TAG_COLOR: Record<string, string | undefined> = { '': 'blue', green: 'green', red: 'red', amber: 'orange', purple: 'purple', gray: undefined };

export function Pill({ value, color }: { value: ReactNode; color?: string }) {
  const c = color ?? tone(value);
  return (
    <Tag className="ui-tag" color={c in TAG_COLOR ? TAG_COLOR[c] : 'blue'}>
      {value}
    </Tag>
  );
}
export const StagePill = ({ stage }: { stage: number }) => <Pill value={C.stages[stage]} color={STAGE_TONES[stage]} />;

export function Track({ percent, label }: { percent: number; label: string }) {
  // status "normal": luôn màu chính như thanh của v8 (antd mặc định đổi xanh lá khi đạt 100%)
  return <Progress className="ui-track" percent={Math.max(0, Math.min(100, percent))} status="normal" size="small" showInfo={false} aria-label={label} />;
}

export function Kpi({ title, value, foot, icon, color = '' }: { title: string; value: ReactNode; foot: ReactNode; icon: string; color?: string }) {
  return (
    <Card className="ui-kpi">
      <Flex justify="space-between" align="flex-start" gap={12}>
        <Statistic title={title} value={typeof value === 'number' || typeof value === 'string' ? value : ''} formatter={() => value} />
        <span className={'ui-kpi-icon ui-tone-' + (color || 'blue')}>
          <Icon name={icon} />
        </span>
      </Flex>
      <div className="ui-kpi-foot">{foot}</div>
    </Card>
  );
}
export const KpiRow = ({ children, three }: { children: ReactNode; three?: boolean }) => <div className={'ui-kpis' + (three ? ' ui-kpis-3' : '')}>{children}</div>;

/* ───────── bố cục trang ───────── */

export function PageHead({ title, subtitle, action, eyebrow }: { title: string; subtitle?: ReactNode; action?: ReactNode; eyebrow?: string }) {
  return (
    <Flex className="ui-pagehead" justify="space-between" align="flex-start" gap={16} wrap>
      <div className="ui-pagehead-text">
        {eyebrow ? <div className="ui-eyebrow">{eyebrow}</div> : null}
        <Typography.Title level={3} className="ui-pagehead-title">
          {title}
        </Typography.Title>
        {subtitle ? <div className="ui-pagehead-sub">{subtitle}</div> : null}
      </div>
      {action ? <div className="ui-pagehead-actions">{action}</div> : null}
    </Flex>
  );
}

export function Panel({ title, subtitle, action, children, className = '' }: { title: string; subtitle?: ReactNode; action?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <Card
      className={'ui-panel ' + className}
      title={
        <div className="ui-panel-head">
          <Typography.Title level={5} className="ui-panel-title">
            {title}
          </Typography.Title>
          {subtitle ? <div className="ui-panel-sub">{subtitle}</div> : null}
        </div>
      }
      extra={action}
      styles={{ body: children ? undefined : { display: 'none' } }}
    >
      {children}
    </Card>
  );
}

/** Mục con trong biểu mẫu (sổ con, tệp đính kèm). */
export function SubSection({ title, action, children, className = '' }: { title: string; action?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <section className={'ui-subsection ' + className}>
      <Flex className="ui-subsection-head" justify="space-between" align="center" gap={8} wrap>
        <Typography.Title level={5} className="ui-subsection-title">
          {title}
        </Typography.Title>
        {action}
      </Flex>
      {children}
    </section>
  );
}

export const Stack = ({ children }: { children: ReactNode }) => <div className="ui-stack">{children}</div>;
export const Toolbar = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <Flex className={'ui-toolbar ' + className} gap={8} wrap align="center">
    {children}
  </Flex>
);
/** Ghi chú/hướng dẫn trên trang (văn bản v8 giữ nguyên). */
export function Note({ children, className = '', ...rest }: { children: ReactNode; className?: string; [data: `data-${string}`]: unknown }) {
  return (
    <div className={'ui-note ' + className} {...rest}>
      {children}
    </div>
  );
}

export const NO_ROWS = 'Chưa có bản ghi phù hợp.';
export const Empty = ({ message = NO_ROWS }: { message?: string }) => <AntEmpty className="ui-empty" image={AntEmpty.PRESENTED_IMAGE_SIMPLE} description={message} />;
export const Loading = ({ message = 'Đang tải…' }: { message?: string }) => (
  <Flex className="ui-loading" justify="center" align="center" gap={10} role="status">
    <Spin size="small" />
    <span>{message}</span>
  </Flex>
);

/** Thông tin dạng nhãn/giá trị (v8 `projectFacts` …). */
export function Facts({ items, className = '' }: { items: [string, ReactNode][]; className?: string }) {
  return <Descriptions className={'ui-facts ' + className} size="small" layout="vertical" colon={false} column={{ xs: 1, sm: 2, lg: 3 }} items={items.map(([label, children]) => ({ key: label, label, children }))} />;
}

/* ───────── bảng ───────── */

export interface Column<T> {
  key: string;
  title: ReactNode;
  render: (row: T, index: number) => ReactNode;
  /** Lớp của ô (vd. `ui-late` khi quá hạn, `ui-num`). */
  className?: (row: T) => string | undefined;
  /** Ô làm tiêu đề thẻ khi bảng chuyển thành thẻ trên điện thoại. */
  primary?: boolean;
  /** Ô thao tác (góc phải thẻ trên điện thoại). */
  actions?: boolean;
  align?: 'left' | 'right' | 'center';
}

/** Trên 100 dòng thì phân trang (mặc định 100 dòng/trang) để bảng lớn vẫn mượt; thứ tự dòng giữ nguyên như v8. */
const PAGE_MIN = 100;

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  cards = false,
  size,
  showHeader = true,
  emptyText = NO_ROWS,
  className = '',
  paginate = true,
}: {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  /** Chuyển thành thẻ ở màn hình hẹp (< 768px). */
  cards?: boolean;
  size?: 'small';
  showHeader?: boolean;
  emptyText?: string;
  className?: string;
  /** false: không phân trang phía giao diện (dữ liệu đã phân trang ở máy chủ). */
  paginate?: boolean;
}) {
  const screens = Grid.useBreakpoint();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_MIN);
  const paged = paginate && rows.length > PAGE_MIN;
  useEffect(() => {
    if ((page - 1) * pageSize >= rows.length && page !== 1) setPage(1);
  }, [rows.length, page, pageSize]);
  const pagination = paged
    ? {
        current: page,
        pageSize,
        showSizeChanger: true,
        pageSizeOptions: [50, 100, 200, 500],
        showTotal: (total: number) => total.toLocaleString('vi-VN') + ' dòng',
        onChange: (p: number, s: number) => (setPage(s !== pageSize ? 1 : p), setPageSize(s)),
      }
    : false;
  if (cards && screens.md === false) {
    if (!rows.length) return <Empty message={emptyText} />;
    const visible = paged ? rows.slice((page - 1) * pageSize, page * pageSize) : rows;
    const primary = columns.find((c) => c.primary);
    const actions = columns.find((c) => c.actions);
    return (
      <div className={'ui-cardlist ' + className}>
        {visible.map((row, i) => (
          <Card
            key={rowKey(row)}
            size="small"
            className="ui-rowcard"
            title={primary ? <div className={primary.className?.(row)}>{primary.render(row, i)}</div> : undefined}
            extra={actions ? actions.render(row, i) : undefined}
          >
            {columns
              .filter((c) => c !== primary && c !== actions)
              .map((c) => (
                <div key={c.key} className="ui-rowcard-field">
                  <div className="ui-rowcard-label">{c.title}</div>
                  <div className={c.className?.(row)}>{c.render(row, i)}</div>
                </div>
              ))}
          </Card>
        ))}
        {pagination ? <Pagination className="ui-cardlist-pagination" align="center" {...pagination} /> : null}
      </div>
    );
  }
  return (
    <AntTable<T>
      className={'ui-table ' + className}
      size={size}
      rowKey={rowKey}
      dataSource={rows}
      showHeader={showHeader}
      columns={columns.map((c) => ({
        key: c.key,
        title: c.title,
        align: c.align,
        render: (_: unknown, row: T, i: number) => c.render(row, i),
        onCell: (row: T) => ({ className: c.className?.(row) }),
      }))}
      pagination={pagination}
      scroll={{ x: 'max-content' }}
      locale={{ emptyText: <Empty message={emptyText} /> }}
    />
  );
}

/** Hàng công cụ phía trên bảng (nút "Xuất Excel"). */
export const TableTools = ({ children }: { children: ReactNode }) => (
  <Flex className="ui-table-tools" justify="flex-end" gap={8}>
    {children}
  </Flex>
);

/* ───────── nút ───────── */

export function Btn({
  children,
  onClick,
  icon,
  kind = '',
  disabled,
  title,
  type = 'button',
  size,
}: {
  children?: ReactNode;
  onClick?: () => void;
  icon?: string;
  /** '' | 'primary' | 'danger' | 'link' | 'text' */
  kind?: string;
  disabled?: boolean;
  title?: string;
  type?: 'button' | 'submit';
  size?: 'small' | 'large';
}) {
  return (
    <Button
      htmlType={type}
      type={kind === 'primary' ? 'primary' : kind === 'link' ? 'link' : kind === 'text' ? 'text' : 'default'}
      danger={kind === 'danger'}
      icon={iconOf(icon)}
      onClick={onClick}
      disabled={disabled}
      title={title}
      size={size}
    >
      {children}
    </Button>
  );
}
export function IconBtn({ icon, label, onClick }: { icon: string; label: string; onClick?: () => void }) {
  return <Button type="text" className="ui-icon-btn" icon={iconOf(icon)} aria-label={label} title={label} onClick={onClick} />;
}
/** Nút dạng liên kết (mở bản ghi, mở gói). */
export function TextBtn({ children, onClick }: { children: ReactNode; onClick?: () => void }) {
  return (
    <Button type="link" className="ui-link-btn" onClick={onClick}>
      {children}
    </Button>
  );
}

/* ───────── bộ lọc ───────── */

/** Lọc tùy chọn theo nhãn, bỏ dấu tiếng Việt. */
export const normFilter = (input: string, option?: { label?: ReactNode }) => normalized(String(option?.label ?? '')).includes(normalized(input));

/** v8 `select(name,label,entries,selected)` cho bộ lọc. */
export function FilterSelect({ label, entries, value, onChange }: { label: string; entries: (readonly [string, string] | string[])[]; value: string; onChange: (v: string) => void }) {
  return (
    <Select
      className="ui-filter"
      aria-label={label}
      value={value}
      onChange={(v) => onChange(v ?? '')}
      options={entries.map(([k, t]) => ({ value: k!, label: t! }))}
      showSearch={{ filterOption: normFilter }}
      popupMatchSelectWidth={false}
    />
  );
}
/** Ô tìm (bỏ dấu ở hàm lọc). */
export function SearchBox({ placeholder, value, onChange }: { placeholder: string; value: string; onChange: (v: string) => void }) {
  return <Input className="ui-search" allowClear prefix={<SearchOutlined />} aria-label={placeholder} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />;
}
/** v8 `scopeSelect()`: "Lọc gói thầu". */
export function ScopeSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const projects = useStore((s) => s.projects);
  return <FilterSelect label="Lọc gói thầu" value={value} onChange={onChange} entries={[['', 'Tất cả gói thầu'], ...projects.map((p) => [p.id, shortRow(p)] as const)]} />;
}

/* ───────── thông báo, hộp thoại ───────── */

/** Thông báo ngắn (message của antd, 4,2 giây như toast v8). */
export function Toast() {
  const { message } = AntApp.useApp();
  const key = useStore((s) => s.toastKey);
  useEffect(() => {
    if (!key) return;
    const { toastText, toastKind } = useStore.getState();
    void message.open({ type: toastKind, content: toastText, duration: 4.2 });
  }, [key, message]);
  return null;
}

let formSeq = 0;

/** Ô nhập nhận con trỏ khi mở hộp thoại (bỏ ô bị khóa, ô tệp, ô ẩn). */
const FIRST_INPUT = 'input:not([disabled]):not([type=hidden]):not([type=file]):not([readonly]), textarea:not([disabled]):not([readonly])';

/**
 * Hộp thoại (v8 `modal`): biểu mẫu + chân hộp thoại "Xóa" (trái) · "Hủy"/"Đóng" · nút lưu. Lỗi do máy chủ trả về hiện
 * trong hộp thoại như v8. Nhấn nền không đóng (tránh mất dữ liệu đang nhập); Esc đóng như `<dialog>` của v8.
 * Khung cố định (T20): hộp thoại nằm giữa màn hình (như `<dialog>` của v8; hộp dài cao tối đa 92% cửa sổ), tiêu đề và chân
 * hộp thoại luôn hiện, chỉ phần biểu mẫu cuộn; lỗi máy chủ hiện ở chân (luôn thấy);
 * biểu mẫu có thay đổi chưa lưu (`dirty`) thì Esc/×/Hủy hỏi trước khi bỏ; mở biểu mẫu là con trỏ ở ô nhập đầu tiên
 * (trừ chế độ toàn màn hình trên điện thoại — tránh bàn phím che nửa màn hình).
 */
export function Modal({
  title,
  children,
  onSubmit,
  submitText = 'Lưu dữ liệu',
  danger,
  onDelete,
  wide,
  footerExtra,
  noValidate,
  dirty,
  status,
  focusInput,
}: {
  title: string;
  children: ReactNode;
  onSubmit?: () => Promise<void> | void;
  submitText?: string;
  danger?: boolean;
  onDelete?: () => void;
  wide?: boolean;
  footerExtra?: ReactNode;
  /** Tắt kiểm tra gốc của trình duyệt khi biểu mẫu tự kiểm (biểu mẫu bản ghi). */
  noValidate?: boolean;
  /** Biểu mẫu có thay đổi chưa lưu → Esc/×/Hủy hỏi "Bỏ các thay đổi chưa lưu?" trước khi đóng. */
  dirty?: boolean;
  /** Dòng trạng thái bên trái chân hộp thoại (tóm tắt lỗi biểu mẫu). */
  status?: ReactNode;
  /** Đặt con trỏ vào ô nhập đầu tiên khi mở; mặc định chỉ hộp thoại có nút lưu (`onSubmit`). Hộp thoại tìm kiếm bật riêng. */
  focusInput?: boolean;
}) {
  const close = useStore((s) => s.closeDialog);
  const { modal } = AntApp.useApp();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [formId] = useState(() => 'ui-dialog-form-' + ++formSeq);
  const formRef = useRef<HTMLFormElement>(null);
  const asking = useRef(false);
  const screens = Grid.useBreakpoint();
  const full = screens.sm === false;
  const requestClose = () => {
    if (!dirty) return close();
    if (asking.current) return;
    asking.current = true;
    modal.confirm({
      title: 'Bỏ các thay đổi chưa lưu?',
      content: 'Các thông tin vừa nhập sẽ không được lưu.',
      centered: true,
      okText: 'Bỏ thay đổi',
      okButtonProps: { danger: true },
      cancelText: 'Tiếp tục nhập',
      focusable: { autoFocusButton: 'cancel' },
      onOk: close,
      afterClose: () => (asking.current = false),
    });
  };
  const footer = (
    <div className="ui-modal-foot">
      {error ? <Alert className="ui-form-error" type="error" showIcon title={error} /> : null}
      <Flex className="ui-modal-footer" gap={8} wrap justify="flex-end" align="center">
        {onDelete || status ? (
          <Flex className="ui-modal-footer-start" gap={8} wrap align="center">
            {onDelete ? (
              <Button danger className="ui-modal-delete" onClick={onDelete}>
                Xóa
              </Button>
            ) : null}
            {status}
          </Flex>
        ) : null}
        {footerExtra}
        <Button onClick={requestClose}>{onSubmit ? 'Hủy' : 'Đóng'}</Button>
        {onSubmit ? (
          <Button type="primary" danger={danger} htmlType="submit" form={formId} loading={busy}>
            {submitText}
          </Button>
        ) : null}
      </Flex>
    </div>
  );
  return (
    <AntModal
      open
      title={title}
      onCancel={requestClose}
      footer={footer}
      width={full ? '100%' : wide ? 880 : 640}
      centered={!full}
      className={'ui-modal' + (full ? ' ui-modal-full' : '')}
      mask={{ closable: false }}
      closable={{ 'aria-label': 'Đóng cửa sổ' }}
      afterOpenChange={(open) => {
        // người dùng đã kịp bấm vào một ô trong lúc hộp thoại đang mở ra → không giành lại con trỏ (mất phím đang gõ)
        const form = formRef.current;
        if (open && (focusInput ?? !!onSubmit) && !full && form && !form.contains(document.activeElement)) form.querySelector<HTMLElement>(FIRST_INPUT)?.focus();
      }}
    >
      <form
        ref={formRef}
        id={formId}
        noValidate={noValidate}
        onSubmit={async (e) => {
          e.preventDefault();
          if (!onSubmit || busy) return;
          setError('');
          setBusy(true);
          try {
            await onSubmit();
          } catch (err) {
            setError((err as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {children}
      </form>
    </AntModal>
  );
}

export function DialogHost() {
  const dialog = useStore((s) => s.dialog);
  return dialog ? <Fragment key={dialog.key}>{dialog.node}</Fragment> : null;
}

/** Hộp xác nhận (thay window.confirm — Phụ lục D #12). */
export function confirmDialog(opts: { title: string; body: ReactNode; submit: string; danger?: boolean; onConfirm: () => Promise<void> | void }) {
  useStore.getState().openDialog(
    <Modal title={opts.title} submitText={opts.submit} danger={opts.danger} onSubmit={opts.onConfirm}>
      <p className="ui-dialog-text">{opts.body}</p>
    </Modal>,
  );
}

/* ───────── biểu mẫu ───────── */

/** Lưới trường 2 cột (1 cột trên điện thoại). */
export function FormGrid({ children }: { children: ReactNode }) {
  return (
    <Form layout="vertical" component={false}>
      <AntRow gutter={[16, 0]} className="ui-form-grid">
        {children}
      </AntRow>
    </Form>
  );
}
export function FormField({
  label,
  required,
  error,
  wide,
  htmlFor,
  extra,
  children,
}: {
  label: string;
  required?: boolean;
  error?: string;
  wide?: boolean;
  htmlFor?: string;
  /** Dòng phụ dưới ô (gợi ý số tiền "≈ … tỷ"). */
  extra?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Col xs={24} md={wide ? 24 : 12}>
      <Form.Item className="ui-field" label={label} required={required} htmlFor={htmlFor} validateStatus={error ? 'error' : undefined} help={error || undefined} extra={extra || undefined}>
        {children}
      </Form.Item>
    </Col>
  );
}

/** Nút mở bản ghi (v8 `recordLink`). */
export function RecordLink({ row, label, onOpen }: { row: Row; label?: string; onOpen: (row: Row) => void }) {
  return <TextBtn onClick={() => onOpen(row)}>{label ?? shortRow(row)}</TextBtn>;
}
