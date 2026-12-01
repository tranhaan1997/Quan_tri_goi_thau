/**
 * Xuất PDF ở trình duyệt (html2canvas + jspdf, A4 — PLAN §7.10): chụp vùng báo cáo đang hiển thị, chia trang,
 * thêm tiêu đề, ngày lập và người lập.
 */
import { useStore } from '../store';

export async function exportElementPdf(el: HTMLElement, fileName: string, title: string) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')]);
  const canvas = await html2canvas(el, { scale: 2, backgroundColor: '#ffffff', ignoreElements: (e) => e.classList?.contains('ui-report-actions') || e.tagName === 'BUTTON' });
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const margin = 10;
  const boot = useStore.getState().boot;
  // Tiêu đề dạng ảnh (font mặc định của jsPDF không có dấu tiếng Việt)
  const head = document.createElement('canvas');
  head.width = 1600;
  head.height = 120;
  const ctx = head.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, head.width, head.height);
  ctx.fillStyle = '#17243a';
  ctx.font = 'bold 40px Segoe UI, Arial, sans-serif';
  ctx.fillText(title.slice(0, 80), 0, 48);
  ctx.font = '28px Segoe UI, Arial, sans-serif';
  ctx.fillStyle = '#52617a';
  ctx.fillText(`Ngày lập ${new Intl.DateTimeFormat('vi-VN').format(new Date())} · Người lập ${boot?.user.fullName ?? ''}`, 0, 100);
  const headH = ((pageW - 2 * margin) * head.height) / head.width;
  pdf.addImage(head.toDataURL('image/png'), 'PNG', margin, margin, pageW - 2 * margin, headH);
  const imgW = pageW - 2 * margin;
  const pxPerMm = canvas.width / imgW;
  let y = 0;
  let top = margin + headH + 4;
  while (y < canvas.height) {
    const sliceH = Math.min(canvas.height - y, Math.floor((pageH - top - margin) * pxPerMm));
    const part = document.createElement('canvas');
    part.width = canvas.width;
    part.height = sliceH;
    part.getContext('2d')!.drawImage(canvas, 0, y, canvas.width, sliceH, 0, 0, canvas.width, sliceH);
    pdf.addImage(part.toDataURL('image/png'), 'PNG', margin, top, imgW, sliceH / pxPerMm);
    y += sliceH;
    if (y < canvas.height) {
      pdf.addPage();
      top = margin;
    }
  }
  pdf.save(fileName + '.pdf');
}
