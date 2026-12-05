-- T23 — Đăng nhập SSO qua AMS (phân quyền vẫn quản lý trong phần mềm). Chỉ mở rộng: chạy được trên dữ liệu có sẵn
-- (tài khoản hiện có nhận auth_source = 'password', phiên hiện có nhận auth_method = 'password').
-- Sinh bằng `prisma migrate diff`; đã bỏ các dòng DROP INDEX của chỉ mục viết tay (QUY_TAC §4.4).

-- AlterTable
ALTER TABLE "sessions" ADD COLUMN     "ams_token" TEXT,
ADD COLUMN     "ams_token_expires_at" TIMESTAMPTZ(6),
ADD COLUMN     "auth_method" VARCHAR(10) NOT NULL DEFAULT 'password';

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "auth_source" VARCHAR(10) NOT NULL DEFAULT 'password',
ADD COLUMN     "department" VARCHAR(300),
ADD COLUMN     "employee_code" VARCHAR(50),
ADD COLUMN     "sso_subject" VARCHAR(100),
ALTER COLUMN "password_hash" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "users_sso_subject_key" ON "users"("sso_subject");

-- CreateIndex
CREATE UNIQUE INDEX "users_employee_code_key" ON "users"("employee_code");

-- Viết tay (đồng bộ prisma/sql/system.sql): tài khoản mật khẩu luôn có mật khẩu và không gắn AMS; tài khoản SSO không có
-- mật khẩu và phải gắn được với AMS (OPER_ID, hoặc mã nhân viên chờ gắn ở lần đăng nhập SSO đầu tiên)
ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "users_auth_source_chk";
ALTER TABLE "users" ADD CONSTRAINT "users_auth_source_chk" CHECK (
  "auth_source" IN ('password', 'sso')
  AND (("auth_source" = 'password') = ("password_hash" IS NOT NULL))
  AND ("auth_source" = 'sso' OR "sso_subject" IS NULL)
  AND ("auth_source" = 'password' OR "sso_subject" IS NOT NULL OR "employee_code" IS NOT NULL)
);

ALTER TABLE "sessions" DROP CONSTRAINT IF EXISTS "sessions_auth_method_chk";
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_auth_method_chk" CHECK ("auth_method" IN ('password', 'sso'));
