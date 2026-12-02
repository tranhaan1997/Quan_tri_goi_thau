/**
 * Port `recordEditor` + `displayFields` + `lookupField` + `suggestField` + `formNote` + `relatedEditor` + `bindBidEditor`,
 * `projectEditor`, `removeEntry` của v8 (PLAN §8.5). Lỗi hiện trong hộp thoại như v8; thông điệp do máy chủ (hàm shared) sinh.
 * Ô nhập dùng antd (quyết định T14): Select có tìm kiếm bỏ dấu, AutoComplete cho trường gợi ý, DatePicker dd/mm/yyyy
 * (giá trị gửi API vẫn `YYYY-MM-DD`). Trường bắt buộc kiểm ngay trên biểu mẫu với đúng thông điệp của v8
 * (`validatedFields`: "Vui lòng nhập …") — thay cho kiểm tra `required` của trình duyệt ở bản v8.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AutoComplete, Button, DatePicker, Descriptions, Input, Select, type InputRef } from 'antd';
import dayjs from 'dayjs';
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
import { Btn, FormField, FormGrid, Modal, Note, SubSection, confirmDialog, normFilter } from '../ui';
import { act, canNow, itemsOf, useStore } from '../store';
import { del, post, put, uuid } from '../lib/api';
import { amountHint, formatNumberInput, liveNumberInput } from '../lib/num';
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
            <p className="ui-dialog-text">Bản ghi nghiệp vụ cần gắn với một gói thầu.</p>
          </Modal>,
        );
      else s.toast('Bạn chưa được phân quyền nhập liệu ở gói thầu nào.', 'warning');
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
      <FormGrid>
        <FormField label="Gói thầu" required wide htmlFor="f-choose-project">
          <Select
            id="f-choose-project"
            value={value || undefined}
            placeholder="Chọn gói thầu"
            onChange={(v) => setValue(v ?? '')}
            options={choices.map((p) => ({ value: p.id, label: shortRow(p) }))}
            showSearch={{ filterOption: normFilter }}
          />
        </FormField>
      </FormGrid>
    </Modal>
  );
}

/* ───────────── ô nhập theo 12 kiểu trường ───────────── */

type Values = Record<string, any>;

export function FieldInput({ field, value, onChange, ds, parent, record, disabled, invalid }: { field: FieldDef; value: any; onChange: (v: any) => void; ds: Dataset; parent: Row | null; record: Row | null; disabled?: boolean; invalid?: boolean }) {
  const { key, type, options, required } = field;
  const id = 'f-' + key;
  const status = invalid ? ('error' as const) : undefined;
  if (type === 'select')
    return (
      <Select
        id={id}
        status={status}
        disabled={disabled}
        value={value || undefined}
        placeholder="Chọn"
        allowClear={!required}
        onChange={(v) => onChange(v ?? '')}
        options={options!.map((v) => ({ value: v, label: key === 'bidStep' ? stepLabel(v) : v }))}
        showSearch={{ filterOption: normFilter }}
      />
    );
  if (type === 'ref') {
    const choices = refsFor(ds, parent, field.source!).filter((r) => r.id !== record?.id);
    const selected = choices.some((r) => r.id === value);
    return (
      <Select
        id={id}
        status={status}
        disabled={disabled}
        data-ref={field.source}
        value={value || undefined}
        placeholder={'Chọn ' + field.label.toLocaleLowerCase('vi')}
        allowClear
        onChange={(v) => onChange(v ?? '')}
        options={[...(value && !selected ? [{ value, label: shortRow(ds.lookup(value)) }] : []), ...choices.map((r) => ({ value: r.id, label: shortRow(r) }))]}
        showSearch={{ filterOption: normFilter }}
      />
    );
  }
  if (type === 'suggest')
    return (
      <AutoComplete
        id={id}
        status={status}
        disabled={disabled}
        value={value ?? ''}
        onChange={(v) => onChange(v)}
        options={options!.map((v) => ({ value: v }))}
        showSearch={{ filterOption: (input, option) => normFilter(input, { label: option?.value as string }) }}
      >
        <Input maxLength={1000} />
      </AutoComplete>
    );
  if (type === 'textarea') return <Input.TextArea id={id} status={status} disabled={disabled} maxLength={8000} autoSize={{ minRows: 3, maxRows: 12 }} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />;
  if (numeric.has(type)) return <NumberInput id={id} status={status} disabled={disabled} type={type} value={value} onChange={onChange} />;
  if (type === 'date') {
    const d = value ? dayjs(value) : null;
    return (
      <DatePicker
        id={id}
        status={status}
        disabled={disabled}
        className="ui-date"
        style={{ width: '100%' }}
        format="DD/MM/YYYY"
        placeholder="dd/mm/yyyy"
        value={d && d.isValid() ? d : null}
        onChange={(v) => onChange(v ? v.format('YYYY-MM-DD') : '')}
      />
    );
  }
  return <Input id={id} status={status} disabled={disabled} type={type === 'url' ? 'url' : 'text'} value={value ?? ''} maxLength={['text', 'url'].includes(type) ? 1000 : undefined} onChange={(e) => onChange(e.target.value)} />;
}

