/**
 * Chuẩn bị CSDL cho Playwright (apps/web/e2e): chặn CSDL không phải máy cục bộ / không phải CSDL test, xóa sạch,
 * seed vai trò + quản trị (admin@e2e.local / Admin@12345, buộc đổi mật khẩu), nạp bộ dữ liệu đào tạo.
 * Chạy: DATABASE_URL=… tsx test/e2e-reset.ts
 */
import { testDbProblem } from './db-guard';
import { prisma, resetDb } from './helpers';
import { hashPassword } from '../src/common/password';
import { randomUUID } from 'node:crypto';

async function main() {
  const problem = testDbProblem(process.env.DATABASE_URL);
  if (problem) throw new Error(problem);
  await resetDb();
  await prisma.user.updateMany({ where: { email: 'admin@test.local' }, data: { email: 'admin@e2e.local' } });
  // người dùng nghiệp vụ cho kiểm thử phân quyền (đã đổi mật khẩu)
  for (const [email, fullName] of [
    ['nhaplieu@e2e.local', 'Nhân viên nhập liệu'],
    ['ketoan@e2e.local', 'Kế toán dự án'],
  ])
    await prisma.user.create({ data: { id: randomUUID(), email, fullName, passwordHash: await hashPassword('Matkhau@123'), mustChangePassword: false } });
  // quản trị đăng nhập SSO (T23), đã gắn người dùng mẫu OPER_ID 101 / ACT001 của AMS giả lập (test/fake-ams.ts)
  await prisma.user.create({
    data: { id: randomUUID(), email: 'quantri@ams.test', fullName: 'Nguyễn Văn Quản Trị', authSource: 'sso', ssoSubject: '101', employeeCode: 'ACT001', passwordHash: null, isSystemAdmin: true, canCreateProject: true, mustChangePassword: false },
  });
  console.log('e2e-reset: xong');
  await prisma.$disconnect();
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
