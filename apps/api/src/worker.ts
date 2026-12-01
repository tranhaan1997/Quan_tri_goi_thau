import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { Prisma } from '@prisma/client';
import { AppModule } from './app.module';

/** Worker độc lập (PLAN §7.13): cùng module graph, chạy job định kỳ. Chỉ 1 bản; WORKER_ENABLED=true. */
(Prisma.Decimal.prototype as unknown as { toJSON: () => number }).toJSON = function (this: Prisma.Decimal) {
  return this.toNumber();
};

async function main() {
  process.env.WORKER_ENABLED = 'true';
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn', 'log'] });
  console.log('Worker đang chạy (múi giờ Asia/Ho_Chi_Minh).');
  const stop = async () => {
    await app.close();
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}
void main();
