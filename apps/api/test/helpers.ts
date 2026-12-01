/** Tiện ích test API: dựng app, xóa sạch dữ liệu, tạo người dùng/vai trò, agent đã đăng nhập. */
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../src/main';
import { seed } from '../prisma/seed';
import { hashPassword } from '../src/common/password';

export type Agent = ReturnType<typeof request.agent>;
export const prisma = new PrismaClient();
let app: INestApplication | null = null;

export async function getApp() {
  if (!app) {
    app = await createApp();
    await app.init();
  }
  return app;
}
export async function closeApp() {
  await app?.close();
  app = null;
}

/** Xóa sạch dữ liệu (CSDL test) rồi seed vai trò + quản trị. */
export async function resetDb() {
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  await prisma.$executeRawUnsafe(`TRUNCATE ${tables.map((t) => `"${t.tablename}"`).join(', ')} RESTART IDENTITY CASCADE`);
  return seed(prisma, { adminEmail: 'admin@test.local', adminPassword: 'Admin@12345', quiet: true });
}

/** Agent: mọi request có header CSRF. */
export function agent(a: INestApplication) {
  const ag = request.agent(a.getHttpServer());
  return {
    raw: ag,
    get: (url: string) => ag.get(url).set('x-goithau-csrf', '1'),
    post: (url: string, body?: unknown) => ag.post(url).set('x-goithau-csrf', '1').send(body as object),
    put: (url: string, body?: unknown) => ag.put(url).set('x-goithau-csrf', '1').send(body as object),
    patch: (url: string, body?: unknown) => ag.patch(url).set('x-goithau-csrf', '1').send(body as object),
    del: (url: string, body?: unknown) => ag.delete(url).set('x-goithau-csrf', '1').send(body as object),
  };
}
export type TestAgent = ReturnType<typeof agent>;

/** Tạo người dùng (đã đổi mật khẩu) và đăng nhập. */
export async function userAgent(a: INestApplication, opts: { email: string; admin?: boolean; canCreate?: boolean; password?: string } = { email: 'u@test.local' }) {
  const password = opts.password ?? 'Matkhau@123';
  const existing = await prisma.user.findFirst({ where: { email: opts.email } });
  const user =
    existing ??
    (await prisma.user.create({
      data: { id: randomUUID(), email: opts.email, fullName: opts.email.split('@')[0]!, passwordHash: await hashPassword(password), isSystemAdmin: !!opts.admin, canCreateProject: !!opts.canCreate, mustChangePassword: false },
    }));
  const ag = agent(a);
  const r = await ag.post('/api/auth/login', { email: opts.email, password });
  if (r.status !== 200) throw new Error('Đăng nhập thất bại: ' + JSON.stringify(r.body));
  return { ag, user };
}

export async function roleId(name: string) {
  return (await prisma.role.findUniqueOrThrow({ where: { name } })).id;
}
export async function assign(userId: string, projectId: string | null, role: string) {
  await prisma.userProjectRole.create({ data: { id: randomUUID(), userId, projectId, roleId: await roleId(role) } });
  await prisma.user.update({ where: { id: userId }, data: { permVersion: { increment: 1 } } });
}

export const PROJECT_FIELDS = {
  title: 'Hạ tầng viễn thông KCN An Phú',
  code: 'XL-2601',
  client: 'CĐT KCN An Phú',
  mainWork: 'Thi công hạ tầng viễn thông',
  leadUnit: 'ACT Telecom',
  province: 'Hà Nội',
  estimateStatus: 'Chưa có thông tin',
  bidStatus: 'Chưa có thông tin',
  contractStatus: 'Chính thức',
  contractGross: 11000000000,
  contractVat: 1000000000,
  startStatus: 'Kế hoạch',
  start: '2026-11-01',
  dueStatus: 'Kế hoạch',
  due: '2027-03-01',
  budget: 8000000000,
};

export async function createProject(ag: TestAgent, fields: Record<string, unknown> = {}) {
  const r = await ag.post('/api/projects', { fields: { ...PROJECT_FIELDS, ...fields }, requestId: randomUUID() });
  if (r.status !== 201) throw new Error('Tạo gói thất bại: ' + JSON.stringify(r.body));
  return r.body as { id: string; recordPatch: any };
}

export async function addRecord(ag: TestAgent, projectId: string, type: string, fields: Record<string, unknown>) {
  return ag.post(`/api/projects/${projectId}/records/${type}`, { fields, requestId: randomUUID() });
}
export async function bundle(ag: TestAgent, projectId: string) {
  const r = await ag.get(`/api/projects/${projectId}/bundle`);
  return r.body as { rows: any[]; lookups: any[]; digest: any; dataVersion: number };
}
