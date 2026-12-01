/** Port `catalogModule` + `catalogImporter` (v8): 6 danh mục, nhập CSV/XLSX có xem trước giống hệt nhập thật (máy chủ dryRun). */
import { useState } from 'react';
import { Button, Upload } from 'antd';
import { UploadOutlined } from '@ant-design/icons';
import { catalogTypes, registers, type Row } from '@goithau/shared';
import { Btn, FilterSelect, Loading, Modal, Note, PageHead, Panel, Stack, Toolbar } from '../../ui';
import { act, canNow, useStore } from '../../store';
import { post } from '../../lib/api';
import { readCatalogFile } from '../../lib/import-xlsx';
import { catalogTemplateCsvFile, catalogTemplateXlsx } from '../../lib/export-xlsx';
import { AddButton, ModuleScope, usePageDataset, useView } from '../../components/RegisterPage';
import { RegisterTable } from '../../components/RegisterTable';

export function CatalogModule({ p }: { p: Row | null }) {
  const [view, setView] = useView(p?.id ?? '');
  const projectId = p?.id ?? (view.scope || undefined);
  const { ds, loading } = usePageDataset(projectId, []);
  const body = (project: Row) => {
    const shown = catalogTypes.filter((t) => !view.type || view.type === t);
    return (
      <>
        <Toolbar>
          <FilterSelect label="Danh mục" entries={[['', 'Tất cả danh mục'], ...catalogTypes.map((t) => [t, registers[t]!.label] as const)]} value={view.type} onChange={(type) => setView({ type })} />
        </Toolbar>
        <Stack>
          {shown.map((type) => (
            <Panel
              key={type}
              title={registers[type]!.label}
              action={
                canNow(project.id, 'catalogs', 'edit') ? (
                  <>
                    <Btn icon="upload" onClick={() => useStore.getState().openDialog(<CatalogImport type={type} p={project} />)}>
                      Nhập CSV / Excel
                    </Btn>
                    <AddButton type={type} p={project} />
                  </>
                ) : undefined
              }
            >
              <RegisterTable ds={ds} type={type} rows={ds.projectRows(project.id, type)} />
            </Panel>
          ))}
        </Stack>
      </>
    );
  };
  if (!p)
    return (
      <>
        <PageHead title="Danh mục & điều khoản chính" subtitle="Chọn gói thầu để quản lý danh mục, hạng mục và điều khoản." />
        <ModuleScope view={view} setView={setView} />
        {view.scope ? loading ? <Loading message="Đang tải dữ liệu…" /> : body(ds.lookup(view.scope)!) : null}
      </>
    );
  return loading ? <Loading message="Đang tải dữ liệu…" /> : body(p);
}

function CatalogImport({ type, p }: { type: string; p: Row }) {
  const [rows, setRows] = useState<string[][] | null>(null);
  const [summary, setSummary] = useState('Chọn tệp để xem kết quả trước khi nhập.');
  const [added, setAdded] = useState(0);
  const [fileName, setFileName] = useState('');
  const close = useStore((s) => s.closeDialog);
  const label = registers[type]!.label;
  const onFile = async (file: File | undefined) => {
    setRows(null);
    setAdded(0);
    setFileName(file?.name ?? '');
    if (!file) return;
    setSummary('Đang đọc danh mục…');
    try {
      const data = await readCatalogFile(file);
      const r = await post<{ preview: { added: number; summary: string } }>(`/projects/${p.id}/import/${type}?dryRun=1`, { rows: data });
      setRows(data);
      setAdded(r.preview.added);
      setSummary(r.preview.summary);
    } catch (e) {
      setSummary((e as Error).message);
    }
  };
  return (
    <Modal
      title={'Nhập ' + label.toLocaleLowerCase('vi')}
      submitText="Nhập danh mục"
      onSubmit={async () => {
        if (!rows || !added) throw new Error('Chưa có dòng mới hợp lệ.');
        await act(() => post(`/projects/${p.id}/import/${type}`, { rows }));
        close();
      }}
    >
      <p className="ui-dialog-text">Dùng CSV UTF-8 hoặc XLSX có dòng tiêu đề theo mẫu. Với Excel, hệ thống đọc trang tính đầu tiên. Các mã đã có được bỏ qua.</p>
      <Toolbar className="ui-import-actions">
        <Btn icon="download" onClick={() => catalogTemplateCsvFile(type)}>
          Tải mẫu CSV
        </Btn>
        <Btn icon="download" onClick={() => catalogTemplateXlsx(type)}>
          Tải mẫu Excel
        </Btn>
      </Toolbar>
      <div className="ui-import-file">
        <div className="ui-rowcard-label">Tệp danh mục</div>
        <Upload
          accept=".csv,.xlsx,text/csv"
          showUploadList={false}
          beforeUpload={(file) => {
            void onFile(file);
            return Upload.LIST_IGNORE;
          }}
        >
          <Button icon={<UploadOutlined />} data-catalog-file="">
            Chọn tệp
          </Button>
        </Upload>
        {fileName ? <span className="ui-import-name">{fileName}</span> : null}
      </div>
      <Note data-import-summary="">{summary}</Note>
    </Modal>
  );
}
