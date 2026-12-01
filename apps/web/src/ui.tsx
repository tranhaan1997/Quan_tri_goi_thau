/**
 * Khối giao diện dùng chung — port các hàm dựng HTML của v8 (`icon`, `pill`, `kpi`, `heading`, `panel`, `track`, `table`,
 * `select`, `searchBox`, `scopeSelect`, `stagePill`, `empty`, `toast`, `modal`) sang React, giữ nguyên lớp CSS v8
 * (styles/legacy.css) để bố cục, màu và nhãn giống hệt bản v8 (PLAN §8.1, §8.5).
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { C, STAGE_TONES, iconPaths, shortRow, tone, type Row } from '@goithau/shared';
import { useStore } from './store';

export function Icon({ name }: { name: string }) {
  return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: iconPaths[name] ?? '' }} />;
}

export function Pill({ value, color }: { value: ReactNode; color?: string }) {
  const c = color ?? tone(value);
  return <span className={'pill ' + c}>{value}</span>;
}
export const StagePill = ({ stage }: { stage: number }) => <Pill value={C.stages[stage]} color={STAGE_TONES[stage]} />;

export function Track({ percent, label }: { percent: number; label: string }) {
  return (
    <div className="track" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
      <div className="fill" style={{ width: percent + '%' }} />
    </div>
  );
}

export function Kpi({ title, value, foot, icon, color = '' }: { title: string; value: ReactNode; foot: ReactNode; icon: string; color?: string }) {
  return (
    <article className="kpi">
      <span className={'tile ' + color}>
        <Icon name={icon} />
      </span>
      <h3>{title}</h3>
      <strong>{value}</strong>
      <small>{foot}</small>
    </article>
  );
}

export function PageHead({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="pagehead">
      <div>
        <h1>{title}</h1>
        {subtitle ? <p>{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function Panel({ title, subtitle, action, children, className = '' }: { title: string; subtitle?: ReactNode; action?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <section className={'panel ' + className}>
      <header className="panel-head">
        <div>
          <h2>{title}</h2>
          {subtitle ? <p>{subtitle}</p> : null}
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

export const NO_ROWS = 'Chưa có bản ghi phù hợp.';
export const Empty = ({ message = NO_ROWS }: { message?: string }) => <div className="empty">{message}</div>;

/** v8 `table(heads, rows)` — trống → "Chưa có bản ghi phù hợp." */
export function Table({ heads, children, count, className = '' }: { heads: ReactNode[]; children: ReactNode; count: number; className?: string }) {
  if (!count) return <Empty />;
  return (
    <div className={'table-scroll ' + className}>
      <table>
        <thead>
          <tr>
            {heads.map((h, i) => (
              <th scope="col" key={i}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function Btn({ children, onClick, icon, kind = '', disabled, title, type = 'button' }: { children?: ReactNode; onClick?: () => void; icon?: string; kind?: string; disabled?: boolean; title?: string; type?: 'button' | 'submit' }) {
  return (
    <button type={type} className={'btn ' + kind} onClick={onClick} disabled={disabled} title={title}>
      {icon ? <Icon name={icon} /> : null}
      {children}
    </button>
  );
}
export function IconBtn({ icon, label, onClick }: { icon: string; label: string; onClick?: () => void }) {
  return (
    <button type="button" className="icon-btn" title={label} aria-label={label} onClick={onClick}>
      <Icon name={icon} />
    </button>
  );
}
export function TextBtn({ children, onClick }: { children: ReactNode; onClick?: () => void }) {
  return (
    <button type="button" className="text-btn" onClick={onClick}>
      {children}
    </button>
  );
}

/** v8 `select(name,label,entries,selected)` cho bộ lọc. */
export function FilterSelect({ label, entries, value, onChange }: { label: string; entries: (readonly [string, string] | string[])[]; value: string; onChange: (v: string) => void }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      {entries.map(([k, t]) => (
        <option key={k} value={k}>
          {t}
        </option>
      ))}
    </select>
  );
}
/** Ô tìm (bỏ dấu ở hàm lọc), giữ con trỏ khi gõ. */
export function SearchBox({ placeholder, value, onChange }: { placeholder: string; value: string; onChange: (v: string) => void }) {
  return <input className="searchbox" type="search" aria-label={placeholder} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />;
}
/** v8 `scopeSelect()`: "Lọc gói thầu". */
export function ScopeSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const projects = useStore((s) => s.projects);
  return <FilterSelect label="Lọc gói thầu" value={value} onChange={onChange} entries={[['', 'Tất cả gói thầu'], ...projects.map((p) => [p.id, shortRow(p)] as const)]} />;
}

/** Toast kiểu v8 (#toast, 4,2 giây). */
export function Toast() {
  const text = useStore((s) => s.toastText);
  const key = useStore((s) => s.toastKey);
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!key) return;
    setShow(true);
    const t = setTimeout(() => setShow(false), 4200);
    return () => clearTimeout(t);
  }, [key]);
  return (
    <div id="toast" role="status" aria-live="polite" className={show ? 'show' : ''}>
      {text}
    </div>
  );
}

