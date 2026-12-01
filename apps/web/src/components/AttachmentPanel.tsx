/** Tệp đính kèm của bản ghi đã lưu (PLAN §7.9): tải lên, xem trước an toàn, tải về, xóa — theo quyền phân hệ. */
import { useEffect, useState } from 'react';
import { ApiError, api, del, get, getBlob, saveBlob } from '../lib/api';
import { useStore } from '../store';

interface FileView {
  id: string;
  fileName: string;
  sizeBytes: number;
  uploadedAt: string;
  uploaderName: string | null;
  previewable: boolean;
}

const size = (n: number) => (n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(1) + ' MB');

export function AttachmentPanel({ projectId, recordType, recordId, canEdit, canDelete }: { projectId: string; recordType: string; recordId: string; canEdit: boolean; canDelete: boolean }) {
  const [files, setFiles] = useState<FileView[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState<{ url: string; type: string; name: string } | null>(null);
  const reload = async () => {
    try {
      const r = await get<{ files: FileView[] }>(`/files?projectId=${projectId}&recordType=${recordType}&recordId=${recordId}`);
      setFiles(r.files);
      void useStore.getState().loadFileCounts(projectId);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  useEffect(() => {
    void reload();
    return () => {
      if (preview) URL.revokeObjectURL(preview.url);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recordId]);
  const upload = async (file: File) => {
    setBusy(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('projectId', projectId);
      fd.append('recordType', recordType);
      fd.append('recordId', recordId);
      fd.append('file', file);
      await api('POST', '/files', fd);
      await reload();
      useStore.getState().toast('Đã tải tệp lên.');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Không tải được tệp lên.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="related-editor ui-attachments">
      <div className="panel-head">
        <h3>Tệp đính kèm</h3>
        {canEdit ? (
          <label className="btn">
            {busy ? 'Đang tải…' : 'Tải tệp lên'}
            <input type="file" hidden disabled={busy} onChange={(e) => e.target.files?.[0] && upload(e.target.files[0]).finally(() => (e.target.value = ''))} />
          </label>
        ) : null}
      </div>
      {error ? <p className="form-error">{error}</p> : null}
      {files === null ? (
        <div className="empty">Đang tải…</div>
      ) : !files.length ? (
        <div className="empty">Chưa có tệp đính kèm.</div>
      ) : (
        <div className="table-scroll">
          <table>
            <tbody>
              {files.map((f) => (
                <tr key={f.id}>
                  <td className="name-cell">
                    {f.fileName}
                    <small>
                      {size(f.sizeBytes)} · {new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(f.uploadedAt))}
                      {f.uploaderName ? ' · ' + f.uploaderName : ''}
                    </small>
                  </td>
                  <td className="nowrap">
                    <div className="actions">
                      {f.previewable ? (
                        <button
                          type="button"
                          className="btn"
                          onClick={async () => {
                            const blob = await getBlob(`/files/${f.id}/preview`);
                            setPreview({ url: URL.createObjectURL(blob), type: blob.type, name: f.fileName });
                          }}
                        >
                          Xem
                        </button>
                      ) : null}
                      <button type="button" className="btn" onClick={async () => saveBlob(await getBlob(`/files/${f.id}/download`), f.fileName)}>
                        Tải về
                      </button>
                      {canDelete ? (
                        <button
                          type="button"
                          className="btn danger"
                          onClick={async () => {
                            try {
                              await del(`/files/${f.id}`);
                              await reload();
                              useStore.getState().toast('Đã xóa tệp.');
                            } catch (e) {
                              setError((e as Error).message);
                            }
                          }}
                        >
                          Xóa
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {preview ? (
        <div className="ui-preview">
          <div className="panel-head">
            <h3>{preview.name}</h3>
            <button type="button" className="btn" onClick={() => (URL.revokeObjectURL(preview.url), setPreview(null))}>
              Đóng xem trước
            </button>
          </div>
          {preview.type.startsWith('image/') ? (
            <img src={preview.url} alt={preview.name} />
          ) : (
            <iframe title={preview.name} src={preview.url} sandbox={preview.type.includes('pdf') ? undefined : ''} />
          )}
        </div>
      ) : null}
    </section>
  );
}
