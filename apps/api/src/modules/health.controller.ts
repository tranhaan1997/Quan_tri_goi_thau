import { Controller, Get, Inject } from '@nestjs/common';
import { Public } from '../common/core';
import { PrismaService } from '../common/prisma.service';
import { serverToday } from '../common/clock';

@Controller('health')
export class HealthController {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}
  @Public()
  @Get()
  async health() {
    await this.prisma.$queryRaw`SELECT 1`;
    return { status: 'ok', time: new Date().toISOString(), today: serverToday(), version: process.env.APP_VERSION ?? '0.1.0' };
  }
}
