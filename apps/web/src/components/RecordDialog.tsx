/**
 * Port `recordEditor` + `displayFields` + `lookupField` + `suggestField` + `formNote` + `relatedEditor` + `bindBidEditor`,
 * `projectEditor`, `removeEntry` của v8 (PLAN §8.5). Lỗi hiện trong hộp thoại như v8; thông điệp do máy chủ (hàm shared) sinh.
 */
import { useMemo, useState, type ReactNode } from 'react';
import {
  C,
  CHILD_REGISTERS,
  Dataset,
  FINANCE_PROJECT_FIELDS,
  PROJECT_FORM_NOTE,
  REGISTER_MODULE,
  assertDeletable,
  bidKeys,
  dateText,
  formDefaults,
  formNote,
  forecastLine,
  monetary,
  numeric,
  refsFor,
  registers,
  shortRow,
  stepLabel,
  validLink,
  vnd,
  wfFields,
  type FieldDef,
  type ModuleKey,
  type Row,
} from '@goithau/shared';
import { Btn, Modal, confirmDialog } from '../ui';
import { act, canNow, itemsOf, useStore } from '../store';
import { del, post, put, uuid } from '../lib/api';
import { formatNumberInput, parseNumberInput } from '../lib/num';
import { RegisterTable } from './RegisterTable';
import { AttachmentPanel } from './AttachmentPanel';

const moduleOf = (type: string) => (type === 'project' ? 'project' : REGISTER_MODULE[type]) as ModuleKey;

function datasetFor(projectId?: string) {
  const s = useStore.getState();
  return new Dataset(itemsOf(s, projectId ? [projectId] : []), s.boot?.serverToday ?? '');
}

/** Mở bản ghi (v8 `inspect`): sửa nếu có quyền Sửa, ngược lại xem chi tiết. */
export async function openRecord(row: Row) {
  const s = useStore.getState();
  if (row.type === 'project') return openProjectEditor(row);
  if (row.project && !s.bundles[row.project]) await s.loadBundle(row.project);
  const fresh = datasetFor(row.project).lookup(row.id) ?? row;
  s.openDialog(<RecordEditor type={row.type} existing={fresh} projectId={row.project!} />);
}

/** "Thêm …": chưa chọn gói → hộp chọn gói (v8 `recordEditor` không có gói). */
export async function newRecord(type: string, projectId?: string, context?: { parentId?: string }) {
  const s = useStore.getState();
  if (!projectId) {
    const choices = s.projects.filter((p) => canNow(p.id, moduleOf(type), 'edit'));
    if (!choices.length) {
      if (s.boot?.user.canCreateProject)
        s.openDialog(
          <Modal title="Tạo gói thầu trước" submitText="Thêm gói thầu" onSubmit={() => openProjectEditor()}>
            <p className="dialog-text">Bản ghi nghiệp vụ cần gắn với một gói thầu.</p>
          </Modal>,
        );
      else s.toast('Bạn chưa được phân quyền nhập liệu ở gói thầu nào.');
      return;
    }
    s.openDialog(<ChooseProject choices={choices} onChoose={(id) => newRecord(type, id, context)} />);
    return;
  }
  if (!s.bundles[projectId]) await s.loadBundle(projectId);
  s.openDialog(<RecordEditor type={type} existing={null} projectId={projectId} context={context} />);
}

function ChooseProject({ choices, onChoose }: { choices: Row[]; onChoose: (id: string) => void }) {
  const [value, setValue] = useState('');
  return (
    <Modal title="Chọn gói thầu" submitText="Tiếp tục" onSubmit={() => (value ? onChoose(value) : Promise.reject(new Error('Vui lòng nhập gói thầu.')))}>
      <label className="field">
        <span>Gói thầu *</span>
        <select required value={value} onChange={(e) => setValue(e.target.value)}>
          <option value="">Chọn gói thầu</option>
          {choices.map((p) => (
            <option key={p.id} value={p.id}>
              {shortRow(p)}
            </option>
          ))}
        </select>
      </label>
    </Modal>
  );
}

/* ───────────── ô nhập theo 12 kiểu trường ───────────── */

type Values = Record<string, any>;

