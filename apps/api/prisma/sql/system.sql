-- Ràng buộc/chỉ mục của bảng hệ thống mà Prisma không biểu diễn được (PLAN §5.3, §5.5). Viết tay.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- users: email duy nhất không phân biệt hoa thường; trạng thái
CREATE UNIQUE INDEX IF NOT EXISTS "users_email_lower_key" ON "users" (lower("email"));
ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "users_status_chk";
ALTER TABLE "users" ADD CONSTRAINT "users_status_chk" CHECK ("status" IN ('Hoạt động', 'Đã khóa'));

-- role_permissions: Xóa ⇒ Sửa ⇒ Xem; Chuyển giai đoạn ⇒ Xem và chỉ ở phân hệ gates; phân hệ hợp lệ
ALTER TABLE "role_permissions" DROP CONSTRAINT IF EXISTS "role_permissions_chain_chk";
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_chain_chk" CHECK (
  (NOT "can_delete" OR "can_edit") AND (NOT "can_edit" OR "can_view") AND (NOT "can_advance" OR ("can_view" AND "module" = 'gates'))
);
ALTER TABLE "role_permissions" DROP CONSTRAINT IF EXISTS "role_permissions_module_chk";
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_module_chk" CHECK ("module" IN
  ('project','gates','docs','raci','organization','resources','tasks','coord','catalogs','quality','close','finance','history','members'));

-- user_project_roles: (người dùng, gói | NULL = Tất cả gói, vai trò) duy nhất (PostgreSQL 15+)
CREATE UNIQUE INDEX IF NOT EXISTS "user_project_roles_unique" ON "user_project_roles" ("user_id", "project_id", "role_id") NULLS NOT DISTINCT;

-- audit_logs: tìm bỏ dấu trên search_norm
CREATE INDEX IF NOT EXISTS "audit_logs_search_trgm" ON "audit_logs" USING GIN ("search_norm" gin_trgm_ops);

-- files: trạng thái
ALTER TABLE "files" DROP CONSTRAINT IF EXISTS "files_status_chk";
ALTER TABLE "files" ADD CONSTRAINT "files_status_chk" CHECK ("status" IN ('Hoạt động', 'Đã xóa'));
