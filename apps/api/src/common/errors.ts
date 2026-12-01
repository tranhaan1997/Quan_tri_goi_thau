import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { BizError } from '@goithau/shared';
import { Prisma } from '@prisma/client';
import type { Response } from 'express';
import { ZodError } from 'zod';

/** Lỗi ứng dụng: thông điệp tiếng Việt; phản hồi `{success:false, message, code?}` (PLAN Phụ lục C). */
export class AppError extends HttpException {
  constructor(message: string, status: number = HttpStatus.BAD_REQUEST, public readonly code?: string) {
    super({ success: false, message, code }, status);
  }
}

export const forbidden = (message = 'Bạn không có quyền thực hiện thao tác này.') => new AppError(message, HttpStatus.FORBIDDEN, 'FORBIDDEN');
export const notFound = (message = 'Không tìm thấy dữ liệu.') => new AppError(message, HttpStatus.NOT_FOUND, 'NOT_FOUND');
export const unauthorized = (message = 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.') =>
  new AppError(message, HttpStatus.UNAUTHORIZED, 'UNAUTHORIZED');
export const CONFLICT_MESSAGE = 'Dữ liệu vừa được người khác cập nhật. Mở lại biểu mẫu để thao tác trên dữ liệu mới.';
export const conflict = (message = CONFLICT_MESSAGE) => new AppError(message, HttpStatus.CONFLICT, 'CONFLICT');
export const badRequest = (message: string) => new AppError(message, HttpStatus.BAD_REQUEST);

export function zodMessage(e: ZodError): string {
  const i = e.issues[0];
  if (!i) return 'Dữ liệu không hợp lệ.';
  if (i.code === 'invalid_type') return `Thiếu hoặc sai dữ liệu: ${i.path.join('.') || 'nội dung gửi lên'}.`;
  if (i.code === 'unrecognized_keys') return `Trường không hợp lệ: ${(i as { keys?: string[] }).keys?.join(', ') ?? ''}.`;
  return i.message;
}

/** Thông điệp khi xóa bản ghi còn được tham chiếu (P2003) — giữ nguyên v8 `assertDeletable`. */
export const STILL_USED = 'Bản ghi còn được sử dụng trong gói thầu. Hãy cập nhật hoặc xóa bản ghi liên kết trước.';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly log = new Logger('Exceptions');
  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    // Lỗi nghiệp vụ của hàm shared (thông điệp v8) → 400
    if (exception instanceof BizError) return res.status(HttpStatus.BAD_REQUEST).json({ success: false, message: exception.message });
    if (exception instanceof ZodError) return res.status(HttpStatus.BAD_REQUEST).json({ success: false, message: zodMessage(exception) });
    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2003') return res.status(400).json({ success: false, message: STILL_USED });
      if (exception.code === 'P2002') return res.status(400).json({ success: false, message: 'Dữ liệu bị trùng với bản ghi đã có.' });
      if (exception.code === 'P2025') return res.status(404).json({ success: false, message: 'Không tìm thấy dữ liệu.', code: 'NOT_FOUND' });
      if (exception.code === 'P2028') return res.status(503).json({ success: false, message: 'Hệ thống đang bận. Vui lòng thử lại.' });
    }
    if (exception instanceof HttpException) {
      const body = exception.getResponse();
      const status = exception.getStatus();
      if (typeof body === 'object' && body && 'success' in body) return res.status(status).json(body);
      if (status === 413) return res.status(413).json({ success: false, message: 'Dữ liệu gửi lên vượt giới hạn cho phép.' });
      const message = typeof body === 'string' ? body : ((body as { message?: string | string[] }).message ?? 'Yêu cầu không hợp lệ.');
      return res.status(status).json({ success: false, message: Array.isArray(message) ? message.join('; ') : message });
    }
    this.log.error(exception instanceof Error ? (exception.stack ?? exception.message) : String(exception));
    return res.status(500).json({ success: false, message: 'Hệ thống gặp lỗi. Vui lòng thử lại sau.' });
  }
}
