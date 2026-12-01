/**
 * Seed production (PLAN §9.1): 1 tài khoản quản trị (ADMIN_EMAIL; mật khẩu tạm in ra MỘT lần, buộc đổi lần đầu),
 * 5 vai trò mẫu (§6.9), system_settings (vai trò mặc định của người tạo gói). KHÔNG có dữ liệu minh họa.
 * Chạy lại an toàn (không ghi đè vai trò/tài khoản đã có).
 */
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { MODULE_KEYS, ROLE_TEMPLATES, type ModuleKey } from '@goithau/shared';
import { hashPassword, tempPassword } from '../src/common/password';

export async function seed(prisma: PrismaClient, opts: { adminEmail?: string; adminPassword?: string; quiet?: boolean } = {}) {
  const roleIds: Record<string, string> = {};
  for (const t of ROLE_TEMPLATES) {
    const found = await prisma.role.findUnique({ where: { name: t.name } });
    if (found) {
      roleIds[t.name] = found.id;
      continue;
    }
    const id = randomUUID();
    await prisma.role.create({
      data: {
        id,
        name: t.name,
        description: t.description,
        isBuiltin: true,
        permissions: {
          create: MODULE_KEYS.filter((m) => t.grid[m as ModuleKey]).map((m) => {
            const p = t.grid[m as ModuleKey]!;
            return { module: m, canView: p.view, canEdit: p.edit, canDelete: p.delete, canAdvance: p.advance };
          }),
        },
      },
    });
    roleIds[t.name] = id;
  }
  if (!(await prisma.systemSetting.findUnique({ where: { key: 'creator_default_role_id' } })))
    await prisma.systemSetting.create({ data: { key: 'creator_default_role_id', value: roleIds['Quản lý gói']! } });
  if (!(await prisma.systemSetting.findUnique({ where: { key: 'session_policy' } })))
    await prisma.systemSetting.create({ data: { key: 'session_policy', value: { maxAgeHours: 720, passwordMin: 8, lockAfter: 5, lockMinutes: 15 } } });

  const email = (opts.adminEmail ?? process.env.ADMIN_EMAIL ?? 'admin@act.local').trim();
  const existing = await prisma.$queryRaw<{ id: string }[]>`SELECT id FROM users WHERE lower(email) = ${email.toLowerCase()}`;
  let password: string | null = null;
  if (!existing.length) {
    password = opts.adminPassword ?? tempPassword();
    await prisma.user.create({
      data: { id: randomUUID(), email, fullName: 'Quản trị hệ thống', passwordHash: await hashPassword(password), isSystemAdmin: true, canCreateProject: true, mustChangePassword: true },
    });
    if (!opts.quiet) console.log(`Đã tạo tài khoản quản trị ${email}. Mật khẩu tạm (chỉ hiện một lần): ${password}`);
  } else if (!opts.quiet) console.log(`Tài khoản quản trị ${email} đã có — giữ nguyên.`);
  return { roleIds, adminEmail: email, adminPassword: password };
}

if (require.main === module) {
  const prisma = new PrismaClient();
  seed(prisma)
    .then(() => console.log('Seed xong: 5 vai trò mẫu, cài đặt hệ thống.'))
    .catch((e) => {
      console.error(e);
      process.exit(1);
    })
    .finally(() => prisma.$disconnect());
}