/** Hộp thoại kiểu v8 (`modal`): <dialog> + .modal-head/.modal-form/.modal-footer; lỗi hiện trong .form-error. */
export function Modal({
  title,
  children,
  onSubmit,
  submitText = 'Lưu dữ liệu',
  danger,
  onDelete,
  wide,
  footerExtra,
}: {
  title: string;
  children: ReactNode;
  onSubmit?: () => Promise<void> | void;
  submitText?: string;
  danger?: boolean;
  onDelete?: () => void;
  wide?: boolean;
  footerExtra?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const close = useStore((s) => s.closeDialog);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) {
      if (typeof d.showModal === 'function') d.showModal();
      else d.setAttribute('open', ''); // jsdom (test) không có showModal
    }
    const onCancel = (e: Event) => {
      e.preventDefault();
      close();
    };
    d?.addEventListener('cancel', onCancel);
    return () => d?.removeEventListener('cancel', onCancel);
  }, [close]);
  return (
    <dialog ref={ref} aria-labelledby="dialog-title" className={wide ? 'ui-wide-dialog' : ''}>
      <header className="modal-head">
        <h2 id="dialog-title">{title}</h2>
        <IconBtn icon="close" label="Đóng cửa sổ" onClick={close} />
      </header>
      <form
        className="modal-form"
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
        <p className="form-error" role="alert">
          {error}
        </p>
        <footer className="modal-footer">
          {onDelete ? (
            <Btn kind="danger" onClick={onDelete}>
              Xóa
            </Btn>
          ) : null}
          {footerExtra}
          <Btn onClick={close}>{onSubmit ? 'Hủy' : 'Đóng'}</Btn>
          {onSubmit ? (
            <button className={'btn ' + (danger ? 'danger' : 'primary')} type="submit" disabled={busy}>
              {submitText}
            </button>
          ) : null}
        </footer>
      </form>
    </dialog>
  );
}

export function DialogHost() {
  const dialog = useStore((s) => s.dialog);
  return dialog ? <div key={dialog.key}>{dialog.node}</div> : null;
}

/** Hộp xác nhận (thay window.confirm — Phụ lục D #12). */
export function confirmDialog(opts: { title: string; body: ReactNode; submit: string; danger?: boolean; onConfirm: () => Promise<void> | void }) {
  useStore.getState().openDialog(
    <Modal title={opts.title} submitText={opts.submit} danger={opts.danger} onSubmit={opts.onConfirm}>
      <p className="dialog-text">{opts.body}</p>
    </Modal>,
  );
}

/** Nút mở bản ghi (v8 `recordLink`). */
export function RecordLink({ row, label, onOpen }: { row: Row; label?: string; onOpen: (row: Row) => void }) {
  return <TextBtn onClick={() => onOpen(row)}>{label ?? shortRow(row)}</TextBtn>;
}
