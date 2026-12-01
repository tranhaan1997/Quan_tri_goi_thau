import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Prisma } from '@prisma/client';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { randomUUID } from 'node:crypto';
import { AppModule } from './app.module';

/** Giới hạn body JSON (nhập danh mục ≤ 2.000 dòng / 8 MB tệp gốc). */
export const BODY_LIMIT = '10mb';

/** Số lớp proxy tin cậy (nginx = 1) để req.ip là IP thật (đếm đăng nhập sai, nhật ký). */
export function trustProxySetting(raw = process.env.TRUST_PROXY): number | boolean {
  const v = String(raw ?? '1').trim().toLowerCase();
  if (v === 'true') return true;
  if (v === 'false') return false;
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 ? n : 1;
}

// JSON: Decimal → number, BigInt → number (data_version, id nhật ký < 2^53)
(Prisma.Decimal.prototype as unknown as { toJSON: () => number }).toJSON = function (this: Prisma.Decimal) {
  return this.toNumber();
};
(BigInt.prototype as unknown as { toJSON: () => string | number }).toJSON = function (this: bigint) {
  return Number(this);
};

export async function createApp() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: ['error', 'warn', 'log'] });
  app.set('trust proxy', trustProxySetting());
  app.useBodyParser('json', { limit: BODY_LIMIT });
  app.useBodyParser('urlencoded', { limit: BODY_LIMIT, extended: true });
  app.setGlobalPrefix('api');
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(cookieParser());
  // Mã yêu cầu cho nhật ký ứng dụng (PLAN §12.4)
  app.use((req: { headers: Record<string, unknown> }, res: { setHeader: (k: string, v: string) => void }, next: () => void) => {
    const id = String(req.headers['x-request-id'] ?? randomUUID()).slice(0, 100);
    res.setHeader('x-request-id', id);
    next();
  });
  return app;
}

async function main() {
  const app = await createApp();
  app.enableShutdownHooks();
  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);
  console.log(`API đang chạy tại http://localhost:${port}/api`);
}

if (require.main === module) void main();
