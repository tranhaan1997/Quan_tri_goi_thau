/// <reference types="multer" />
/**
 * Tệp đính kèm (PLAN §7.9): tải lên (quyền Sửa phân hệ của bản ghi, ≤ UPLOAD_MAX_MB, kiểm tra magic bytes), danh sách,
 * tải về (luôn attachment + CSP sandbox), xem trước an toàn (ảnh/PDF/văn bản ≤ 10 MB; SVG/HTML không xem trước),
 * xóa mềm (quyền Xóa). Quyền kiểm ở dịch vụ bằng cùng `can()` (ROUTE_RULES kind 'service').
 */
import { Controller, Delete, Get, Inject, Module, Param, Post, Query, Res, UploadedFile, UseInterceptors, Body } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { randomUUID, createHash } from 'node:crypto';
import { z } from 'zod';
import { REGISTER_MODULE, can, canSeeProject, registers, type ModuleKey } from '@goithau/shared';
import { AuditService, CurrentActor, ReqMeta, type AuditMeta } from '../common/core';
import type { Actor } from '../common/access';
import { PrismaService } from '../common/prisma.service';
import { DomainService, delegateOf } from '../common/domain';
import { AppError, badRequest, forbidden, notFound } from '../common/errors';
import { StorageService } from '../common/storage';

export const uploadMaxBytes = () => Number(process.env.UPLOAD_MAX_MB ?? 20) * 1024 * 1024;
const PREVIEW_MAX = 10 * 1024 * 1024;

/** Chữ ký nhị phân theo đuôi tệp (đuôi không có trong bảng: kiểm tra không phải tệp thực thi). */
const SIGNATURES: Record<string, (b: Buffer) => boolean> = {
  pdf: (b) => b.subarray(0, 4).toString('latin1') === '%PDF',
  png: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  jpg: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  jpeg: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  gif: (b) => b.subarray(0, 4).toString('latin1') === 'GIF8',
  webp: (b) => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP',
  zip: (b) => b.subarray(0, 2).toString('latin1') === 'PK',
  docx: (b) => b.subarray(0, 2).toString('latin1') === 'PK',
  xlsx: (b) => b.subarray(0, 2).toString('latin1') === 'PK',
  pptx: (b) => b.subarray(0, 2).toString('latin1') === 'PK',
  doc: (b) => b.subarray(0, 4).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0])),
  xls: (b) => b.subarray(0, 4).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0])),
  ppt: (b) => b.subarray(0, 4).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0])),
  rar: (b) => b.subarray(0, 4).toString('latin1') === 'Rar!',
  '7z': (b) => b.subarray(0, 2).toString('latin1') === '7z',
  dwg: (b) => b.subarray(0, 2).toString('latin1') === 'AC',
};
const TEXT_EXT = ['txt', 'csv', 'md', 'json', 'xml', 'svg', 'html', 'htm', 'log'];
const BLOCKED_EXT = ['exe', 'bat', 'cmd', 'com', 'msi', 'ps1', 'sh', 'js', 'vbs', 'scr', 'jar', 'dll'];
const PREVIEW_TYPES: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', pdf: 'application/pdf', txt: 'text/plain; charset=utf-8', csv: 'text/plain; charset=utf-8', log: 'text/plain; charset=utf-8', md: 'text/plain; charset=utf-8', json: 'text/plain; charset=utf-8' };

/** Tên tệp: multer giải mã latin1 → đổi sang UTF-8; bỏ ký tự điều khiển/đường dẫn. */
export function cleanFileName(raw: string): string {
  let name = raw;
  try {
    const utf = Buffer.from(raw, 'latin1').toString('utf8');
    if (!utf.includes('�')) name = utf;
  } catch {
    /* giữ nguyên */
  }
  name = name.normalize('NFC').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/^\.+/, '').trim();
  return (name || 'tep').slice(0, 200);
}
export const extOf = (name: string) => (name.includes('.') ? name.split('.').pop()!.toLowerCase() : '');