/**
 * Ô số kiểu Việt Nam, định dạng ngay khi gõ (T21, `liveNumberInput`): dấu chấm hàng nghìn tự chèn, dấu phẩy thập phân, con trỏ
 * giữ sau chữ số vừa gõ; rời ô thì chuẩn hoá (`formatNumberInput`). Tiền là số nguyên.
 */
function NumberInput({ type, value, onChange, ...rest }: { type: string; value: any; onChange: (v: any) => void; id: string; disabled?: boolean; status?: 'error' }) {
  const ref = useRef<InputRef>(null);
  // `caret` −1: không đặt lại con trỏ. Luôn tạo đối tượng mới để React vẽ lại cả khi chuỗi không đổi (ký tự bị bỏ qua).
  const [view, setView] = useState(() => ({ text: formatNumberInput(value, type), caret: -1 }));
  const emitted = useRef<unknown>(value);
  const lastKey = useRef('');
  const pasted = useRef<string | undefined>(undefined);
  const composing = useRef<string | null>(null);
  // giá trị đổi từ bên ngoài (không phải do ô này gõ) → hiển thị lại
  useEffect(() => {
    if (value !== emitted.current) {
      emitted.current = value;
      setView({ text: formatNumberInput(value, type), caret: -1 });
    }
  }, [value, type]);
  useLayoutEffect(() => {
    const el = ref.current?.input;
    if (view.caret >= 0 && el && document.activeElement === el) el.setSelectionRange(view.caret, view.caret);
  }, [view]);
  const update = (prev: string, el: HTMLInputElement, opts: { inserted?: string; forward?: boolean } = {}) => {
    // phím "." hàng chữ số chính (Period) là phân cách hàng nghìn; bàn phím số / bàn phím ảo → dấu thập phân
    const r = liveNumberInput(prev, el.value, el.selectionStart ?? el.value.length, type, { ...opts, dotIsDecimal: lastKey.current !== 'Period' });
    setView({ text: r.text, caret: r.caret });
    emitted.current = r.value;
    onChange(r.value);
  };
  return (
    <Input
      {...rest}
      ref={ref}
      inputMode={monetary.has(type) ? 'numeric' : 'decimal'}
      value={view.text}
      onKeyDown={(e) => (lastKey.current = e.code)}
      onPaste={(e) => (pasted.current = e.clipboardData.getData('text'))}
      onCompositionStart={() => (composing.current = view.text)}
      onCompositionEnd={(e) => {
        const prev = composing.current ?? view.text;
        composing.current = null;
        update(prev, e.currentTarget);
      }}
      onChange={(e) => {
        if (composing.current !== null) return setView({ text: e.target.value, caret: -1 });
        const ne = e.nativeEvent as InputEvent;
        const inserted = typeof ne.data === 'string' ? ne.data : ne.inputType === 'insertFromPaste' ? pasted.current : undefined;
        update(view.text, e.target, { inserted, forward: ne.inputType === 'deleteContentForward' });
        lastKey.current = '';
        pasted.current = undefined;
      }}
      onBlur={() => setView({ text: formatNumberInput(emitted.current, type), caret: -1 })}
    />
  );
}