export function FieldInput({ field, value, onChange, ds, parent, record, disabled }: { field: FieldDef; value: any; onChange: (v: any) => void; ds: Dataset; parent: Row | null; record: Row | null; disabled?: boolean }) {
  const { key, type, options, required } = field;
  const common = { name: key, required, disabled, id: 'f-' + key };
  if (type === 'select')
    return (
      <select {...common} value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
        {!value || !required ? <option value="">Chọn</option> : null}
        {options!.map((v) => (
          <option key={v} value={v}>
            {key === 'bidStep' ? stepLabel(v) : v}
          </option>
        ))}
      </select>
    );
  if (type === 'ref') {
    const choices = refsFor(ds, parent, field.source!).filter((r) => r.id !== record?.id);
    const selected = choices.some((r) => r.id === value);
    return (
      <select {...common} data-ref={field.source} value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
        <option value="">{'Chọn ' + field.label.toLocaleLowerCase('vi')}</option>
        {value && !selected ? <option value={value}>{shortRow(ds.lookup(value))}</option> : null}
        {choices.map((r) => (
          <option key={r.id} value={r.id}>
            {shortRow(r)}
          </option>
        ))}
      </select>
    );
  }
  if (type === 'suggest')
    return (
      <>
        <input {...common} list={'option-' + key} value={value ?? ''} maxLength={1000} onChange={(e) => onChange(e.target.value)} />
        <datalist id={'option-' + key}>
          {options!.map((v) => (
            <option key={v} value={v} />
          ))}
        </datalist>
      </>
    );
  if (type === 'textarea') return <textarea {...common} maxLength={8000} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />;
  if (numeric.has(type)) return <NumberInput {...common} type={type} value={value} onChange={onChange} />;
  return <input {...common} type={type} value={value ?? ''} maxLength={['text', 'url'].includes(type) ? 1000 : undefined} onChange={(e) => onChange(e.target.value)} />;
}

/** Ô số: hiển thị vi-VN, chấp nhận "1.000.000" và "12,5"; tiền là số nguyên. */
function NumberInput({ type, value, onChange, ...rest }: { type: string; value: any; onChange: (v: any) => void; name: string; required?: boolean; disabled?: boolean; id: string }) {
  const [text, setText] = useState(formatNumberInput(value, type));
  return (
    <input
      {...rest}
      inputMode={monetary.has(type) ? 'numeric' : 'decimal'}
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        onChange(parseNumberInput(e.target.value, type));
      }}
      onBlur={() => setText(formatNumberInput(parseNumberInput(text, type), type))}
    />
  );
}

/** Lưới trường (v8 `displayFields`). */
export function FieldGrid({ fields, values, setValue, ds, parent, record, hidden = () => false, mark = () => false, disabledKeys = [] }: {
  fields: FieldDef[];
  values: Values;
  setValue: (k: string, v: any) => void;
  ds: Dataset;
  parent: Row | null;
  record: Row | null;
  hidden?: (f: FieldDef) => boolean;
  mark?: (f: FieldDef) => boolean;
  disabledKeys?: string[];
}) {
  return (
    <div className="form-grid">
      {fields.map((f) => (
        <label key={f.key} className={'field ' + (f.type === 'textarea' ? 'wide' : '')} hidden={hidden(f)} htmlFor={'f-' + f.key}>
          <span>
            {f.label}
            {f.required || mark(f) ? ' *' : ''}
          </span>
          <FieldInput field={f} value={values[f.key]} onChange={(v) => setValue(f.key, v)} ds={ds} parent={parent} record={record} disabled={hidden(f) || disabledKeys.includes(f.key)} />
        </label>
      ))}
    </div>
  );
}

/** Xem chi tiết (displayFields readonly). */
export function ReadonlyFields({ fields, values, ds }: { fields: FieldDef[]; values: Values; ds: Dataset }) {
  return (
    <div className="record-details">
      {fields.map(({ key, label, type }) => {
        const value = values[key] ?? '';
        let formatted: ReactNode;
        if (type === 'ref') formatted = shortRow(ds.lookup(value));
        else if (key === 'bidStep' && value) formatted = stepLabel(value);
        else if (type === 'url')
          formatted = validLink(value) ? (
            <a href={value} target="_blank" rel="noopener noreferrer">
              Mở hồ sơ
            </a>
          ) : (
            '—'
          );
        else if (type === 'date') formatted = dateText(value);
        else if (value === '' || value === null) formatted = '—';
        else if (numeric.has(type)) formatted = vnd(value) + (type === 'percent' ? '%' : '');
        else formatted = String(value);
        return (
          <div key={key} className={type === 'textarea' ? 'wide log' : ''}>
            <small>{label}</small>
            {formatted}
          </div>
        );
      })}
    </div>
  );
}

