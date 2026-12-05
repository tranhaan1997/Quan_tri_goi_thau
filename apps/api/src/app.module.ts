import { Global, Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { AccessService } from './common/access';
import { AmsService } from './common/ams';
import { AuditService, AuthGuard, PermVersionInterceptor, SessionService } from './common/core';
import { AllExceptionsFilter } from './common/errors';
import { PrismaService } from './common/prisma.service';
import { DomainService } from './common/domain';
import { WriteService } from './common/write';
import { StorageService } from './common/storage';
import { PermissionGuard } from './common/route-rules';
import { AuthModule } from './modules/auth.module';
import { AdminModule } from './modules/admin.module';
import { BootstrapModule } from './modules/bootstrap.module';
import { ProjectsModule } from './modules/projects.module';
import { RegistersModule } from './modules/registers.module';
import { ReportsModule } from './modules/reports.module';
import { FilesModule } from './modules/files.module';
import { JobsModule } from './modules/jobs.module';
import { HealthController } from './modules/health.controller';

const shared = [PrismaService, AccessService, SessionService, AuditService, DomainService, WriteService, StorageService, AmsService];

@Global()
@Module({ providers: shared, exports: shared })
export class CommonModule {}

@Module({
  imports: [CommonModule, ScheduleModule.forRoot(), AuthModule, BootstrapModule, AdminModule, ProjectsModule, RegistersModule, ReportsModule, FilesModule, JobsModule],
  controllers: [HealthController],
  providers: [
    // Thứ tự: phiên + CSRF → quyền theo ROUTE_RULES
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: PermissionGuard },
    { provide: APP_INTERCEPTOR, useClass: PermVersionInterceptor },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