/** Lưới trường (v8 `displayFields`). Trường ẩn không hiển thị và không gửi lên (như `disabled` của v8). */
export function FieldGrid({ fields, values, setValue, ds, parent, record, hidden = () => false, mark = () => false, disabledKeys = [], errors = {} }: {
  fields: FieldDef[];
  values: Values;
  setValue: (k: string, v: any) => void;
  ds: Dataset;
  parent: Row | null;
  record: Row | null;
  hidden?: (f: FieldDef) => boolean;
  mark?: (f: FieldDef) => boolean;
  disabledKeys?: string[];
  errors?: Record<string, string>;
}) {
  return (
    <FormGrid>
      {fields
        .filter((f) => !hidden(f))
        .map((f) => (
          <FormField key={f.key} label={f.label} required={f.required || mark(f)} wide={f.type === 'textarea'} htmlFor={'f-' + f.key} error={errors[f.key]} extra={amountHint(values[f.key], f.type)}>
            <FieldInput field={f} value={values[f.key]} onChange={(v) => setValue(f.key, v)} ds={ds} parent={parent} record={record} disabled={disabledKeys.includes(f.key)} invalid={!!errors[f.key]} />
          </FormField>
        ))}
    </FormGrid>
  );
}

/** Xem chi tiết (displayFields readonly). */
export function ReadonlyFields({ fields, values, ds }: { fields: FieldDef[]; values: Values; ds: Dataset }) {
  return (
    <Descriptions
      className="ui-record-details"
      size="small"
      colon={false}
      layout="vertical"
      column={{ xs: 1, sm: 2 }}
      items={fields.map(({ key, label, type }) => {
        const value = values[key] ?? '';
        let formatted: ReactNode;
        if (type === 'ref') formatted = shortRow(ds.lookup(value));
        else if (key === 'bidStep' && value) formatted = stepLabel(value);
        else if (type === 'url')
          formatted = validLink(value) ? (
            <a className="ui-link" href={value} target="_blank" rel="noopener noreferrer">
              Mở hồ sơ
            </a>
          ) : (
            '—'
          );
        else if (type === 'date') formatted = dateText(value);
        else if (value === '' || value === null) formatted = '—';
        else if (numeric.has(type)) formatted = vnd(value) + (type === 'percent' ? '%' : '');
        else formatted = String(value);
        return { key, label, span: type === 'textarea' ? 'filled' : 1, children: <span className={type === 'textarea' ? 'ui-log' : undefined}>{formatted}</span> };
      })}
    />
  );
}

/** Payload gửi API: chỉ trường trên biểu mẫu; trường bị ẩn (đấu thầu khi không phải hồ sơ thầu…) bỏ như v8 (disabled → không có trong FormData). */
function payloadOf(fields: FieldDef[], values: Values, hidden: (f: FieldDef) => boolean) {
  const out: Record<string, unknown> = {};
  for (const f of fields) if (!hidden(f)) out[f.key] = values[f.key] ?? '';
  return out;
}

/**
 * Kiểm tra trên biểu mẫu thay cho `required`/`type=url` của trình duyệt ở v8: cùng điều kiện, cùng thông điệp máy chủ
 * (`validatedFields`). Trường bị khóa (không có quyền sửa) không kiểm — máy chủ giữ nguyên giá trị cũ.
 */
function checkFields(fields: FieldDef[], values: Values, skip: (f: FieldDef) => boolean): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const f of fields) {
    if (skip(f)) continue;
    const v = values[f.key];
    const empty = v === '' || v === null || v === undefined;
    if (f.required && empty) errors[f.key] = 'Vui lòng nhập ' + f.label.toLocaleLowerCase('vi') + '.';
    else if (f.type === 'url' && !empty && !validLink(v)) errors[f.key] = f.label + ' có giá trị không hợp lệ.';
  }
  return errors;
}
/** Có lỗi → cuộn trường lỗi đầu tiên vào giữa vùng cuộn của hộp thoại và đặt con trỏ vào đó; trả về true nếu hợp lệ. */
function passOrFocus(errors: Record<string, string>) {
  const first = Object.keys(errors)[0];
  if (!first) return true;
  const input = document.getElementById('f-' + first);
  (input?.closest('.ui-field') ?? input)?.scrollIntoView({ block: 'center' });
  input?.focus({ preventScroll: true });
  return false;
}

/** Tóm tắt lỗi ở chân hộp thoại (T20): số trường còn lỗi, bấm để tới trường lỗi đầu tiên; hết lỗi thì không hiện. */
function errorSummary(errors: Record<string, string>) {
  const n = Object.keys(errors).length;
  if (!n) return null;
  return (
    <Button type="link" danger className="ui-modal-status" onClick={() => passOrFocus(errors)}>
      Còn {n} trường cần nhập hoặc sửa lại
    </Button>
  );
}