/** Payload gửi API: chỉ trường trên biểu mẫu; trường bị ẩn/khóa (đấu thầu khi không phải hồ sơ thầu…) bỏ như v8 (disabled → không có trong FormData). */
function payloadOf(fields: FieldDef[], values: Values, hidden: (f: FieldDef) => boolean) {
  const out: Record<string, unknown> = {};
  for (const f of fields) if (!hidden(f)) out[f.key] = values[f.key] ?? '';
  return out;
}

export function RecordEditor({ type, existing, projectId, context }: { type: string; existing: Row | null; projectId: string; context?: { parentId?: string } }) {
  const config = registers[type]!;
  const projects = useStore((s) => s.projects);
  const bundles = useStore((s) => s.bundles);
  const today = useStore((s) => s.boot?.serverToday ?? '');
  const ds = useMemo(() => new Dataset(itemsOf({ projects, bundles }, [projectId]), today), [projects, bundles, projectId, today]);
  const p = ds.lookup(projectId) ?? null;
  const module = moduleOf(type);
  const canEdit = canNow(projectId, module, 'edit');
  const canDelete = canNow(projectId, module, 'delete') && type !== 'gates';
  const edit = wfFields(type, existing);
  const [values, setValues] = useState<Values>(() => ({ ...formDefaults(type, { ...(existing ?? {}), ...(context?.parentId ? { parentId: context.parentId } : {}) }) }));
  const setValue = (k: string, v: any) => setValues((cur) => ({ ...cur, [k]: v }));
  const isBid = values.kind === 'Hồ sơ thầu';
  const hidden = (f: FieldDef) => type === 'docs' && bidKeys.has(f.key) && (!isBid || (f.key === 'directMode' && values.bidMethod !== 'Chỉ định'));
  const mark = (f: FieldDef) => ['bidMethod', 'bidChannel', 'bidStep'].includes(f.key) && isBid;
  const notes = formNote(ds, type, existing);
  const close = useStore((s) => s.closeDialog);

  if (!canEdit) {
    return (
      <Modal title={existing?.title ?? config.label}>
        <ReadonlyFields fields={config.fields} values={existing ?? {}} ds={ds} />
        {existing ? <AttachmentPanel projectId={projectId} recordType={type} recordId={existing.id} canEdit={false} canDelete={false} /> : null}
      </Modal>
    );
  }

  const submit = async () => {
    const fields = payloadOf(edit, values, hidden);
    if (existing) await act(() => put(`/projects/${projectId}/records/${type}/${existing.id}`, { fields, version: existing.version }), 'Đã lưu dữ liệu.');
    else await act(() => post(`/projects/${projectId}/records/${type}`, { fields, requestId: uuid() }), 'Đã lưu dữ liệu.');
    close();
    if (context?.parentId) {
      const parent = datasetFor(projectId).lookup(context.parentId);
      if (parent) void openRecord(parent);
    }
  };

  const onDelete =
    existing && canDelete
      ? () => {
          try {
            assertDeletable(ds, existing);
          } catch (e) {
            useStore.getState().toast((e as Error).message);
            return;
          }
          confirmDialog({
            title: 'Xác nhận xóa',
            body: (
              <>
                Xóa <strong>{existing.title}</strong>?
              </>
            ),
            submit: 'Xóa dữ liệu',
            danger: true,
            onConfirm: async () => {
              await act(() => del(`/projects/${projectId}/records/${type}/${existing.id}`, { version: existing.version }), 'Đã lưu dữ liệu.');
              close();
            },
          });
        }
      : undefined;

  return (
    <Modal title={existing ? 'Cập nhật · ' + config.label : config.add} onSubmit={submit} onDelete={onDelete} wide>
      {notes.map((n, i) => (
        <p className="notes" key={i}>
          {n}
        </p>
      ))}
      <FieldGrid fields={edit} values={values} setValue={setValue} ds={ds} parent={p} record={existing ? { ...existing, type } : ({ type } as Row)} hidden={hidden} mark={mark} />
      {type === 'docs' && isBid ? (
        <p className="notes" data-forecast>
          {forecastLine(values as Row, today)}
        </p>
      ) : null}
      {existing ? <RelatedEditor type={type} existing={existing} ds={ds} /> : null}
      {existing ? <AttachmentPanel projectId={projectId} recordType={type} recordId={existing.id} canEdit={canEdit} canDelete={canNow(projectId, module, 'delete')} /> : null}
    </Modal>
  );
}