/** Kiểm tra nội dung khớp đuôi tệp; ném lỗi nếu nghi ngờ. */
export function assertContent(name: string, buf: Buffer) {
  const ext = extOf(name);
  if (BLOCKED_EXT.includes(ext)) throw badRequest('Không hỗ trợ tải lên loại tệp này.');
  const sig = SIGNATURES[ext];
  if (sig && !sig(buf)) throw badRequest('Nội dung tệp không khớp với đuôi tệp.');
  if (buf.subarray(0, 2).toString('latin1') === 'MZ') throw badRequest('Không hỗ trợ tải lên tệp thực thi.');
  if (TEXT_EXT.includes(ext) && buf.subarray(0, 8192).includes(0)) throw badRequest('Nội dung tệp không khớp với đuôi tệp.');
}

const UploadBody = z.object({ projectId: z.string().uuid(), recordType: z.string().max(40), recordId: z.string().uuid() });

@Controller('files')
export class FilesController {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(DomainService) private readonly domain: DomainService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(StorageService) private readonly storage: StorageService,
  ) {}

  private moduleOf(recordType: string): ModuleKey {
    if (recordType === 'project') return 'project';
    if (!registers[recordType]) throw notFound('Loại bản ghi không hợp lệ.');
    return REGISTER_MODULE[recordType]!;
  }
  private check(actor: Actor, projectId: string, recordType: string, action: 'view' | 'edit' | 'delete') {
    if (!canSeeProject(actor, projectId)) throw notFound('Không tìm thấy gói thầu.');
    if (!can(actor, projectId, this.moduleOf(recordType), action)) throw forbidden();
  }

  @Post()
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: Number(process.env.UPLOAD_MAX_MB ?? 20) * 1024 * 1024, files: 1 } }))
  async upload(@CurrentActor() actor: Actor, @UploadedFile() file: Express.Multer.File | undefined, @Body() body: unknown, @ReqMeta() meta: AuditMeta) {
    const { projectId, recordType, recordId } = UploadBody.parse(body);
    this.check(actor, projectId, recordType, 'edit');
    if (!file) throw badRequest('Chưa chọn tệp.');
    if (file.size > uploadMaxBytes()) throw new AppError(`Tệp vượt ${process.env.UPLOAD_MAX_MB ?? 20} MB.`, 413);
    const { project } = await this.domain.loadProject(this.prisma, projectId);
    const owner = recordType === 'project' ? { projectId } : await delegateOf(this.prisma, recordType).findUnique({ where: { id: recordId } });
    if (!owner || (recordType !== 'project' && owner.projectId !== projectId) || (recordType === 'project' && recordId !== projectId)) throw notFound('Không tìm thấy bản ghi.');
    const name = cleanFileName(file.originalname);
    assertContent(name, file.buffer);
    const id = randomUUID();
    const storageKey = `files/${projectId}/${recordType}/${recordId}/${id}-${name}`;
    await this.storage.put(storageKey, file.buffer, file.mimetype || 'application/octet-stream');
    const rec = await this.prisma.fileRecord.create({
      data: {
        id,
        projectId,
        recordType,
        recordId,
        module: this.moduleOf(recordType),
        fileName: name,
        mimeType: (file.mimetype || 'application/octet-stream').slice(0, 200),
        sizeBytes: file.size,
        storageKey,
        sha256: createHash('sha256').update(file.buffer).digest('hex'),
        uploadedBy: actor.userId,
      },
    });
    await this.audit.log(actor, { projectId, projectCode: project.code ?? '', module: rec.module, entityType: recordType, recordId, action: 'Tải tệp lên', detail: name }, meta);
    return { success: true, file: this.view(rec) };
  }

  private view(f: { id: string; fileName: string; mimeType: string; sizeBytes: number; uploadedAt: Date; uploadedBy: string | null; recordType: string; recordId: string }) {
    const ext = extOf(f.fileName);
    return { id: f.id, fileName: f.fileName, mimeType: f.mimeType, sizeBytes: f.sizeBytes, uploadedAt: f.uploadedAt, uploadedBy: f.uploadedBy, recordType: f.recordType, recordId: f.recordId, previewable: !!PREVIEW_TYPES[ext] && f.sizeBytes <= PREVIEW_MAX };
  }

  /** Danh sách tệp của bản ghi, hoặc của cả gói (chỉ phân hệ được Xem) để đếm số tệp trong bảng. */
  @Get()
  async list(@CurrentActor() actor: Actor, @Query('projectId') projectId: string, @Query('recordType') recordType?: string, @Query('recordId') recordId?: string) {
    if (!projectId || !canSeeProject(actor, projectId)) throw notFound('Không tìm thấy gói thầu.');
    if (recordType) this.check(actor, projectId, recordType, 'view');
    const list = await this.prisma.fileRecord.findMany({
      where: { projectId, status: 'Hoạt động', ...(recordType ? { recordType } : {}), ...(recordId ? { recordId } : {}) },
      orderBy: { uploadedAt: 'asc' },
      include: { uploader: { select: { fullName: true } } },
    });
    const visible = list.filter((f) => can(actor, projectId, f.module as ModuleKey, 'view'));
    return { success: true, files: visible.map((f) => ({ ...this.view(f), uploaderName: f.uploader?.fullName ?? null })) };
  }

  private async load(actor: Actor, id: string, action: 'view' | 'delete') {
    const f = await this.prisma.fileRecord.findUnique({ where: { id } });
    if (!f || f.status !== 'Hoạt động') throw notFound('Không tìm thấy tệp.');
    const p = await this.prisma.bidPackage.findUnique({ where: { id: f.projectId }, select: { deletedAt: true, code: true } });
    if (!p || p.deletedAt) throw notFound('Không tìm thấy tệp.');
    this.check(actor, f.projectId, f.recordType, action);
    return { f, code: p.code };
  }

  @Get(':id/download')
  async download(@CurrentActor() actor: Actor, @Param('id') id: string, @Res() res: Response) {
    const { f } = await this.load(actor, id, 'view');
    const buf = await this.storage.get(f.storageKey);
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(f.fileName).replace(/%/g, '_')}"; filename*=UTF-8''${encodeURIComponent(f.fileName)}`);
    res.setHeader('Content-Security-Policy', "sandbox; default-src 'none'");
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(buf);
  }

  @Get(':id/preview')
  async preview(@CurrentActor() actor: Actor, @Param('id') id: string, @Res() res: Response) {
    const { f } = await this.load(actor, id, 'view');
    const type = PREVIEW_TYPES[extOf(f.fileName)];
    if (!type || f.sizeBytes > PREVIEW_MAX) throw badRequest('Tệp này không hỗ trợ xem trước. Hãy tải về để mở.');
    const buf = await this.storage.get(f.storageKey);
    res.setHeader('Content-Type', type);
    res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(f.fileName)}`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', type === 'application/pdf' ? "default-src 'none'; object-src 'self'; plugin-types application/pdf" : "sandbox; default-src 'none'; img-src 'self'; style-src 'unsafe-inline'");
    res.setHeader('Cache-Control', 'private, no-store');
    res.send(buf);
  }

  @Delete(':id')
  async remove(@CurrentActor() actor: Actor, @Param('id') id: string, @ReqMeta() meta: AuditMeta) {
    const { f, code } = await this.load(actor, id, 'delete');
    await this.prisma.fileRecord.update({ where: { id }, data: { status: 'Đã xóa', deletedAt: new Date(), deletedBy: actor.userId } });
    await this.audit.log(actor, { projectId: f.projectId, projectCode: code ?? '', module: f.module, entityType: f.recordType, recordId: f.recordId, action: 'Xóa tệp', detail: f.fileName }, meta);
    return { success: true };
  }
}

@Module({ controllers: [FilesController] })
export class FilesModule {}