/** `undefined`/`null`/`''` coi như nhau: gõ rồi xóa về như cũ thì không tính là thay đổi. */
const blank = (v: unknown) => (v === undefined || v === null ? '' : v);
/** Biểu mẫu có giá trị khác lúc mở (để hỏi trước khi bỏ thay đổi). */
function changed(values: Values, initial: Values) {
  return Object.keys({ ...initial, ...values }).some((k) => blank(values[k]) !== blank(initial[k]));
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
  const [initial] = useState<Values>(() => ({ ...formDefaults(type, { ...(existing ?? {}), ...(context?.parentId ? { parentId: context.parentId } : {}) }) }));
  const [values, setValues] = useState<Values>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const setValue = (k: string, v: any) => {
    setValues((cur) => ({ ...cur, [k]: v }));
    if (errors[k]) setErrors(({ [k]: _, ...rest }) => rest);
  };
  const isBid = values.kind === 'Hồ sơ thầu';
  const hidden = (f: FieldDef) => type === 'docs' && bidKeys.has(f.key) && (!isBid || (f.key === 'directMode' && values.bidMethod !== 'Chỉ định'));
  const mark = (f: FieldDef) => ['bidMethod', 'bidChannel', 'bidStep'].includes(f.key) && isBid;
  const notes = formNote(ds, type, existing);
  const close = useStore((s) => s.closeDialog);

  if (!canEdit) {
    return (
      <Modal title={existing?.title ?? config.label} wide>
        <ReadonlyFields fields={config.fields} values={existing ?? {}} ds={ds} />
        {existing ? <AttachmentPanel projectId={projectId} recordType={type} recordId={existing.id} canEdit={false} canDelete={false} /> : null}
      </Modal>
    );
  }

  const submit = async () => {
    const found = checkFields(edit, values, hidden);
    setErrors(found);
    if (!passOrFocus(found)) return;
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
            useStore.getState().toast((e as Error).message, 'error');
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
    <Modal title={existing ? 'Cập nhật · ' + config.label : config.add} onSubmit={submit} onDelete={onDelete} wide noValidate dirty={changed(values, initial)} status={errorSummary(errors)}>
      {notes.map((n, i) => (
        <Note key={i}>{n}</Note>
      ))}
      <FieldGrid fields={edit} values={values} setValue={setValue} ds={ds} parent={p} record={existing ? { ...existing, type } : ({ type } as Row)} hidden={hidden} mark={mark} errors={errors} />
      {type === 'docs' && isBid ? <Note data-forecast="">{forecastLine(values as Row, today)}</Note> : null}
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
          <SubSection
            key={child}
            className="ui-related"
            title={registers[child]!.label}
            action={
              canNow(existing.project, moduleOf(child), 'edit') ? (
                <Btn icon="plus" size="small" onClick={() => newRecord(child, existing.project, { parentId: existing.id })}>
                  {registers[child]!.add}
                </Btn>
              ) : null
            }
          >
            <RegisterTable ds={ds} type={child} rows={rows} size="small" />
          </SubSection>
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
  const [initial] = useState<Values>(() => formDefaults('project', existing ?? {}));
  const [values, setValues] = useState<Values>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const disabledKeys = financeEdit ? [] : FINANCE_PROJECT_FIELDS;
  const canDelete = existing && canNow(existing.id, 'project', 'delete');
  const submit = async () => {
    const found = checkFields(fields, values, (f) => disabledKeys.includes(f.key));
    setErrors(found);
    if (!passOrFocus(found)) return;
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
    <Modal
      title={existing ? 'Sửa thông tin gói thầu' : 'Thêm gói thầu'}
      submitText="Lưu gói thầu"
      onSubmit={submit}
      onDelete={onDelete}
      wide
      noValidate
      dirty={changed(values, initial)}
      status={errorSummary(errors)}
    >
      <FieldGrid
        fields={fields}
        values={values}
        setValue={(k, v) => {
          setValues((c) => ({ ...c, [k]: v }));
          if (errors[k]) setErrors(({ [k]: _, ...rest }) => rest);
        }}
        ds={ds}
        parent={existing}
        record={existing}
        disabledKeys={disabledKeys}
        errors={errors}
      />
      <Note>{PROJECT_FORM_NOTE}</Note>
      {!financeEdit && financeView ? <Note>Bạn không có quyền sửa nhóm trường giá trị — hệ thống giữ nguyên các giá trị này.</Note> : null}
      {existing ? <AttachmentPanel projectId={existing.id} recordType="project" recordId={existing.id} canEdit={canNow(existing.id, 'project', 'edit')} canDelete={canNow(existing.id, 'project', 'delete')} /> : null}
    </Modal>
  );
}

export { C };