/** Sổ con trong biểu mẫu cha (v8 `relatedEditor`): lộ trình / đợt / báo cáo. */
function RelatedEditor({ type, existing, ds }: { type: string; existing: Row; ds: Dataset }) {
  const children = CHILD_REGISTERS[type] ?? [];
  return (
    <>
      {children.map((child) => {
        const rows = ds.projectRows(existing.project, child).filter((r) => r.parentId === existing.id);
        return (
          <section className="related-editor" key={child}>
            <div className="panel-head">
              <h3>{registers[child]!.label}</h3>
              {canNow(existing.project, moduleOf(child), 'edit') ? (
                <Btn icon="plus" onClick={() => newRecord(child, existing.project, { parentId: existing.id })}>
                  {registers[child]!.add}
                </Btn>
              ) : null}
            </div>
            <RegisterTable ds={ds} type={child} rows={rows} />
          </section>
        );
      })}
    </>
  );
}

/* ───────────── Gói thầu (v8 projectEditor) ───────────── */

export function openProjectEditor(existing?: Row) {
  useStore.getState().openDialog(<ProjectEditor existing={existing ?? null} />);
}

function ProjectEditor({ existing }: { existing: Row | null }) {
  const close = useStore((s) => s.closeDialog);
  const navigateTo = useStore((s) => s.navigate);
  const ds = useMemo(() => new Dataset(itemsOf(useStore.getState(), existing ? [existing.id] : []), useStore.getState().boot?.serverToday ?? ''), [existing]);
  const financeView = existing ? canNow(existing.id, 'finance', 'view') : true;
  const financeEdit = existing ? canNow(existing.id, 'finance', 'edit') : true;
  const all = wfFields('project', existing);
  const fields = all.filter((f) => financeView || !FINANCE_PROJECT_FIELDS.includes(f.key));
  const [values, setValues] = useState<Values>(() => formDefaults('project', existing ?? {}));
  const canDelete = existing && canNow(existing.id, 'project', 'delete');
  const submit = async () => {
    const payload = payloadOf(fields, values, () => false);
    if (existing) {
      await act(() => put(`/projects/${existing.id}`, { fields: payload, version: existing.version }), 'Đã lưu dữ liệu.');
      close();
      navigateTo?.(`/projects/${existing.id}`);
    } else {
      const r = await act(() => post<{ id: string; recordPatch: any }>('/projects', { fields: payload, requestId: uuid() }), 'Đã lưu dữ liệu.');
      await useStore.getState().load();
      close();
      navigateTo?.(`/projects/${r.id}`);
    }
  };
  const onDelete = canDelete
    ? () => {
        const total = ds.projectRows(existing!.id).length;
        confirmDialog({
          title: 'Xác nhận xóa',
          body: (
            <>
              Xóa <strong>{existing!.title}</strong> và {total} bản ghi nghiệp vụ?
            </>
          ),
          submit: 'Xóa dữ liệu',
          danger: true,
          onConfirm: async () => {
            await act(() => del(`/projects/${existing!.id}`, { version: existing!.version }), 'Đã lưu dữ liệu.');
            close();
            navigateTo?.('/projects');
          },
        });
      }
    : undefined;
  return (
    <Modal title={existing ? 'Sửa thông tin gói thầu' : 'Thêm gói thầu'} submitText="Lưu gói thầu" onSubmit={submit} onDelete={onDelete} wide>
      <FieldGrid
        fields={fields}
        values={values}
        setValue={(k, v) => setValues((c) => ({ ...c, [k]: v }))}
        ds={ds}
        parent={existing}
        record={existing}
        disabledKeys={financeEdit ? [] : FINANCE_PROJECT_FIELDS}
      />
      <p className="notes">{PROJECT_FORM_NOTE}</p>
      {!financeEdit && financeView ? <p className="notes">Bạn không có quyền sửa nhóm trường giá trị — hệ thống giữ nguyên các giá trị này.</p> : null}
      {existing ? <AttachmentPanel projectId={existing.id} recordType="project" recordId={existing.id} canEdit={canNow(existing.id, 'project', 'edit')} canDelete={canNow(existing.id, 'project', 'delete')} /> : null}
    </Modal>
  );
}

export { C };
