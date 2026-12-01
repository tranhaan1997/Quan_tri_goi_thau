-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" VARCHAR(320) NOT NULL,
    "full_name" VARCHAR(200) NOT NULL,
    "password_hash" VARCHAR(500) NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'Hoạt động',
    "is_system_admin" BOOLEAN NOT NULL DEFAULT false,
    "can_create_project" BOOLEAN NOT NULL DEFAULT false,
    "must_change_password" BOOLEAN NOT NULL DEFAULT true,
    "perm_version" INTEGER NOT NULL DEFAULT 1,
    "last_login_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "token_hash" VARCHAR(64) NOT NULL,
    "user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_seen_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(6),
    "revoked_at" TIMESTAMPTZ(6),
    "ip" VARCHAR(100),
    "user_agent" VARCHAR(300),

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("token_hash")
);

-- CreateTable
CREATE TABLE "auth_throttle" (
    "key" VARCHAR(400) NOT NULL,
    "failures" INTEGER NOT NULL DEFAULT 0,
    "window_start" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "locked_until" TIMESTAMPTZ(6),

    CONSTRAINT "auth_throttle_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "roles" (
    "id" UUID NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "description" VARCHAR(1000),
    "is_builtin" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_permissions" (
    "role_id" UUID NOT NULL,
    "module" VARCHAR(40) NOT NULL,
    "can_view" BOOLEAN NOT NULL DEFAULT false,
    "can_edit" BOOLEAN NOT NULL DEFAULT false,
    "can_delete" BOOLEAN NOT NULL DEFAULT false,
    "can_advance" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("role_id","module")
);

-- CreateTable
CREATE TABLE "user_project_roles" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "project_id" UUID,
    "role_id" UUID NOT NULL,
    "granted_by" UUID,
    "granted_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_project_roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" BIGSERIAL NOT NULL,
    "at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "user_id" UUID,
    "project_id" UUID,
    "project_code" VARCHAR(1000),
    "module" VARCHAR(40),
    "entity_type" VARCHAR(40),
    "record_id" VARCHAR(100),
    "action" VARCHAR(300) NOT NULL,
    "detail" VARCHAR(10000) NOT NULL DEFAULT '',
    "before" JSONB,
    "after" JSONB,
    "ip" VARCHAR(100),
    "user_agent" VARCHAR(300),
    "search_norm" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "files" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "record_type" VARCHAR(40) NOT NULL,
    "record_id" UUID NOT NULL,
    "module" VARCHAR(40) NOT NULL,
    "file_name" VARCHAR(255) NOT NULL,
    "mime_type" VARCHAR(200) NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "storage_key" VARCHAR(1000) NOT NULL,
    "sha256" VARCHAR(64) NOT NULL,
    "uploaded_by" UUID,
    "uploaded_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" VARCHAR(20) NOT NULL DEFAULT 'Hoạt động',
    "deleted_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "files_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "idempotency_keys" (
    "scope" VARCHAR(100) NOT NULL,
    "actor_id" UUID NOT NULL,
    "key" VARCHAR(200) NOT NULL,
    "fingerprint" VARCHAR(64) NOT NULL,
    "response" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "idempotency_keys_pkey" PRIMARY KEY ("scope","actor_id","key")
);

-- CreateTable
CREATE TABLE "system_settings" (
    "key" VARCHAR(100) NOT NULL,
    "value" JSONB NOT NULL,
    "updated_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "system_settings_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "project_digests" (
    "project_id" UUID NOT NULL,
    "data_version" BIGINT NOT NULL,
    "today" DATE NOT NULL,
    "digest" JSONB NOT NULL,
    "computed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "project_digests_pkey" PRIMARY KEY ("project_id")
);

-- CreateTable
CREATE TABLE "job_runs" (
    "id" BIGSERIAL NOT NULL,
    "job" VARCHAR(100) NOT NULL,
    "started_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finished_at" TIMESTAMPTZ(6),
    "status" VARCHAR(20) NOT NULL,
    "detail" VARCHAR(5000),

    CONSTRAINT "job_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_locks" (
    "job" VARCHAR(100) NOT NULL,
    "owner" VARCHAR(200) NOT NULL,
    "lease_until" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "job_locks_pkey" PRIMARY KEY ("job")
);

-- CreateTable
CREATE TABLE "email_outbox" (
    "id" BIGSERIAL NOT NULL,
    "to_email" VARCHAR(320) NOT NULL,
    "subject" VARCHAR(500) NOT NULL,
    "body" TEXT NOT NULL,
    "dedupe_key" VARCHAR(300),
    "status" VARCHAR(20) NOT NULL DEFAULT 'Chờ gửi',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "last_error" VARCHAR(2000),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sent_at" TIMESTAMPTZ(6),

    CONSTRAINT "email_outbox_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bid_packages" (
    "id" UUID NOT NULL,
    "title" VARCHAR(1000) NOT NULL,
    "code" VARCHAR(1000),
    "client" VARCHAR(1000) NOT NULL,
    "tax_id" VARCHAR(1000),
    "investment" VARCHAR(1000),
    "main_work" VARCHAR(8000),
    "lead_unit" VARCHAR(200),
    "province" VARCHAR(200),
    "site" VARCHAR(1000),
    "contract_ref" VARCHAR(1000),
    "signed_date" DATE,
    "owner" VARCHAR(1000),
    "estimate_status" VARCHAR(200),
    "estimate_gross" DECIMAL(18,0),
    "bid_status" VARCHAR(200),
    "bid_gross" DECIMAL(18,0),
    "contract_status" VARCHAR(200),
    "contract_gross" DECIMAL(18,0),
    "contract_vat" DECIMAL(18,0),
    "contract" DECIMAL(18,0) NOT NULL DEFAULT 0,
    "start_status" VARCHAR(200),
    "start" DATE,
    "due_status" VARCHAR(200),
    "due" DATE,
    "budget" DECIMAL(18,0) NOT NULL DEFAULT 0,
    "remaining" DECIMAL(18,0),
    "notes" VARCHAR(8000),
    "stage" SMALLINT NOT NULL DEFAULT 0,
    "code_norm" VARCHAR(1000),
    "data_version" BIGINT NOT NULL DEFAULT 0,
    "deleted_at" TIMESTAMPTZ(6),
    "deleted_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "bid_packages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "legal_documents" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "title" VARCHAR(1000) NOT NULL,
    "kind" VARCHAR(200) NOT NULL,
    "ref" VARCHAR(1000),
    "due" DATE,
    "status" VARCHAR(200) NOT NULL,
    "link" VARCHAR(1000),
    "notes" VARCHAR(8000),
    "owner_id" UUID,
    "partner" VARCHAR(1000),
    "unit" VARCHAR(1000),
    "duty" VARCHAR(1000),
    "submitted" DATE,
    "effective" DATE,
    "expiry" DATE,
    "issue_date" DATE,
    "issue" VARCHAR(8000),
    "solution" VARCHAR(8000),
    "resolution" VARCHAR(8000),
    "bid_method" VARCHAR(200),
    "bid_channel" VARCHAR(200),
    "direct_mode" VARCHAR(200),
    "bid_scenario" VARCHAR(200),
    "bid_step" VARCHAR(200),
    "bid_date" DATE,
    "bid_date_basis" VARCHAR(200),
    "approval_date" DATE,
    "bid_overrides" VARCHAR(8000),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "legal_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "resources" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "title" VARCHAR(1000) NOT NULL,
    "kind" VARCHAR(200) NOT NULL,
    "unit" VARCHAR(1000),
    "needed" DECIMAL NOT NULL DEFAULT 0,
    "due" DATE,
    "source" VARCHAR(1000),
    "notes" VARCHAR(8000),
    "work_id" UUID,
    "design" DECIMAL NOT NULL DEFAULT 0,
    "owner_id" UUID,
    "unit_org" VARCHAR(1000),
    "issue_date" DATE,
    "issue" VARCHAR(8000),
    "solution" VARCHAR(8000),
    "resolution" VARCHAR(8000),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "resources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "construction_tasks" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "title" VARCHAR(1000) NOT NULL,
    "code" VARCHAR(1000),
    "area" VARCHAR(1000),
    "predecessor" VARCHAR(1000),
    "notes" VARCHAR(8000),
    "work_id" UUID,
    "unit" VARCHAR(1000),
    "team_id" UUID,
    "supervisor_id" UUID,
    "assigned" DECIMAL NOT NULL DEFAULT 0,
    "issue_date" DATE,
    "issue" VARCHAR(8000),
    "solution" VARCHAR(8000),
    "resolution" VARCHAR(8000),
    "code_norm" VARCHAR(1000),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "construction_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "coordination_items" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "title" VARCHAR(1000) NOT NULL,
    "kind" VARCHAR(200) NOT NULL,
    "partner" VARCHAR(1000),
    "owner" VARCHAR(1000),
    "priority" VARCHAR(200) NOT NULL,
    "due" DATE,
    "status" VARCHAR(200) NOT NULL,
    "notes" VARCHAR(8000),
    "link" VARCHAR(1000),
    "issue_date" DATE,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "coordination_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quality_checks" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "title" VARCHAR(1000) NOT NULL,
    "kind" VARCHAR(200) NOT NULL,
    "criteria" VARCHAR(1000),
    "owner" VARCHAR(1000),
    "due" DATE,
    "result" VARCHAR(200) NOT NULL,
    "status" VARCHAR(200) NOT NULL,
    "link" VARCHAR(1000),
    "notes" VARCHAR(8000),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "quality_checks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "closeout_items" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "title" VARCHAR(1000) NOT NULL,
    "kind" VARCHAR(200) NOT NULL,
    "ref" VARCHAR(1000),
    "owner" VARCHAR(1000),
    "due" DATE,
    "status" VARCHAR(200) NOT NULL,
    "amount" DECIMAL(18,0) NOT NULL DEFAULT 0,
    "link" VARCHAR(1000),
    "notes" VARCHAR(8000),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "closeout_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contract_changes" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "title" VARCHAR(1000) NOT NULL,
    "ref" VARCHAR(1000),
    "owner" VARCHAR(1000),
    "amount" DECIMAL(18,0) NOT NULL DEFAULT 0,
    "due" DATE,
    "status" VARCHAR(200) NOT NULL,
    "link" VARCHAR(1000),
    "notes" VARCHAR(8000),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "contract_changes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "revenue_entries" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "title" VARCHAR(1000) NOT NULL,
    "ref" VARCHAR(1000),
    "due" DATE,
    "amount" DECIMAL(18,0) NOT NULL DEFAULT 0,
    "status" VARCHAR(200) NOT NULL,
    "notes" VARCHAR(8000),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "revenue_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cost_entries" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "title" VARCHAR(1000) NOT NULL,
    "kind" VARCHAR(200) NOT NULL,
    "ref" VARCHAR(1000),
    "committed" DECIMAL(18,0) NOT NULL DEFAULT 0,
    "amount" DECIMAL(18,0) NOT NULL DEFAULT 0,
    "due" DATE,
    "notes" VARCHAR(8000),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "cost_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invoices" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "title" VARCHAR(1000) NOT NULL,
    "ref" VARCHAR(1000),
    "date" DATE,
    "due" DATE,
    "status" VARCHAR(200) NOT NULL,
    "amount" DECIMAL(18,0) NOT NULL DEFAULT 0,
    "vat" DECIMAL(18,0) NOT NULL DEFAULT 0,
    "paid" DECIMAL(18,0) NOT NULL DEFAULT 0,
    "retained" DECIMAL(18,0) NOT NULL DEFAULT 0,
    "received" DATE,
    "link" VARCHAR(1000),
    "notes" VARCHAR(8000),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stage_gates" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "title" VARCHAR(1000) NOT NULL,
    "owner" VARCHAR(1000),
    "due" DATE,
    "status" VARCHAR(200) NOT NULL,
    "link" VARCHAR(1000),
    "notes" VARCHAR(8000),
    "stage" SMALLINT NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "stage_gates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_parties" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "title" VARCHAR(1000) NOT NULL,
    "kind" VARCHAR(200) NOT NULL,
    "parent_id" UUID,
    "owner" VARCHAR(1000),
    "tax_id" VARCHAR(1000),
    "contact" VARCHAR(1000),
    "duty" VARCHAR(8000),
    "notes" VARCHAR(8000),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "project_parties_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_departments" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "title" VARCHAR(1000) NOT NULL,
    "kind" VARCHAR(200) NOT NULL,
    "parent_id" UUID,
    "duty" VARCHAR(8000),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "project_departments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_people" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "title" VARCHAR(1000) NOT NULL,
    "full_name" VARCHAR(1000),
    "kind" VARCHAR(200) NOT NULL,
    "parent_id" UUID,
    "unit" VARCHAR(1000),
    "contact" VARCHAR(1000),
    "status" VARCHAR(200) NOT NULL,
    "duty" VARCHAR(8000),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "project_people_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "resource_commitments" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "parent_id" UUID NOT NULL,
    "kind" VARCHAR(200) NOT NULL,
    "date" DATE NOT NULL,
    "quantity" DECIMAL NOT NULL DEFAULT 0,
    "notes" VARCHAR(8000),
    "title" VARCHAR(1000),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "resource_commitments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "productivity_norms" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "work_id" UUID NOT NULL,
    "kind" VARCHAR(200) NOT NULL,
    "shift" VARCHAR(200) NOT NULL,
    "unit" VARCHAR(1000),
    "productivity" DECIMAL NOT NULL DEFAULT 0,
    "title" VARCHAR(1000),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "productivity_norms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "site_conditions" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "title" VARCHAR(1000) NOT NULL,
    "work_id" UUID,
    "status" VARCHAR(200) NOT NULL,
    "notes" VARCHAR(8000),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "site_conditions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "task_phases" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "parent_id" UUID NOT NULL,
    "number" VARCHAR(4) NOT NULL,
    "material_date" DATE NOT NULL,
    "site_date" DATE,
    "quantity" DECIMAL NOT NULL DEFAULT 0,
    "start" DATE NOT NULL,
    "due" DATE NOT NULL,
    "status" VARCHAR(200) NOT NULL,
    "done" DATE,
    "notes" VARCHAR(8000),
    "issue_date" DATE,
    "issue" VARCHAR(8000),
    "solution" VARCHAR(8000),
    "resolution" VARCHAR(8000),
    "title" VARCHAR(1000),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "task_phases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "daily_reports" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "parent_id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "quantity" DECIMAL NOT NULL DEFAULT 0,
    "notes" VARCHAR(8000),
    "title" VARCHAR(1000),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "daily_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "materials" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "code" VARCHAR(1000) NOT NULL,
    "title" VARCHAR(1000) NOT NULL,
    "unit" VARCHAR(1000) NOT NULL,
    "provider" VARCHAR(200) NOT NULL,
    "kind" VARCHAR(200) NOT NULL,
    "criteria" VARCHAR(8000),
    "link" VARCHAR(1000),
    "brand" VARCHAR(1000),
    "origin" VARCHAR(1000),
    "notes" VARCHAR(8000),
    "code_norm" VARCHAR(1000),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "materials_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "equipment" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "code" VARCHAR(1000) NOT NULL,
    "title" VARCHAR(1000) NOT NULL,
    "kind" VARCHAR(200) NOT NULL,
    "unit" VARCHAR(1000) NOT NULL,
    "criteria" VARCHAR(8000),
    "link" VARCHAR(1000),
    "brand" VARCHAR(1000),
    "origin" VARCHAR(1000),
    "notes" VARCHAR(8000),
    "code_norm" VARCHAR(1000),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "equipment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "protective_gear" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "code" VARCHAR(1000) NOT NULL,
    "title" VARCHAR(1000) NOT NULL,
    "unit" VARCHAR(1000) NOT NULL,
    "criteria" VARCHAR(8000),
    "link" VARCHAR(1000),
    "brand" VARCHAR(1000),
    "origin" VARCHAR(1000),
    "notes" VARCHAR(8000),
    "code_norm" VARCHAR(1000),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "protective_gear_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vendors" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "code" VARCHAR(1000) NOT NULL,
    "title" VARCHAR(1000) NOT NULL,
    "kind" VARCHAR(200) NOT NULL,
    "tax_id" VARCHAR(1000),
    "owner" VARCHAR(1000),
    "contact" VARCHAR(1000),
    "duty" VARCHAR(8000),
    "notes" VARCHAR(8000),
    "code_norm" VARCHAR(1000),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "vendors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "work_items" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "code" VARCHAR(1000) NOT NULL,
    "title" VARCHAR(1000) NOT NULL,
    "parent_id" UUID,
    "unit" VARCHAR(1000) NOT NULL,
    "quantity" DECIMAL NOT NULL DEFAULT 0,
    "notes" VARCHAR(8000),
    "code_norm" VARCHAR(1000),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "work_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contract_terms" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "title" VARCHAR(1000) NOT NULL,
    "kind" VARCHAR(200) NOT NULL,
    "milestone" VARCHAR(200),
    "ref" VARCHAR(1000),
    "notes" VARCHAR(8000),
    "link" VARCHAR(1000),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "contract_terms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "raci_tasks" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "title" VARCHAR(1000) NOT NULL,
    "kind" VARCHAR(200),
    "r_unit_id" UUID,
    "r_others" VARCHAR(8000),
    "a_unit_id" UUID,
    "c_units" VARCHAR(8000),
    "i_units" VARCHAR(8000),
    "owner_id" UUID,
    "output" VARCHAR(8000),
    "handoff" VARCHAR(8000),
    "escalation" VARCHAR(8000),
    "due" DATE,
    "doc_id" UUID,
    "link" VARCHAR(1000),
    "status" VARCHAR(200) NOT NULL,
    "owner" VARCHAR(1000),
    "confirmed" DATE,
    "notes" VARCHAR(8000),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "raci_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "raci_flows" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "title" VARCHAR(1000) NOT NULL,
    "raci_id" UUID,
    "kind" VARCHAR(200),
    "from_unit_id" UUID,
    "check_unit_id" UUID,
    "sign_unit_id" UUID,
    "to_unit_id" UUID,
    "external_party" VARCHAR(8000),
    "signer" VARCHAR(8000),
    "documents" VARCHAR(8000),
    "sla" VARCHAR(1000),
    "return_rule" VARCHAR(8000),
    "doc_id" UUID,
    "link" VARCHAR(1000),
    "status" VARCHAR(200) NOT NULL,
    "notes" VARCHAR(8000),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "raci_flows_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "raci_results" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "title" VARCHAR(1000) NOT NULL,
    "unit_id" UUID NOT NULL,
    "raci_id" UUID,
    "legal_role" VARCHAR(200),
    "contract_unit_id" UUID,
    "invoice_unit_id" UUID,
    "revenue_unit_id" UUID,
    "cost_unit_id" UUID,
    "scope" VARCHAR(8000),
    "internal_contract" VARCHAR(8000),
    "recognition" VARCHAR(8000),
    "pool" VARCHAR(1000),
    "period" VARCHAR(1000),
    "metric" VARCHAR(1000),
    "basis" VARCHAR(8000),
    "share" DECIMAL(18,0),
    "elimination" VARCHAR(8000),
    "doc_id" UUID,
    "link" VARCHAR(1000),
    "status" VARCHAR(200) NOT NULL,
    "owner" VARCHAR(1000),
    "confirmed" DATE,
    "notes" VARCHAR(8000),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "raci_results_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "diagram_nodes" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "title" VARCHAR(1000) NOT NULL,
    "diagram" VARCHAR(200) NOT NULL,
    "kind" VARCHAR(200) NOT NULL,
    "color" VARCHAR(200) NOT NULL,
    "body" VARCHAR(8000),
    "partner_id" UUID,
    "department_id" UUID,
    "person_id" UUID,
    "use_source" VARCHAR(200) NOT NULL,
    "x" DECIMAL NOT NULL DEFAULT 0,
    "y" DECIMAL NOT NULL DEFAULT 0,
    "width" DECIMAL NOT NULL DEFAULT 0,
    "height" DECIMAL NOT NULL DEFAULT 0,
    "notes" VARCHAR(8000),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "diagram_nodes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "diagram_edges" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "title" VARCHAR(1000) NOT NULL,
    "diagram" VARCHAR(200) NOT NULL,
    "from_node_id" UUID NOT NULL,
    "to_node_id" UUID NOT NULL,
    "relation" VARCHAR(200) NOT NULL,
    "line_style" VARCHAR(200) NOT NULL,
    "direction" VARCHAR(200) NOT NULL,
    "route" VARCHAR(200) NOT NULL,
    "from_port" VARCHAR(200) NOT NULL,
    "to_port" VARCHAR(200) NOT NULL,
    "label_dx" DECIMAL(18,0) NOT NULL DEFAULT 0,
    "label_dy" DECIMAL(18,0) NOT NULL DEFAULT 0,
    "notes" VARCHAR(8000),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "diagram_edges_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "sessions_user_id_idx" ON "sessions"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "roles_name_key" ON "roles"("name");

-- CreateIndex
CREATE INDEX "user_project_roles_user_id_idx" ON "user_project_roles"("user_id");

-- CreateIndex
CREATE INDEX "user_project_roles_project_id_idx" ON "user_project_roles"("project_id");

-- CreateIndex
CREATE INDEX "audit_logs_project_id_at_idx" ON "audit_logs"("project_id", "at" DESC);

-- CreateIndex
CREATE INDEX "audit_logs_record_id_idx" ON "audit_logs"("record_id");

-- CreateIndex
CREATE INDEX "audit_logs_at_idx" ON "audit_logs"("at" DESC);

-- CreateIndex
CREATE INDEX "files_record_type_record_id_idx" ON "files"("record_type", "record_id");

-- CreateIndex
CREATE INDEX "files_project_id_idx" ON "files"("project_id");

-- CreateIndex
CREATE INDEX "job_runs_job_started_at_idx" ON "job_runs"("job", "started_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "email_outbox_dedupe_key_key" ON "email_outbox"("dedupe_key");

-- CreateIndex
CREATE INDEX "bid_packages_deleted_at_idx" ON "bid_packages"("deleted_at");

-- CreateIndex
CREATE INDEX "legal_documents_project_id_idx" ON "legal_documents"("project_id");

-- CreateIndex
CREATE INDEX "legal_documents_owner_id_idx" ON "legal_documents"("owner_id");

-- CreateIndex
CREATE INDEX "resources_project_id_idx" ON "resources"("project_id");

-- CreateIndex
CREATE INDEX "resources_work_id_idx" ON "resources"("work_id");

-- CreateIndex
CREATE INDEX "resources_owner_id_idx" ON "resources"("owner_id");

-- CreateIndex
CREATE INDEX "construction_tasks_project_id_idx" ON "construction_tasks"("project_id");

-- CreateIndex
CREATE INDEX "construction_tasks_work_id_idx" ON "construction_tasks"("work_id");

-- CreateIndex
CREATE INDEX "construction_tasks_team_id_idx" ON "construction_tasks"("team_id");

-- CreateIndex
CREATE INDEX "construction_tasks_supervisor_id_idx" ON "construction_tasks"("supervisor_id");

-- CreateIndex
CREATE UNIQUE INDEX "construction_tasks_project_id_code_norm_key" ON "construction_tasks"("project_id", "code_norm");

-- CreateIndex
CREATE INDEX "coordination_items_project_id_idx" ON "coordination_items"("project_id");

-- CreateIndex
CREATE INDEX "quality_checks_project_id_idx" ON "quality_checks"("project_id");

-- CreateIndex
CREATE INDEX "closeout_items_project_id_idx" ON "closeout_items"("project_id");

-- CreateIndex
CREATE INDEX "contract_changes_project_id_idx" ON "contract_changes"("project_id");

-- CreateIndex
CREATE INDEX "revenue_entries_project_id_idx" ON "revenue_entries"("project_id");

-- CreateIndex
CREATE INDEX "cost_entries_project_id_idx" ON "cost_entries"("project_id");

-- CreateIndex
CREATE INDEX "invoices_project_id_idx" ON "invoices"("project_id");

-- CreateIndex
CREATE INDEX "stage_gates_project_id_idx" ON "stage_gates"("project_id");

-- CreateIndex
CREATE INDEX "project_parties_project_id_idx" ON "project_parties"("project_id");

-- CreateIndex
CREATE INDEX "project_parties_parent_id_idx" ON "project_parties"("parent_id");

-- CreateIndex
CREATE INDEX "project_departments_project_id_idx" ON "project_departments"("project_id");

-- CreateIndex
CREATE INDEX "project_departments_parent_id_idx" ON "project_departments"("parent_id");

-- CreateIndex
CREATE INDEX "project_people_project_id_idx" ON "project_people"("project_id");

-- CreateIndex
CREATE INDEX "project_people_parent_id_idx" ON "project_people"("parent_id");

-- CreateIndex
CREATE INDEX "resource_commitments_project_id_idx" ON "resource_commitments"("project_id");

-- CreateIndex
CREATE INDEX "resource_commitments_parent_id_idx" ON "resource_commitments"("parent_id");

-- CreateIndex
CREATE INDEX "productivity_norms_project_id_idx" ON "productivity_norms"("project_id");

-- CreateIndex
CREATE INDEX "productivity_norms_work_id_idx" ON "productivity_norms"("work_id");

-- CreateIndex
CREATE INDEX "site_conditions_project_id_idx" ON "site_conditions"("project_id");

-- CreateIndex
CREATE INDEX "site_conditions_work_id_idx" ON "site_conditions"("work_id");

-- CreateIndex
CREATE INDEX "task_phases_project_id_idx" ON "task_phases"("project_id");

-- CreateIndex
CREATE INDEX "task_phases_parent_id_idx" ON "task_phases"("parent_id");

-- CreateIndex
CREATE UNIQUE INDEX "task_phases_parent_id_number_key" ON "task_phases"("parent_id", "number");

-- CreateIndex
CREATE INDEX "daily_reports_project_id_idx" ON "daily_reports"("project_id");

-- CreateIndex
CREATE INDEX "daily_reports_parent_id_idx" ON "daily_reports"("parent_id");

-- CreateIndex
CREATE UNIQUE INDEX "daily_reports_parent_id_date_key" ON "daily_reports"("parent_id", "date");

-- CreateIndex
CREATE INDEX "materials_project_id_idx" ON "materials"("project_id");

-- CreateIndex
CREATE UNIQUE INDEX "materials_project_id_code_norm_key" ON "materials"("project_id", "code_norm");

-- CreateIndex
CREATE INDEX "equipment_project_id_idx" ON "equipment"("project_id");

-- CreateIndex
CREATE UNIQUE INDEX "equipment_project_id_code_norm_key" ON "equipment"("project_id", "code_norm");

-- CreateIndex
CREATE INDEX "protective_gear_project_id_idx" ON "protective_gear"("project_id");

-- CreateIndex
CREATE UNIQUE INDEX "protective_gear_project_id_code_norm_key" ON "protective_gear"("project_id", "code_norm");

-- CreateIndex
CREATE INDEX "vendors_project_id_idx" ON "vendors"("project_id");

-- CreateIndex
CREATE UNIQUE INDEX "vendors_project_id_code_norm_key" ON "vendors"("project_id", "code_norm");

-- CreateIndex
CREATE INDEX "work_items_project_id_idx" ON "work_items"("project_id");

-- CreateIndex
CREATE INDEX "work_items_parent_id_idx" ON "work_items"("parent_id");

-- CreateIndex
CREATE UNIQUE INDEX "work_items_project_id_code_norm_key" ON "work_items"("project_id", "code_norm");

-- CreateIndex
CREATE INDEX "contract_terms_project_id_idx" ON "contract_terms"("project_id");

-- CreateIndex
CREATE INDEX "raci_tasks_project_id_idx" ON "raci_tasks"("project_id");

-- CreateIndex
CREATE INDEX "raci_tasks_r_unit_id_idx" ON "raci_tasks"("r_unit_id");

-- CreateIndex
CREATE INDEX "raci_tasks_a_unit_id_idx" ON "raci_tasks"("a_unit_id");

-- CreateIndex
CREATE INDEX "raci_tasks_owner_id_idx" ON "raci_tasks"("owner_id");

-- CreateIndex
CREATE INDEX "raci_tasks_doc_id_idx" ON "raci_tasks"("doc_id");

-- CreateIndex
CREATE INDEX "raci_flows_project_id_idx" ON "raci_flows"("project_id");

-- CreateIndex
CREATE INDEX "raci_flows_raci_id_idx" ON "raci_flows"("raci_id");

-- CreateIndex
CREATE INDEX "raci_flows_from_unit_id_idx" ON "raci_flows"("from_unit_id");

-- CreateIndex
CREATE INDEX "raci_flows_check_unit_id_idx" ON "raci_flows"("check_unit_id");

-- CreateIndex
CREATE INDEX "raci_flows_sign_unit_id_idx" ON "raci_flows"("sign_unit_id");

-- CreateIndex
CREATE INDEX "raci_flows_to_unit_id_idx" ON "raci_flows"("to_unit_id");

-- CreateIndex
CREATE INDEX "raci_flows_doc_id_idx" ON "raci_flows"("doc_id");

-- CreateIndex
CREATE INDEX "raci_results_project_id_idx" ON "raci_results"("project_id");

-- CreateIndex
CREATE INDEX "raci_results_unit_id_idx" ON "raci_results"("unit_id");

-- CreateIndex
CREATE INDEX "raci_results_raci_id_idx" ON "raci_results"("raci_id");

-- CreateIndex
CREATE INDEX "raci_results_contract_unit_id_idx" ON "raci_results"("contract_unit_id");

-- CreateIndex
CREATE INDEX "raci_results_invoice_unit_id_idx" ON "raci_results"("invoice_unit_id");

-- CreateIndex
CREATE INDEX "raci_results_revenue_unit_id_idx" ON "raci_results"("revenue_unit_id");

-- CreateIndex
CREATE INDEX "raci_results_cost_unit_id_idx" ON "raci_results"("cost_unit_id");

-- CreateIndex
CREATE INDEX "raci_results_doc_id_idx" ON "raci_results"("doc_id");

-- CreateIndex
CREATE INDEX "diagram_nodes_project_id_idx" ON "diagram_nodes"("project_id");

-- CreateIndex
CREATE INDEX "diagram_nodes_partner_id_idx" ON "diagram_nodes"("partner_id");

-- CreateIndex
CREATE INDEX "diagram_nodes_department_id_idx" ON "diagram_nodes"("department_id");

-- CreateIndex
CREATE INDEX "diagram_nodes_person_id_idx" ON "diagram_nodes"("person_id");

-- CreateIndex
CREATE INDEX "diagram_edges_project_id_idx" ON "diagram_edges"("project_id");

-- CreateIndex
CREATE INDEX "diagram_edges_from_node_id_idx" ON "diagram_edges"("from_node_id");

-- CreateIndex
CREATE INDEX "diagram_edges_to_node_id_idx" ON "diagram_edges"("to_node_id");

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_project_roles" ADD CONSTRAINT "user_project_roles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_project_roles" ADD CONSTRAINT "user_project_roles_granted_by_fkey" FOREIGN KEY ("granted_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "user_project_roles" ADD CONSTRAINT "user_project_roles_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_project_roles" ADD CONSTRAINT "user_project_roles_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "bid_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "files" ADD CONSTRAINT "files_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "files" ADD CONSTRAINT "files_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "bid_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_digests" ADD CONSTRAINT "project_digests_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "bid_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bid_packages" ADD CONSTRAINT "bid_packages_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "bid_packages" ADD CONSTRAINT "bid_packages_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "bid_packages" ADD CONSTRAINT "bid_packages_deleted_by_fkey" FOREIGN KEY ("deleted_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "legal_documents" ADD CONSTRAINT "legal_documents_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "bid_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "legal_documents" ADD CONSTRAINT "legal_documents_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "legal_documents" ADD CONSTRAINT "legal_documents_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "legal_documents" ADD CONSTRAINT "legal_documents_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "project_people"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "resources" ADD CONSTRAINT "resources_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "bid_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resources" ADD CONSTRAINT "resources_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "resources" ADD CONSTRAINT "resources_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "resources" ADD CONSTRAINT "resources_work_id_fkey" FOREIGN KEY ("work_id") REFERENCES "work_items"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "resources" ADD CONSTRAINT "resources_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "project_people"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "construction_tasks" ADD CONSTRAINT "construction_tasks_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "bid_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "construction_tasks" ADD CONSTRAINT "construction_tasks_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "construction_tasks" ADD CONSTRAINT "construction_tasks_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "construction_tasks" ADD CONSTRAINT "construction_tasks_work_id_fkey" FOREIGN KEY ("work_id") REFERENCES "work_items"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "construction_tasks" ADD CONSTRAINT "construction_tasks_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "project_people"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "construction_tasks" ADD CONSTRAINT "construction_tasks_supervisor_id_fkey" FOREIGN KEY ("supervisor_id") REFERENCES "project_people"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "coordination_items" ADD CONSTRAINT "coordination_items_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "bid_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coordination_items" ADD CONSTRAINT "coordination_items_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "coordination_items" ADD CONSTRAINT "coordination_items_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "quality_checks" ADD CONSTRAINT "quality_checks_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "bid_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quality_checks" ADD CONSTRAINT "quality_checks_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "quality_checks" ADD CONSTRAINT "quality_checks_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "closeout_items" ADD CONSTRAINT "closeout_items_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "bid_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "closeout_items" ADD CONSTRAINT "closeout_items_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "closeout_items" ADD CONSTRAINT "closeout_items_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "contract_changes" ADD CONSTRAINT "contract_changes_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "bid_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_changes" ADD CONSTRAINT "contract_changes_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "contract_changes" ADD CONSTRAINT "contract_changes_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "revenue_entries" ADD CONSTRAINT "revenue_entries_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "bid_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "revenue_entries" ADD CONSTRAINT "revenue_entries_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "revenue_entries" ADD CONSTRAINT "revenue_entries_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "cost_entries" ADD CONSTRAINT "cost_entries_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "bid_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cost_entries" ADD CONSTRAINT "cost_entries_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "cost_entries" ADD CONSTRAINT "cost_entries_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "bid_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "stage_gates" ADD CONSTRAINT "stage_gates_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "bid_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stage_gates" ADD CONSTRAINT "stage_gates_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "stage_gates" ADD CONSTRAINT "stage_gates_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "project_parties" ADD CONSTRAINT "project_parties_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "bid_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_parties" ADD CONSTRAINT "project_parties_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "project_parties" ADD CONSTRAINT "project_parties_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "project_parties" ADD CONSTRAINT "project_parties_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "project_parties"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "project_departments" ADD CONSTRAINT "project_departments_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "bid_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_departments" ADD CONSTRAINT "project_departments_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "project_departments" ADD CONSTRAINT "project_departments_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "project_departments" ADD CONSTRAINT "project_departments_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "project_departments"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "project_people" ADD CONSTRAINT "project_people_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "bid_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_people" ADD CONSTRAINT "project_people_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "project_people" ADD CONSTRAINT "project_people_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "project_people" ADD CONSTRAINT "project_people_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "project_departments"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "resource_commitments" ADD CONSTRAINT "resource_commitments_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "bid_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resource_commitments" ADD CONSTRAINT "resource_commitments_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "resource_commitments" ADD CONSTRAINT "resource_commitments_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "resource_commitments" ADD CONSTRAINT "resource_commitments_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "resources"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "productivity_norms" ADD CONSTRAINT "productivity_norms_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "bid_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "productivity_norms" ADD CONSTRAINT "productivity_norms_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "productivity_norms" ADD CONSTRAINT "productivity_norms_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "productivity_norms" ADD CONSTRAINT "productivity_norms_work_id_fkey" FOREIGN KEY ("work_id") REFERENCES "work_items"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "site_conditions" ADD CONSTRAINT "site_conditions_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "bid_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "site_conditions" ADD CONSTRAINT "site_conditions_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "site_conditions" ADD CONSTRAINT "site_conditions_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "site_conditions" ADD CONSTRAINT "site_conditions_work_id_fkey" FOREIGN KEY ("work_id") REFERENCES "work_items"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "task_phases" ADD CONSTRAINT "task_phases_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "bid_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "task_phases" ADD CONSTRAINT "task_phases_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "task_phases" ADD CONSTRAINT "task_phases_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "task_phases" ADD CONSTRAINT "task_phases_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "construction_tasks"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "daily_reports" ADD CONSTRAINT "daily_reports_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "bid_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_reports" ADD CONSTRAINT "daily_reports_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "daily_reports" ADD CONSTRAINT "daily_reports_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "daily_reports" ADD CONSTRAINT "daily_reports_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "task_phases"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "materials" ADD CONSTRAINT "materials_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "bid_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "materials" ADD CONSTRAINT "materials_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "materials" ADD CONSTRAINT "materials_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "equipment" ADD CONSTRAINT "equipment_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "bid_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "equipment" ADD CONSTRAINT "equipment_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "equipment" ADD CONSTRAINT "equipment_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "protective_gear" ADD CONSTRAINT "protective_gear_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "bid_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "protective_gear" ADD CONSTRAINT "protective_gear_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "protective_gear" ADD CONSTRAINT "protective_gear_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "vendors" ADD CONSTRAINT "vendors_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "bid_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vendors" ADD CONSTRAINT "vendors_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "vendors" ADD CONSTRAINT "vendors_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "work_items" ADD CONSTRAINT "work_items_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "bid_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "work_items" ADD CONSTRAINT "work_items_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "work_items" ADD CONSTRAINT "work_items_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "work_items" ADD CONSTRAINT "work_items_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "work_items"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "contract_terms" ADD CONSTRAINT "contract_terms_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "bid_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_terms" ADD CONSTRAINT "contract_terms_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "contract_terms" ADD CONSTRAINT "contract_terms_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "raci_tasks" ADD CONSTRAINT "raci_tasks_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "bid_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "raci_tasks" ADD CONSTRAINT "raci_tasks_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "raci_tasks" ADD CONSTRAINT "raci_tasks_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "raci_tasks" ADD CONSTRAINT "raci_tasks_r_unit_id_fkey" FOREIGN KEY ("r_unit_id") REFERENCES "project_parties"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "raci_tasks" ADD CONSTRAINT "raci_tasks_a_unit_id_fkey" FOREIGN KEY ("a_unit_id") REFERENCES "project_parties"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "raci_tasks" ADD CONSTRAINT "raci_tasks_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "project_people"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "raci_tasks" ADD CONSTRAINT "raci_tasks_doc_id_fkey" FOREIGN KEY ("doc_id") REFERENCES "legal_documents"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "raci_flows" ADD CONSTRAINT "raci_flows_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "bid_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "raci_flows" ADD CONSTRAINT "raci_flows_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "raci_flows" ADD CONSTRAINT "raci_flows_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "raci_flows" ADD CONSTRAINT "raci_flows_raci_id_fkey" FOREIGN KEY ("raci_id") REFERENCES "raci_tasks"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "raci_flows" ADD CONSTRAINT "raci_flows_from_unit_id_fkey" FOREIGN KEY ("from_unit_id") REFERENCES "project_parties"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "raci_flows" ADD CONSTRAINT "raci_flows_check_unit_id_fkey" FOREIGN KEY ("check_unit_id") REFERENCES "project_parties"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "raci_flows" ADD CONSTRAINT "raci_flows_sign_unit_id_fkey" FOREIGN KEY ("sign_unit_id") REFERENCES "project_parties"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "raci_flows" ADD CONSTRAINT "raci_flows_to_unit_id_fkey" FOREIGN KEY ("to_unit_id") REFERENCES "project_parties"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "raci_flows" ADD CONSTRAINT "raci_flows_doc_id_fkey" FOREIGN KEY ("doc_id") REFERENCES "legal_documents"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "raci_results" ADD CONSTRAINT "raci_results_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "bid_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "raci_results" ADD CONSTRAINT "raci_results_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "raci_results" ADD CONSTRAINT "raci_results_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "raci_results" ADD CONSTRAINT "raci_results_unit_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "project_parties"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "raci_results" ADD CONSTRAINT "raci_results_raci_id_fkey" FOREIGN KEY ("raci_id") REFERENCES "raci_tasks"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "raci_results" ADD CONSTRAINT "raci_results_contract_unit_id_fkey" FOREIGN KEY ("contract_unit_id") REFERENCES "project_parties"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "raci_results" ADD CONSTRAINT "raci_results_invoice_unit_id_fkey" FOREIGN KEY ("invoice_unit_id") REFERENCES "project_parties"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "raci_results" ADD CONSTRAINT "raci_results_revenue_unit_id_fkey" FOREIGN KEY ("revenue_unit_id") REFERENCES "project_parties"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "raci_results" ADD CONSTRAINT "raci_results_cost_unit_id_fkey" FOREIGN KEY ("cost_unit_id") REFERENCES "project_parties"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "raci_results" ADD CONSTRAINT "raci_results_doc_id_fkey" FOREIGN KEY ("doc_id") REFERENCES "legal_documents"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "diagram_nodes" ADD CONSTRAINT "diagram_nodes_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "bid_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diagram_nodes" ADD CONSTRAINT "diagram_nodes_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "diagram_nodes" ADD CONSTRAINT "diagram_nodes_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "diagram_nodes" ADD CONSTRAINT "diagram_nodes_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "project_parties"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "diagram_nodes" ADD CONSTRAINT "diagram_nodes_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "project_departments"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "diagram_nodes" ADD CONSTRAINT "diagram_nodes_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "project_people"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "diagram_edges" ADD CONSTRAINT "diagram_edges_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "bid_packages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diagram_edges" ADD CONSTRAINT "diagram_edges_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "diagram_edges" ADD CONSTRAINT "diagram_edges_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "diagram_edges" ADD CONSTRAINT "diagram_edges_from_node_id_fkey" FOREIGN KEY ("from_node_id") REFERENCES "diagram_nodes"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "diagram_edges" ADD CONSTRAINT "diagram_edges_to_node_id_fkey" FOREIGN KEY ("to_node_id") REFERENCES "diagram_nodes"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- ===== PLAN §5.4–5.5: phần viết tay/sinh từ registry (prisma/sql/*.sql) =====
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

-- SINH TỰ ĐỘNG bởi tools/codegen từ registry. KHÔNG sửa tay — chạy `pnpm codegen`.

-- Áp dụng trong migration (PLAN §5.4a–d). Mọi câu lệnh idempotent (DROP … IF EXISTS trước khi tạo).


-- project → bid_packages
ALTER TABLE "bid_packages" DROP CONSTRAINT IF EXISTS "bid_packages_lead_unit_list_chk";
ALTER TABLE "bid_packages" ADD CONSTRAINT "bid_packages_lead_unit_list_chk" CHECK ("lead_unit" IN ('ACT Holding', 'ACT Telecom', 'ACT Service', 'ACT IDS', 'ACT NET', 'ACT Energy', 'ACT Solution', 'ACT Hightech', 'SDT', 'ACT Group', 'ACT Miền Nam'));
ALTER TABLE "bid_packages" DROP CONSTRAINT IF EXISTS "bid_packages_province_list_chk";
ALTER TABLE "bid_packages" ADD CONSTRAINT "bid_packages_province_list_chk" CHECK ("province" IN ('An Giang', 'Bắc Ninh', 'Cà Mau', 'Cần Thơ', 'Cao Bằng', 'Đà Nẵng', 'Đắk Lắk', 'Điện Biên', 'Đồng Nai', 'Đồng Tháp', 'Gia Lai', 'Hà Nội', 'Hà Tĩnh', 'Hải Phòng', 'Hưng Yên', 'Huế', 'Khánh Hòa', 'Lai Châu', 'Lâm Đồng', 'Lạng Sơn', 'Lào Cai', 'Nghệ An', 'Ninh Bình', 'Phú Thọ', 'Quảng Ngãi', 'Quảng Ninh', 'Quảng Trị', 'Sơn La', 'Tây Ninh', 'Thái Nguyên', 'Thanh Hóa', 'TP.HCM', 'Tuyên Quang', 'Vĩnh Long'));
ALTER TABLE "bid_packages" DROP CONSTRAINT IF EXISTS "bid_packages_estimate_status_list_chk";
ALTER TABLE "bid_packages" ADD CONSTRAINT "bid_packages_estimate_status_list_chk" CHECK ("estimate_status" IN ('Chưa có thông tin', 'Dự kiến', 'Chính thức'));
ALTER TABLE "bid_packages" DROP CONSTRAINT IF EXISTS "bid_packages_estimate_gross_range_chk";
ALTER TABLE "bid_packages" ADD CONSTRAINT "bid_packages_estimate_gross_range_chk" CHECK ("estimate_gross" >= 0 AND "estimate_gross" <= 1000000000000000);
ALTER TABLE "bid_packages" DROP CONSTRAINT IF EXISTS "bid_packages_bid_status_list_chk";
ALTER TABLE "bid_packages" ADD CONSTRAINT "bid_packages_bid_status_list_chk" CHECK ("bid_status" IN ('Chưa có thông tin', 'Dự kiến', 'Chính thức'));
ALTER TABLE "bid_packages" DROP CONSTRAINT IF EXISTS "bid_packages_bid_gross_range_chk";
ALTER TABLE "bid_packages" ADD CONSTRAINT "bid_packages_bid_gross_range_chk" CHECK ("bid_gross" >= 0 AND "bid_gross" <= 1000000000000000);
ALTER TABLE "bid_packages" DROP CONSTRAINT IF EXISTS "bid_packages_contract_status_list_chk";
ALTER TABLE "bid_packages" ADD CONSTRAINT "bid_packages_contract_status_list_chk" CHECK ("contract_status" IN ('Chưa có thông tin', 'Dự kiến', 'Chính thức'));
ALTER TABLE "bid_packages" DROP CONSTRAINT IF EXISTS "bid_packages_contract_gross_range_chk";
ALTER TABLE "bid_packages" ADD CONSTRAINT "bid_packages_contract_gross_range_chk" CHECK ("contract_gross" >= 0 AND "contract_gross" <= 1000000000000000);
ALTER TABLE "bid_packages" DROP CONSTRAINT IF EXISTS "bid_packages_contract_vat_range_chk";
ALTER TABLE "bid_packages" ADD CONSTRAINT "bid_packages_contract_vat_range_chk" CHECK ("contract_vat" >= 0 AND "contract_vat" <= 1000000000000000);
ALTER TABLE "bid_packages" DROP CONSTRAINT IF EXISTS "bid_packages_contract_range_chk";
ALTER TABLE "bid_packages" ADD CONSTRAINT "bid_packages_contract_range_chk" CHECK ("contract" >= 0 AND "contract" <= 1000000000000000);
ALTER TABLE "bid_packages" DROP CONSTRAINT IF EXISTS "bid_packages_start_status_list_chk";
ALTER TABLE "bid_packages" ADD CONSTRAINT "bid_packages_start_status_list_chk" CHECK ("start_status" IN ('Chưa có thông tin', 'Kế hoạch'));
ALTER TABLE "bid_packages" DROP CONSTRAINT IF EXISTS "bid_packages_due_status_list_chk";
ALTER TABLE "bid_packages" ADD CONSTRAINT "bid_packages_due_status_list_chk" CHECK ("due_status" IN ('Chưa có thông tin', 'Kế hoạch', 'Yêu cầu của CĐT'));
ALTER TABLE "bid_packages" DROP CONSTRAINT IF EXISTS "bid_packages_budget_range_chk";
ALTER TABLE "bid_packages" ADD CONSTRAINT "bid_packages_budget_range_chk" CHECK ("budget" >= 0 AND "budget" <= 1000000000000000);
ALTER TABLE "bid_packages" DROP CONSTRAINT IF EXISTS "bid_packages_remaining_range_chk";
ALTER TABLE "bid_packages" ADD CONSTRAINT "bid_packages_remaining_range_chk" CHECK ("remaining" >= 0 AND "remaining" <= 1000000000000000);
ALTER TABLE "bid_packages" DROP CONSTRAINT IF EXISTS "bid_packages_estimate_status_gross_chk";
ALTER TABLE "bid_packages" ADD CONSTRAINT "bid_packages_estimate_status_gross_chk" CHECK (("estimate_status" IS DISTINCT FROM 'Chưa có thông tin') = ("estimate_gross" IS NOT NULL));
ALTER TABLE "bid_packages" DROP CONSTRAINT IF EXISTS "bid_packages_bid_status_gross_chk";
ALTER TABLE "bid_packages" ADD CONSTRAINT "bid_packages_bid_status_gross_chk" CHECK (("bid_status" IS DISTINCT FROM 'Chưa có thông tin') = ("bid_gross" IS NOT NULL));
ALTER TABLE "bid_packages" DROP CONSTRAINT IF EXISTS "bid_packages_contract_status_gross_chk";
ALTER TABLE "bid_packages" ADD CONSTRAINT "bid_packages_contract_status_gross_chk" CHECK (("contract_status" IS DISTINCT FROM 'Chưa có thông tin') = ("contract_gross" IS NOT NULL));
ALTER TABLE "bid_packages" DROP CONSTRAINT IF EXISTS "bid_packages_contract_vat_chk";
ALTER TABLE "bid_packages" ADD CONSTRAINT "bid_packages_contract_vat_chk" CHECK ("contract_vat" IS NULL OR ("contract_gross" IS NOT NULL AND "contract_vat" <= "contract_gross" AND "contract" = "contract_gross" - "contract_vat"));
ALTER TABLE "bid_packages" DROP CONSTRAINT IF EXISTS "bid_packages_start_due_chk";
ALTER TABLE "bid_packages" ADD CONSTRAINT "bid_packages_start_due_chk" CHECK ("start" IS NULL OR "due" IS NULL OR "start" <= "due");
ALTER TABLE "bid_packages" DROP CONSTRAINT IF EXISTS "bid_packages_stage_range_chk";
ALTER TABLE "bid_packages" ADD CONSTRAINT "bid_packages_stage_range_chk" CHECK ("stage" BETWEEN 0 AND 6);

-- docs → legal_documents
ALTER TABLE "legal_documents" DROP CONSTRAINT IF EXISTS "legal_documents_kind_list_chk";
ALTER TABLE "legal_documents" ADD CONSTRAINT "legal_documents_kind_list_chk" CHECK ("kind" IN ('Pháp lý', 'Hợp đồng / Phụ lục', 'Bảo lãnh / Bảo hiểm', 'Thiết kế / Bản vẽ', 'Biện pháp thi công', 'Bàn giao mặt bằng', 'Hồ sơ khác', 'Hồ sơ thầu'));
ALTER TABLE "legal_documents" DROP CONSTRAINT IF EXISTS "legal_documents_status_list_chk";
ALTER TABLE "legal_documents" ADD CONSTRAINT "legal_documents_status_list_chk" CHECK ("status" IN ('Chưa nộp', 'Đã nộp', 'Cần bổ sung', 'Đã duyệt / Có hiệu lực', 'Chưa ký - dự kiến', 'Đã ký'));
ALTER TABLE "legal_documents" DROP CONSTRAINT IF EXISTS "legal_documents_link_url_chk";
ALTER TABLE "legal_documents" ADD CONSTRAINT "legal_documents_link_url_chk" CHECK ("link" ~* '^https?://');
ALTER TABLE "legal_documents" DROP CONSTRAINT IF EXISTS "legal_documents_bid_method_list_chk";
ALTER TABLE "legal_documents" ADD CONSTRAINT "legal_documents_bid_method_list_chk" CHECK ("bid_method" IN ('Chỉ định', 'Chào hàng cạnh tranh', 'Đấu thầu hạn chế', 'Đấu thầu rộng rãi'));
ALTER TABLE "legal_documents" DROP CONSTRAINT IF EXISTS "legal_documents_bid_channel_list_chk";
ALTER TABLE "legal_documents" ADD CONSTRAINT "legal_documents_bid_channel_list_chk" CHECK ("bid_channel" IN ('Qua mạng', 'Trực tiếp'));
ALTER TABLE "legal_documents" DROP CONSTRAINT IF EXISTS "legal_documents_direct_mode_list_chk";
ALTER TABLE "legal_documents" ADD CONSTRAINT "legal_documents_direct_mode_list_chk" CHECK ("direct_mode" IN ('Thông thường', 'Rút gọn'));
ALTER TABLE "legal_documents" DROP CONSTRAINT IF EXISTS "legal_documents_bid_scenario_list_chk";
ALTER TABLE "legal_documents" ADD CONSTRAINT "legal_documents_bid_scenario_list_chk" CHECK ("bid_scenario" IN ('Thông thường', 'Nhanh'));
ALTER TABLE "legal_documents" DROP CONSTRAINT IF EXISTS "legal_documents_bid_step_list_chk";
ALTER TABLE "legal_documents" ADD CONSTRAINT "legal_documents_bid_step_list_chk" CHECK ("bid_step" IN ('1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15', '16', '17', '18', '19', '20', '21'));
ALTER TABLE "legal_documents" DROP CONSTRAINT IF EXISTS "legal_documents_bid_date_basis_list_chk";
ALTER TABLE "legal_documents" ADD CONSTRAINT "legal_documents_bid_date_basis_list_chk" CHECK ("bid_date_basis" IN ('Đã hoàn thành bước', 'Bắt đầu bước'));
ALTER TABLE "legal_documents" DROP CONSTRAINT IF EXISTS "legal_documents_bid_required_chk";
ALTER TABLE "legal_documents" ADD CONSTRAINT "legal_documents_bid_required_chk" CHECK ("kind" <> 'Hồ sơ thầu' OR ("bid_method" IS NOT NULL AND "bid_channel" IS NOT NULL AND "bid_step" IS NOT NULL));
ALTER TABLE "legal_documents" DROP CONSTRAINT IF EXISTS "legal_documents_bid_only_chk";
ALTER TABLE "legal_documents" ADD CONSTRAINT "legal_documents_bid_only_chk" CHECK ("kind" = 'Hồ sơ thầu' OR ("bid_method" IS NULL AND "bid_channel" IS NULL AND "direct_mode" IS NULL AND "bid_scenario" IS NULL AND "bid_step" IS NULL AND "bid_date" IS NULL AND "bid_date_basis" IS NULL AND "approval_date" IS NULL AND "bid_overrides" IS NULL));
ALTER TABLE "legal_documents" DROP CONSTRAINT IF EXISTS "legal_documents_expiry_effective_chk";
ALTER TABLE "legal_documents" ADD CONSTRAINT "legal_documents_expiry_effective_chk" CHECK ("expiry" IS NULL OR "effective" IS NULL OR "expiry" >= "effective");

-- resources → resources
ALTER TABLE "resources" DROP CONSTRAINT IF EXISTS "resources_kind_list_chk";
ALTER TABLE "resources" ADD CONSTRAINT "resources_kind_list_chk" CHECK ("kind" IN ('Vật tư ACT cấp', 'Nhân lực', 'Phương tiện', 'Thiết bị', 'Kho bãi', 'Nhà thầu phụ', 'Nguồn lực khác', 'Vật tư chính CĐT cấp', 'Bảo hộ lao động'));
ALTER TABLE "resources" DROP CONSTRAINT IF EXISTS "resources_needed_range_chk";
ALTER TABLE "resources" ADD CONSTRAINT "resources_needed_range_chk" CHECK ("needed" > 0 AND "needed" <= 1000000000000000);
ALTER TABLE "resources" DROP CONSTRAINT IF EXISTS "resources_design_range_chk";
ALTER TABLE "resources" ADD CONSTRAINT "resources_design_range_chk" CHECK ("design" >= 0 AND "design" <= 1000000000000000);

-- tasks → construction_tasks
ALTER TABLE "construction_tasks" DROP CONSTRAINT IF EXISTS "construction_tasks_assigned_range_chk";
ALTER TABLE "construction_tasks" ADD CONSTRAINT "construction_tasks_assigned_range_chk" CHECK ("assigned" > 0 AND "assigned" <= 1000000000000000);

-- coord → coordination_items
ALTER TABLE "coordination_items" DROP CONSTRAINT IF EXISTS "coordination_items_kind_list_chk";
ALTER TABLE "coordination_items" ADD CONSTRAINT "coordination_items_kind_list_chk" CHECK ("kind" IN ('Yêu cầu thông tin (RFI)', 'Họp / Quyết định', 'Mặt bằng', 'Vướng mắc kỹ thuật', 'Thay đổi / Phát sinh', 'Rủi ro', 'Phối hợp khác', 'Pháp lý và Hồ sơ', 'Nguồn lực', 'Thi công'));
ALTER TABLE "coordination_items" DROP CONSTRAINT IF EXISTS "coordination_items_priority_list_chk";
ALTER TABLE "coordination_items" ADD CONSTRAINT "coordination_items_priority_list_chk" CHECK ("priority" IN ('Bình thường', 'Cao', 'Khẩn'));
ALTER TABLE "coordination_items" DROP CONSTRAINT IF EXISTS "coordination_items_status_list_chk";
ALTER TABLE "coordination_items" ADD CONSTRAINT "coordination_items_status_list_chk" CHECK ("status" IN ('Mở', 'Đang xử lý', 'Chờ xác nhận', 'Đã đóng'));
ALTER TABLE "coordination_items" DROP CONSTRAINT IF EXISTS "coordination_items_link_url_chk";
ALTER TABLE "coordination_items" ADD CONSTRAINT "coordination_items_link_url_chk" CHECK ("link" ~* '^https?://');

-- quality → quality_checks
ALTER TABLE "quality_checks" DROP CONSTRAINT IF EXISTS "quality_checks_kind_list_chk";
ALTER TABLE "quality_checks" ADD CONSTRAINT "quality_checks_kind_list_chk" CHECK ("kind" IN ('Kiểm tra vật tư đầu vào', 'Kiểm tra thi công', 'Thí nghiệm / Kiểm định', 'Yêu cầu nghiệm thu (IR)', 'Sai lỗi chất lượng (NCR)', 'An toàn lao động (HSE)', 'Môi trường'));
ALTER TABLE "quality_checks" DROP CONSTRAINT IF EXISTS "quality_checks_result_list_chk";
ALTER TABLE "quality_checks" ADD CONSTRAINT "quality_checks_result_list_chk" CHECK ("result" IN ('Chưa đánh giá', 'Đạt', 'Không đạt', 'Cần kiểm tra lại'));
ALTER TABLE "quality_checks" DROP CONSTRAINT IF EXISTS "quality_checks_status_list_chk";
ALTER TABLE "quality_checks" ADD CONSTRAINT "quality_checks_status_list_chk" CHECK ("status" IN ('Mở', 'Đang xử lý', 'Chờ xác nhận', 'Đã đóng'));
ALTER TABLE "quality_checks" DROP CONSTRAINT IF EXISTS "quality_checks_link_url_chk";
ALTER TABLE "quality_checks" ADD CONSTRAINT "quality_checks_link_url_chk" CHECK ("link" ~* '^https?://');

-- close → closeout_items
ALTER TABLE "closeout_items" DROP CONSTRAINT IF EXISTS "closeout_items_kind_list_chk";
ALTER TABLE "closeout_items" ADD CONSTRAINT "closeout_items_kind_list_chk" CHECK ("kind" IN ('Xác nhận khối lượng', 'Nghiệm thu giai đoạn', 'Nghiệm thu bàn giao', 'Bản vẽ hoàn công', 'Hồ sơ bàn giao / Vận hành', 'Quyết toán', 'Bảo hành / Khoản giữ lại'));
ALTER TABLE "closeout_items" DROP CONSTRAINT IF EXISTS "closeout_items_status_list_chk";
ALTER TABLE "closeout_items" ADD CONSTRAINT "closeout_items_status_list_chk" CHECK ("status" IN ('Chưa lập', 'Đang lập', 'Đã nộp', 'Cần bổ sung', 'Đã xác nhận'));
ALTER TABLE "closeout_items" DROP CONSTRAINT IF EXISTS "closeout_items_amount_range_chk";
ALTER TABLE "closeout_items" ADD CONSTRAINT "closeout_items_amount_range_chk" CHECK ("amount" >= 0 AND "amount" <= 1000000000000000);
ALTER TABLE "closeout_items" DROP CONSTRAINT IF EXISTS "closeout_items_link_url_chk";
ALTER TABLE "closeout_items" ADD CONSTRAINT "closeout_items_link_url_chk" CHECK ("link" ~* '^https?://');

-- changes → contract_changes
ALTER TABLE "contract_changes" DROP CONSTRAINT IF EXISTS "contract_changes_amount_range_chk";
ALTER TABLE "contract_changes" ADD CONSTRAINT "contract_changes_amount_range_chk" CHECK ("amount" >= -1000000000000000 AND "amount" <= 1000000000000000);
ALTER TABLE "contract_changes" DROP CONSTRAINT IF EXISTS "contract_changes_status_list_chk";
ALTER TABLE "contract_changes" ADD CONSTRAINT "contract_changes_status_list_chk" CHECK ("status" IN ('Đề xuất', 'Đang thẩm định', 'Đã duyệt', 'Từ chối'));
ALTER TABLE "contract_changes" DROP CONSTRAINT IF EXISTS "contract_changes_link_url_chk";
ALTER TABLE "contract_changes" ADD CONSTRAINT "contract_changes_link_url_chk" CHECK ("link" ~* '^https?://');

-- revenue → revenue_entries
ALTER TABLE "revenue_entries" DROP CONSTRAINT IF EXISTS "revenue_entries_amount_range_chk";
ALTER TABLE "revenue_entries" ADD CONSTRAINT "revenue_entries_amount_range_chk" CHECK ("amount" >= -1000000000000000 AND "amount" <= 1000000000000000);
ALTER TABLE "revenue_entries" DROP CONSTRAINT IF EXISTS "revenue_entries_status_list_chk";
ALTER TABLE "revenue_entries" ADD CONSTRAINT "revenue_entries_status_list_chk" CHECK ("status" IN ('Dự kiến', 'Đã ghi nhận'));

-- cost → cost_entries
ALTER TABLE "cost_entries" DROP CONSTRAINT IF EXISTS "cost_entries_kind_list_chk";
ALTER TABLE "cost_entries" ADD CONSTRAINT "cost_entries_kind_list_chk" CHECK ("kind" IN ('Vật tư', 'Nhân công', 'Nhà thầu phụ', 'Phương tiện / Thiết bị', 'Kho bãi', 'Chi phí chung', 'Khác'));
ALTER TABLE "cost_entries" DROP CONSTRAINT IF EXISTS "cost_entries_committed_range_chk";
ALTER TABLE "cost_entries" ADD CONSTRAINT "cost_entries_committed_range_chk" CHECK ("committed" >= 0 AND "committed" <= 1000000000000000);
ALTER TABLE "cost_entries" DROP CONSTRAINT IF EXISTS "cost_entries_amount_range_chk";
ALTER TABLE "cost_entries" ADD CONSTRAINT "cost_entries_amount_range_chk" CHECK ("amount" >= 0 AND "amount" <= 1000000000000000);

-- invoice → invoices
ALTER TABLE "invoices" DROP CONSTRAINT IF EXISTS "invoices_status_list_chk";
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_status_list_chk" CHECK ("status" IN ('Dự kiến', 'Đã xuất', 'Đã hủy'));
ALTER TABLE "invoices" DROP CONSTRAINT IF EXISTS "invoices_amount_range_chk";
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_amount_range_chk" CHECK ("amount" >= 0 AND "amount" <= 1000000000000000);
ALTER TABLE "invoices" DROP CONSTRAINT IF EXISTS "invoices_vat_range_chk";
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_vat_range_chk" CHECK ("vat" >= 0 AND "vat" <= 1000000000000000);
ALTER TABLE "invoices" DROP CONSTRAINT IF EXISTS "invoices_paid_range_chk";
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_paid_range_chk" CHECK ("paid" >= 0 AND "paid" <= 1000000000000000);
ALTER TABLE "invoices" DROP CONSTRAINT IF EXISTS "invoices_retained_range_chk";
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_retained_range_chk" CHECK ("retained" >= 0 AND "retained" <= 1000000000000000);
ALTER TABLE "invoices" DROP CONSTRAINT IF EXISTS "invoices_link_url_chk";
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_link_url_chk" CHECK ("link" ~* '^https?://');
ALTER TABLE "invoices" DROP CONSTRAINT IF EXISTS "invoices_issued_chk";
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_issued_chk" CHECK ("status" <> 'Đã xuất' OR ("date" IS NOT NULL AND "amount" + "vat" > 0));
ALTER TABLE "invoices" DROP CONSTRAINT IF EXISTS "invoices_paid_chk";
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_paid_chk" CHECK ("paid" <= "amount" + "vat");
ALTER TABLE "invoices" DROP CONSTRAINT IF EXISTS "invoices_retained_chk";
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_retained_chk" CHECK ("retained" <= "amount" + "vat" - "paid");
ALTER TABLE "invoices" DROP CONSTRAINT IF EXISTS "invoices_unissued_chk";
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_unissued_chk" CHECK ("status" = 'Đã xuất' OR ("paid" = 0 AND "retained" = 0));

-- gates → stage_gates
ALTER TABLE "stage_gates" DROP CONSTRAINT IF EXISTS "stage_gates_status_list_chk";
ALTER TABLE "stage_gates" ADD CONSTRAINT "stage_gates_status_list_chk" CHECK ("status" IN ('Chưa đạt', 'Đạt', 'Không áp dụng'));
ALTER TABLE "stage_gates" DROP CONSTRAINT IF EXISTS "stage_gates_link_url_chk";
ALTER TABLE "stage_gates" ADD CONSTRAINT "stage_gates_link_url_chk" CHECK ("link" ~* '^https?://');
ALTER TABLE "stage_gates" DROP CONSTRAINT IF EXISTS "stage_gates_na_reason_chk";
ALTER TABLE "stage_gates" ADD CONSTRAINT "stage_gates_na_reason_chk" CHECK ("status" <> 'Không áp dụng' OR "notes" IS NOT NULL);
ALTER TABLE "stage_gates" DROP CONSTRAINT IF EXISTS "stage_gates_stage_range_chk";
ALTER TABLE "stage_gates" ADD CONSTRAINT "stage_gates_stage_range_chk" CHECK ("stage" BETWEEN 0 AND 5);

-- partners → project_parties
ALTER TABLE "project_parties" DROP CONSTRAINT IF EXISTS "project_parties_kind_list_chk";
ALTER TABLE "project_parties" ADD CONSTRAINT "project_parties_kind_list_chk" CHECK ("kind" IN ('Chủ đầu tư', 'Nhà thầu thi công hạ tầng viễn thông', 'Tư vấn thiết kế', 'Tư vấn giám sát', 'PMU / Nhà thầu chính', 'Cơ quan quản lý', 'Nhà cung cấp', 'Nhà thầu phụ', 'Khác'));

-- departments → project_departments
ALTER TABLE "project_departments" DROP CONSTRAINT IF EXISTS "project_departments_kind_list_chk";
ALTER TABLE "project_departments" ADD CONSTRAINT "project_departments_kind_list_chk" CHECK ("kind" IN ('Ban Giám đốc', 'Ban Điều hành Dự án', 'Bộ phận', 'Tổ / Đội'));

-- people → project_people
ALTER TABLE "project_people" DROP CONSTRAINT IF EXISTS "project_people_kind_list_chk";
ALTER TABLE "project_people" ADD CONSTRAINT "project_people_kind_list_chk" CHECK ("kind" IN ('Chỉ huy trưởng / QLDA', 'Phụ trách đảm bảo', 'Điều hành thi công', 'Đội trưởng thi công', 'Giám sát thi công', 'Phụ trách ATLĐ–VSMT–PCCN', 'Phụ trách hoàn công quyết toán', 'Vị trí khác'));
ALTER TABLE "project_people" DROP CONSTRAINT IF EXISTS "project_people_status_list_chk";
ALTER TABLE "project_people" ADD CONSTRAINT "project_people_status_list_chk" CHECK ("status" IN ('Nhu cầu', 'Đã phân công'));
ALTER TABLE "project_people" DROP CONSTRAINT IF EXISTS "project_people_assigned_name_chk";
ALTER TABLE "project_people" ADD CONSTRAINT "project_people_assigned_name_chk" CHECK ("status" <> 'Đã phân công' OR "full_name" IS NOT NULL);

-- resourceLog → resource_commitments
ALTER TABLE "resource_commitments" DROP CONSTRAINT IF EXISTS "resource_commitments_kind_list_chk";
ALTER TABLE "resource_commitments" ADD CONSTRAINT "resource_commitments_kind_list_chk" CHECK ("kind" IN ('Dự kiến', 'Đã đảm bảo'));
ALTER TABLE "resource_commitments" DROP CONSTRAINT IF EXISTS "resource_commitments_quantity_range_chk";
ALTER TABLE "resource_commitments" ADD CONSTRAINT "resource_commitments_quantity_range_chk" CHECK ("quantity" > 0 AND "quantity" <= 1000000000000000);

-- norms → productivity_norms
ALTER TABLE "productivity_norms" DROP CONSTRAINT IF EXISTS "productivity_norms_kind_list_chk";
ALTER TABLE "productivity_norms" ADD CONSTRAINT "productivity_norms_kind_list_chk" CHECK ("kind" IN ('Bình thường', 'Khó khăn', 'Đặc biệt'));
ALTER TABLE "productivity_norms" DROP CONSTRAINT IF EXISTS "productivity_norms_shift_list_chk";
ALTER TABLE "productivity_norms" ADD CONSTRAINT "productivity_norms_shift_list_chk" CHECK ("shift" IN ('Ban ngày', 'Ban đêm'));
ALTER TABLE "productivity_norms" DROP CONSTRAINT IF EXISTS "productivity_norms_productivity_range_chk";
ALTER TABLE "productivity_norms" ADD CONSTRAINT "productivity_norms_productivity_range_chk" CHECK ("productivity" > 0 AND "productivity" <= 1000000000000000);

-- conditions → site_conditions
ALTER TABLE "site_conditions" DROP CONSTRAINT IF EXISTS "site_conditions_status_list_chk";
ALTER TABLE "site_conditions" ADD CONSTRAINT "site_conditions_status_list_chk" CHECK ("status" IN ('Đảm bảo hoàn toàn', 'Đảm bảo một phần', 'Chưa đảm bảo'));

-- phases → task_phases
ALTER TABLE "task_phases" DROP CONSTRAINT IF EXISTS "task_phases_quantity_range_chk";
ALTER TABLE "task_phases" ADD CONSTRAINT "task_phases_quantity_range_chk" CHECK ("quantity" > 0 AND "quantity" <= 1000000000000000);
ALTER TABLE "task_phases" DROP CONSTRAINT IF EXISTS "task_phases_status_list_chk";
ALTER TABLE "task_phases" ADD CONSTRAINT "task_phases_status_list_chk" CHECK ("status" IN ('Chưa bắt đầu', 'Đang thi công', 'Tạm dừng', 'Hoàn thành'));
ALTER TABLE "task_phases" DROP CONSTRAINT IF EXISTS "task_phases_done_status_chk";
ALTER TABLE "task_phases" ADD CONSTRAINT "task_phases_done_status_chk" CHECK (("status" = 'Hoàn thành') = ("done" IS NOT NULL));
ALTER TABLE "task_phases" DROP CONSTRAINT IF EXISTS "task_phases_start_due_chk";
ALTER TABLE "task_phases" ADD CONSTRAINT "task_phases_start_due_chk" CHECK ("start" <= "due");
ALTER TABLE "task_phases" DROP CONSTRAINT IF EXISTS "task_phases_done_start_chk";
ALTER TABLE "task_phases" ADD CONSTRAINT "task_phases_done_start_chk" CHECK ("done" IS NULL OR "done" >= "start");
ALTER TABLE "task_phases" DROP CONSTRAINT IF EXISTS "task_phases_number_format_chk";
ALTER TABLE "task_phases" ADD CONSTRAINT "task_phases_number_format_chk" CHECK ("number" ~ '^[1-9][0-9]{0,3}$');

-- reports → daily_reports
ALTER TABLE "daily_reports" DROP CONSTRAINT IF EXISTS "daily_reports_quantity_range_chk";
ALTER TABLE "daily_reports" ADD CONSTRAINT "daily_reports_quantity_range_chk" CHECK ("quantity" >= 0 AND "quantity" <= 1000000000000000);

-- materials → materials
ALTER TABLE "materials" DROP CONSTRAINT IF EXISTS "materials_provider_list_chk";
ALTER TABLE "materials" ADD CONSTRAINT "materials_provider_list_chk" CHECK ("provider" IN ('CĐT', 'ACT'));
ALTER TABLE "materials" DROP CONSTRAINT IF EXISTS "materials_kind_list_chk";
ALTER TABLE "materials" ADD CONSTRAINT "materials_kind_list_chk" CHECK ("kind" IN ('Vật tư chính', 'Vật tư phụ'));
ALTER TABLE "materials" DROP CONSTRAINT IF EXISTS "materials_link_url_chk";
ALTER TABLE "materials" ADD CONSTRAINT "materials_link_url_chk" CHECK ("link" ~* '^https?://');

-- equipment → equipment
ALTER TABLE "equipment" DROP CONSTRAINT IF EXISTS "equipment_kind_list_chk";
ALTER TABLE "equipment" ADD CONSTRAINT "equipment_kind_list_chk" CHECK ("kind" IN ('Phương tiện', 'Thiết bị thi công'));
ALTER TABLE "equipment" DROP CONSTRAINT IF EXISTS "equipment_link_url_chk";
ALTER TABLE "equipment" ADD CONSTRAINT "equipment_link_url_chk" CHECK ("link" ~* '^https?://');

-- protective → protective_gear
ALTER TABLE "protective_gear" DROP CONSTRAINT IF EXISTS "protective_gear_link_url_chk";
ALTER TABLE "protective_gear" ADD CONSTRAINT "protective_gear_link_url_chk" CHECK ("link" ~* '^https?://');

-- vendors → vendors
ALTER TABLE "vendors" DROP CONSTRAINT IF EXISTS "vendors_kind_list_chk";
ALTER TABLE "vendors" ADD CONSTRAINT "vendors_kind_list_chk" CHECK ("kind" IN ('Nhà thầu phụ', 'Nhà cung cấp', 'Cả hai'));

-- workitems → work_items
ALTER TABLE "work_items" DROP CONSTRAINT IF EXISTS "work_items_quantity_range_chk";
ALTER TABLE "work_items" ADD CONSTRAINT "work_items_quantity_range_chk" CHECK ("quantity" >= 0 AND "quantity" <= 1000000000000000);

-- terms → contract_terms
ALTER TABLE "contract_terms" DROP CONSTRAINT IF EXISTS "contract_terms_kind_list_chk";
ALTER TABLE "contract_terms" ADD CONSTRAINT "contract_terms_kind_list_chk" CHECK ("kind" IN ('Tạm ứng và thanh quyết toán', 'Bảo lãnh và bảo hành', 'Thời gian thực hiện', 'Hiệu lực, chấm dứt và thanh lý trước hạn', 'KPI & SLA', 'Khác'));
ALTER TABLE "contract_terms" DROP CONSTRAINT IF EXISTS "contract_terms_milestone_list_chk";
ALTER TABLE "contract_terms" ADD CONSTRAINT "contract_terms_milestone_list_chk" CHECK ("milestone" IN ('Đảm bảo vật tư', 'Đảm bảo mặt bằng', 'Bắt đầu thi công', 'Hoàn thành', 'Nghiệm thu sơ bộ', 'Nghiệm thu chính thức', 'Bàn giao tài sản', 'Hoàn công quyết toán'));
ALTER TABLE "contract_terms" DROP CONSTRAINT IF EXISTS "contract_terms_link_url_chk";
ALTER TABLE "contract_terms" ADD CONSTRAINT "contract_terms_link_url_chk" CHECK ("link" ~* '^https?://');

-- raci → raci_tasks
ALTER TABLE "raci_tasks" DROP CONSTRAINT IF EXISTS "raci_tasks_kind_list_chk";
ALTER TABLE "raci_tasks" ADD CONSTRAINT "raci_tasks_kind_list_chk" CHECK ("kind" IN ('Xúc tiến & phát triển khách hàng', 'Dự thầu & tư cách pháp lý', 'Hợp đồng với CĐT & phân giao nội bộ', 'Thiết kế & giải pháp kỹ thuật', 'Kế hoạch, ngân sách & nguồn vốn', 'Mua sắm, vật tư & nhà thầu phụ', 'Nhân lực & tổ chức thi công', 'Chất lượng, an toàn & nghiệm thu', 'Hoàn công, bàn giao & bảo hành', 'Hóa đơn, thanh toán & công nợ', 'Doanh thu, chi phí & đối soát nội bộ', 'Báo cáo kết quả & phân bổ chỉ tiêu'));
ALTER TABLE "raci_tasks" DROP CONSTRAINT IF EXISTS "raci_tasks_link_url_chk";
ALTER TABLE "raci_tasks" ADD CONSTRAINT "raci_tasks_link_url_chk" CHECK ("link" ~* '^https?://');
ALTER TABLE "raci_tasks" DROP CONSTRAINT IF EXISTS "raci_tasks_status_list_chk";
ALTER TABLE "raci_tasks" ADD CONSTRAINT "raci_tasks_status_list_chk" CHECK ("status" IN ('Dự thảo', 'Chờ xác nhận', 'Đã xác nhận'));

-- raciFlow → raci_flows
ALTER TABLE "raci_flows" DROP CONSTRAINT IF EXISTS "raci_flows_kind_list_chk";
ALTER TABLE "raci_flows" ADD CONSTRAINT "raci_flows_kind_list_chk" CHECK ("kind" IN ('Hồ sơ thầu', 'Hợp đồng CĐT', 'Thỏa thuận / Hợp đồng nội bộ', 'Mua sắm / Chi phí', 'Nghiệm thu / Bàn giao', 'Hóa đơn / Thanh toán', 'Đối soát / Ghi nhận kết quả', 'Khác'));
ALTER TABLE "raci_flows" DROP CONSTRAINT IF EXISTS "raci_flows_link_url_chk";
ALTER TABLE "raci_flows" ADD CONSTRAINT "raci_flows_link_url_chk" CHECK ("link" ~* '^https?://');
ALTER TABLE "raci_flows" DROP CONSTRAINT IF EXISTS "raci_flows_status_list_chk";
ALTER TABLE "raci_flows" ADD CONSTRAINT "raci_flows_status_list_chk" CHECK ("status" IN ('Dự thảo', 'Chờ xác nhận', 'Đã xác nhận'));

-- raciResult → raci_results
ALTER TABLE "raci_results" DROP CONSTRAINT IF EXISTS "raci_results_legal_role_list_chk";
ALTER TABLE "raci_results" ADD CONSTRAINT "raci_results_legal_role_list_chk" CHECK ("legal_role" IN ('Nhà thầu ký với CĐT', 'Thành viên liên danh', 'Nhà thầu phụ', 'Đơn vị cung cấp nội bộ', 'Đơn vị điều phối / hỗ trợ', 'Chưa xác minh'));
ALTER TABLE "raci_results" DROP CONSTRAINT IF EXISTS "raci_results_share_range_chk";
ALTER TABLE "raci_results" ADD CONSTRAINT "raci_results_share_range_chk" CHECK ("share" >= 0 AND "share" <= 1000000000000000);
ALTER TABLE "raci_results" DROP CONSTRAINT IF EXISTS "raci_results_share_domain_chk";
ALTER TABLE "raci_results" ADD CONSTRAINT "raci_results_share_domain_chk" CHECK ("share" >= 0 AND "share" <= 100);
ALTER TABLE "raci_results" DROP CONSTRAINT IF EXISTS "raci_results_link_url_chk";
ALTER TABLE "raci_results" ADD CONSTRAINT "raci_results_link_url_chk" CHECK ("link" ~* '^https?://');
ALTER TABLE "raci_results" DROP CONSTRAINT IF EXISTS "raci_results_status_list_chk";
ALTER TABLE "raci_results" ADD CONSTRAINT "raci_results_status_list_chk" CHECK ("status" IN ('Dự thảo', 'Chờ xác nhận', 'Đã xác nhận'));
ALTER TABLE "raci_results" DROP CONSTRAINT IF EXISTS "raci_results_share_pool_chk";
ALTER TABLE "raci_results" ADD CONSTRAINT "raci_results_share_pool_chk" CHECK ("share" IS NULL OR ("pool" IS NOT NULL AND "period" IS NOT NULL AND "metric" IS NOT NULL));

-- diagramNode → diagram_nodes
ALTER TABLE "diagram_nodes" DROP CONSTRAINT IF EXISTS "diagram_nodes_diagram_list_chk";
ALTER TABLE "diagram_nodes" ADD CONSTRAINT "diagram_nodes_diagram_list_chk" CHECK ("diagram" IN ('Mối quan hệ', 'Tổ chức quản lý'));
ALTER TABLE "diagram_nodes" DROP CONSTRAINT IF EXISTS "diagram_nodes_kind_list_chk";
ALTER TABLE "diagram_nodes" ADD CONSTRAINT "diagram_nodes_kind_list_chk" CHECK ("kind" IN ('Đơn vị / Bộ phận', 'Phân khu'));
ALTER TABLE "diagram_nodes" DROP CONSTRAINT IF EXISTS "diagram_nodes_color_list_chk";
ALTER TABLE "diagram_nodes" ADD CONSTRAINT "diagram_nodes_color_list_chk" CHECK ("color" IN ('Xanh', 'Cam', 'Lục', 'Vàng', 'Đỏ', 'Xám'));
ALTER TABLE "diagram_nodes" DROP CONSTRAINT IF EXISTS "diagram_nodes_use_source_list_chk";
ALTER TABLE "diagram_nodes" ADD CONSTRAINT "diagram_nodes_use_source_list_chk" CHECK ("use_source" IN ('Tên khối đã nhập', 'Tên từ dữ liệu liên kết'));
ALTER TABLE "diagram_nodes" DROP CONSTRAINT IF EXISTS "diagram_nodes_x_range_chk";
ALTER TABLE "diagram_nodes" ADD CONSTRAINT "diagram_nodes_x_range_chk" CHECK ("x" >= 0 AND "x" <= 2400);
ALTER TABLE "diagram_nodes" DROP CONSTRAINT IF EXISTS "diagram_nodes_y_range_chk";
ALTER TABLE "diagram_nodes" ADD CONSTRAINT "diagram_nodes_y_range_chk" CHECK ("y" >= 0 AND "y" <= 2400);
ALTER TABLE "diagram_nodes" DROP CONSTRAINT IF EXISTS "diagram_nodes_width_range_chk";
ALTER TABLE "diagram_nodes" ADD CONSTRAINT "diagram_nodes_width_range_chk" CHECK ("width" >= 180 AND "width" <= 1500);
ALTER TABLE "diagram_nodes" DROP CONSTRAINT IF EXISTS "diagram_nodes_height_range_chk";
ALTER TABLE "diagram_nodes" ADD CONSTRAINT "diagram_nodes_height_range_chk" CHECK ("height" >= 80 AND "height" <= 1800);
ALTER TABLE "diagram_nodes" DROP CONSTRAINT IF EXISTS "diagram_nodes_one_source_chk";
ALTER TABLE "diagram_nodes" ADD CONSTRAINT "diagram_nodes_one_source_chk" CHECK (num_nonnulls("partner_id", "department_id", "person_id") <= 1);

-- diagramEdge → diagram_edges
ALTER TABLE "diagram_edges" DROP CONSTRAINT IF EXISTS "diagram_edges_diagram_list_chk";
ALTER TABLE "diagram_edges" ADD CONSTRAINT "diagram_edges_diagram_list_chk" CHECK ("diagram" IN ('Mối quan hệ', 'Tổ chức quản lý'));
ALTER TABLE "diagram_edges" DROP CONSTRAINT IF EXISTS "diagram_edges_relation_list_chk";
ALTER TABLE "diagram_edges" ADD CONSTRAINT "diagram_edges_relation_list_chk" CHECK ("relation" IN ('Chỉ đạo / Báo cáo', 'Hợp đồng', 'Phối hợp', 'Hỗ trợ / Giám sát', 'Khác'));
ALTER TABLE "diagram_edges" DROP CONSTRAINT IF EXISTS "diagram_edges_line_style_list_chk";
ALTER TABLE "diagram_edges" ADD CONSTRAINT "diagram_edges_line_style_list_chk" CHECK ("line_style" IN ('Liền', 'Đứt'));
ALTER TABLE "diagram_edges" DROP CONSTRAINT IF EXISTS "diagram_edges_direction_list_chk";
ALTER TABLE "diagram_edges" ADD CONSTRAINT "diagram_edges_direction_list_chk" CHECK ("direction" IN ('Một chiều', 'Hai chiều', 'Không mũi tên'));
ALTER TABLE "diagram_edges" DROP CONSTRAINT IF EXISTS "diagram_edges_route_list_chk";
ALTER TABLE "diagram_edges" ADD CONSTRAINT "diagram_edges_route_list_chk" CHECK ("route" IN ('Thẳng', 'Gấp khúc'));
ALTER TABLE "diagram_edges" DROP CONSTRAINT IF EXISTS "diagram_edges_from_port_list_chk";
ALTER TABLE "diagram_edges" ADD CONSTRAINT "diagram_edges_from_port_list_chk" CHECK ("from_port" IN ('Trên', 'Dưới', 'Trái', 'Phải'));
ALTER TABLE "diagram_edges" DROP CONSTRAINT IF EXISTS "diagram_edges_to_port_list_chk";
ALTER TABLE "diagram_edges" ADD CONSTRAINT "diagram_edges_to_port_list_chk" CHECK ("to_port" IN ('Trên', 'Dưới', 'Trái', 'Phải'));
ALTER TABLE "diagram_edges" DROP CONSTRAINT IF EXISTS "diagram_edges_label_dx_range_chk";
ALTER TABLE "diagram_edges" ADD CONSTRAINT "diagram_edges_label_dx_range_chk" CHECK ("label_dx" >= -1000000000000000 AND "label_dx" <= 1000000000000000);
ALTER TABLE "diagram_edges" DROP CONSTRAINT IF EXISTS "diagram_edges_label_dy_range_chk";
ALTER TABLE "diagram_edges" ADD CONSTRAINT "diagram_edges_label_dy_range_chk" CHECK ("label_dy" >= -1000000000000000 AND "label_dy" <= 1000000000000000);
ALTER TABLE "diagram_edges" DROP CONSTRAINT IF EXISTS "diagram_edges_distinct_nodes_chk";
ALTER TABLE "diagram_edges" ADD CONSTRAINT "diagram_edges_distinct_nodes_chk" CHECK ("from_node_id" <> "to_node_id");

-- Chỉ mục duy nhất: mã gói (bỏ dấu, bỏ qua gói đã xóa mềm) — PLAN §5.4d
DROP INDEX IF EXISTS "bid_packages_code_norm_active_key";
CREATE UNIQUE INDEX "bid_packages_code_norm_active_key" ON "bid_packages" ("code_norm") WHERE "code_norm" IS NOT NULL AND "deleted_at" IS NULL;
-- phases.parent_number: khai báo bằng @@unique trong schema.prisma
-- reports.parent_date: khai báo bằng @@unique trong schema.prisma

-- SINH TỰ ĐỘNG bởi tools/codegen từ registry. KHÔNG sửa tay — chạy `pnpm codegen`.

-- Trigger "tham chiếu cùng gói" (PLAN §5.4f). Prisma không quản lý trigger nên không bị đề xuất xóa ở migration sau.
CREATE OR REPLACE FUNCTION goithau_assert_same_project(target_table text, target_id uuid, owner_project uuid) RETURNS void AS $$
DECLARE pid uuid;
BEGIN
  IF target_id IS NULL THEN RETURN; END IF;
  EXECUTE format('SELECT project_id FROM %I WHERE id = $1', target_table) INTO pid USING target_id;
  IF pid IS DISTINCT FROM owner_project THEN
    RAISE EXCEPTION 'Tham chiếu % không thuộc cùng gói thầu', target_table USING ERRCODE = '23514';
  END IF;
END $$ LANGUAGE plpgsql;

-- docs
CREATE OR REPLACE FUNCTION goithau_refs_legal_documents() RETURNS trigger AS $$
BEGIN
  PERFORM goithau_assert_same_project('project_people', NEW."owner_id", NEW."project_id");
  RETURN NEW;
END $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_legal_documents_refs ON "legal_documents";
CREATE TRIGGER trg_legal_documents_refs BEFORE INSERT OR UPDATE ON "legal_documents" FOR EACH ROW EXECUTE FUNCTION goithau_refs_legal_documents();

-- resources
CREATE OR REPLACE FUNCTION goithau_refs_resources() RETURNS trigger AS $$
BEGIN
  PERFORM goithau_assert_same_project('work_items', NEW."work_id", NEW."project_id");
  PERFORM goithau_assert_same_project('project_people', NEW."owner_id", NEW."project_id");
  RETURN NEW;
END $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_resources_refs ON "resources";
CREATE TRIGGER trg_resources_refs BEFORE INSERT OR UPDATE ON "resources" FOR EACH ROW EXECUTE FUNCTION goithau_refs_resources();

-- tasks
CREATE OR REPLACE FUNCTION goithau_refs_construction_tasks() RETURNS trigger AS $$
BEGIN
  PERFORM goithau_assert_same_project('work_items', NEW."work_id", NEW."project_id");
  PERFORM goithau_assert_same_project('project_people', NEW."team_id", NEW."project_id");
  PERFORM goithau_assert_same_project('project_people', NEW."supervisor_id", NEW."project_id");
  RETURN NEW;
END $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_construction_tasks_refs ON "construction_tasks";
CREATE TRIGGER trg_construction_tasks_refs BEFORE INSERT OR UPDATE ON "construction_tasks" FOR EACH ROW EXECUTE FUNCTION goithau_refs_construction_tasks();

-- partners
CREATE OR REPLACE FUNCTION goithau_refs_project_parties() RETURNS trigger AS $$
BEGIN
  PERFORM goithau_assert_same_project('project_parties', NEW."parent_id", NEW."project_id");
  RETURN NEW;
END $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_project_parties_refs ON "project_parties";
CREATE TRIGGER trg_project_parties_refs BEFORE INSERT OR UPDATE ON "project_parties" FOR EACH ROW EXECUTE FUNCTION goithau_refs_project_parties();

-- departments
CREATE OR REPLACE FUNCTION goithau_refs_project_departments() RETURNS trigger AS $$
BEGIN
  PERFORM goithau_assert_same_project('project_departments', NEW."parent_id", NEW."project_id");
  RETURN NEW;
END $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_project_departments_refs ON "project_departments";
CREATE TRIGGER trg_project_departments_refs BEFORE INSERT OR UPDATE ON "project_departments" FOR EACH ROW EXECUTE FUNCTION goithau_refs_project_departments();

-- people
CREATE OR REPLACE FUNCTION goithau_refs_project_people() RETURNS trigger AS $$
BEGIN
  PERFORM goithau_assert_same_project('project_departments', NEW."parent_id", NEW."project_id");
  RETURN NEW;
END $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_project_people_refs ON "project_people";
CREATE TRIGGER trg_project_people_refs BEFORE INSERT OR UPDATE ON "project_people" FOR EACH ROW EXECUTE FUNCTION goithau_refs_project_people();

-- resourceLog
CREATE OR REPLACE FUNCTION goithau_refs_resource_commitments() RETURNS trigger AS $$
BEGIN
  PERFORM goithau_assert_same_project('resources', NEW."parent_id", NEW."project_id");
  RETURN NEW;
END $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_resource_commitments_refs ON "resource_commitments";
CREATE TRIGGER trg_resource_commitments_refs BEFORE INSERT OR UPDATE ON "resource_commitments" FOR EACH ROW EXECUTE FUNCTION goithau_refs_resource_commitments();

-- norms
CREATE OR REPLACE FUNCTION goithau_refs_productivity_norms() RETURNS trigger AS $$
BEGIN
  PERFORM goithau_assert_same_project('work_items', NEW."work_id", NEW."project_id");
  RETURN NEW;
END $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_productivity_norms_refs ON "productivity_norms";
CREATE TRIGGER trg_productivity_norms_refs BEFORE INSERT OR UPDATE ON "productivity_norms" FOR EACH ROW EXECUTE FUNCTION goithau_refs_productivity_norms();

-- conditions
CREATE OR REPLACE FUNCTION goithau_refs_site_conditions() RETURNS trigger AS $$
BEGIN
  PERFORM goithau_assert_same_project('work_items', NEW."work_id", NEW."project_id");
  RETURN NEW;
END $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_site_conditions_refs ON "site_conditions";
CREATE TRIGGER trg_site_conditions_refs BEFORE INSERT OR UPDATE ON "site_conditions" FOR EACH ROW EXECUTE FUNCTION goithau_refs_site_conditions();

-- phases
CREATE OR REPLACE FUNCTION goithau_refs_task_phases() RETURNS trigger AS $$
BEGIN
  PERFORM goithau_assert_same_project('construction_tasks', NEW."parent_id", NEW."project_id");
  RETURN NEW;
END $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_task_phases_refs ON "task_phases";
CREATE TRIGGER trg_task_phases_refs BEFORE INSERT OR UPDATE ON "task_phases" FOR EACH ROW EXECUTE FUNCTION goithau_refs_task_phases();

-- reports
CREATE OR REPLACE FUNCTION goithau_refs_daily_reports() RETURNS trigger AS $$
BEGIN
  PERFORM goithau_assert_same_project('task_phases', NEW."parent_id", NEW."project_id");
  RETURN NEW;
END $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_daily_reports_refs ON "daily_reports";
CREATE TRIGGER trg_daily_reports_refs BEFORE INSERT OR UPDATE ON "daily_reports" FOR EACH ROW EXECUTE FUNCTION goithau_refs_daily_reports();

-- workitems
CREATE OR REPLACE FUNCTION goithau_refs_work_items() RETURNS trigger AS $$
BEGIN
  PERFORM goithau_assert_same_project('work_items', NEW."parent_id", NEW."project_id");
  RETURN NEW;
END $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_work_items_refs ON "work_items";
CREATE TRIGGER trg_work_items_refs BEFORE INSERT OR UPDATE ON "work_items" FOR EACH ROW EXECUTE FUNCTION goithau_refs_work_items();

-- raci
CREATE OR REPLACE FUNCTION goithau_refs_raci_tasks() RETURNS trigger AS $$
BEGIN
  PERFORM goithau_assert_same_project('project_parties', NEW."r_unit_id", NEW."project_id");
  PERFORM goithau_assert_same_project('project_parties', NEW."a_unit_id", NEW."project_id");
  PERFORM goithau_assert_same_project('project_people', NEW."owner_id", NEW."project_id");
  PERFORM goithau_assert_same_project('legal_documents', NEW."doc_id", NEW."project_id");
  RETURN NEW;
END $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_raci_tasks_refs ON "raci_tasks";
CREATE TRIGGER trg_raci_tasks_refs BEFORE INSERT OR UPDATE ON "raci_tasks" FOR EACH ROW EXECUTE FUNCTION goithau_refs_raci_tasks();

-- raciFlow
CREATE OR REPLACE FUNCTION goithau_refs_raci_flows() RETURNS trigger AS $$
BEGIN
  PERFORM goithau_assert_same_project('raci_tasks', NEW."raci_id", NEW."project_id");
  PERFORM goithau_assert_same_project('project_parties', NEW."from_unit_id", NEW."project_id");
  PERFORM goithau_assert_same_project('project_parties', NEW."check_unit_id", NEW."project_id");
  PERFORM goithau_assert_same_project('project_parties', NEW."sign_unit_id", NEW."project_id");
  PERFORM goithau_assert_same_project('project_parties', NEW."to_unit_id", NEW."project_id");
  PERFORM goithau_assert_same_project('legal_documents', NEW."doc_id", NEW."project_id");
  RETURN NEW;
END $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_raci_flows_refs ON "raci_flows";
CREATE TRIGGER trg_raci_flows_refs BEFORE INSERT OR UPDATE ON "raci_flows" FOR EACH ROW EXECUTE FUNCTION goithau_refs_raci_flows();

-- raciResult
CREATE OR REPLACE FUNCTION goithau_refs_raci_results() RETURNS trigger AS $$
BEGIN
  PERFORM goithau_assert_same_project('project_parties', NEW."unit_id", NEW."project_id");
  PERFORM goithau_assert_same_project('raci_tasks', NEW."raci_id", NEW."project_id");
  PERFORM goithau_assert_same_project('project_parties', NEW."contract_unit_id", NEW."project_id");
  PERFORM goithau_assert_same_project('project_parties', NEW."invoice_unit_id", NEW."project_id");
  PERFORM goithau_assert_same_project('project_parties', NEW."revenue_unit_id", NEW."project_id");
  PERFORM goithau_assert_same_project('project_parties', NEW."cost_unit_id", NEW."project_id");
  PERFORM goithau_assert_same_project('legal_documents', NEW."doc_id", NEW."project_id");
  RETURN NEW;
END $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_raci_results_refs ON "raci_results";
CREATE TRIGGER trg_raci_results_refs BEFORE INSERT OR UPDATE ON "raci_results" FOR EACH ROW EXECUTE FUNCTION goithau_refs_raci_results();

-- diagramNode
CREATE OR REPLACE FUNCTION goithau_refs_diagram_nodes() RETURNS trigger AS $$
BEGIN
  PERFORM goithau_assert_same_project('project_parties', NEW."partner_id", NEW."project_id");
  PERFORM goithau_assert_same_project('project_departments', NEW."department_id", NEW."project_id");
  PERFORM goithau_assert_same_project('project_people', NEW."person_id", NEW."project_id");
  RETURN NEW;
END $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_diagram_nodes_refs ON "diagram_nodes";
CREATE TRIGGER trg_diagram_nodes_refs BEFORE INSERT OR UPDATE ON "diagram_nodes" FOR EACH ROW EXECUTE FUNCTION goithau_refs_diagram_nodes();

-- diagramEdge
CREATE OR REPLACE FUNCTION goithau_refs_diagram_edges() RETURNS trigger AS $$
BEGIN
  PERFORM goithau_assert_same_project('diagram_nodes', NEW."from_node_id", NEW."project_id");
  PERFORM goithau_assert_same_project('diagram_nodes', NEW."to_node_id", NEW."project_id");
  RETURN NEW;
END $$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_diagram_edges_refs ON "diagram_edges";
CREATE TRIGGER trg_diagram_edges_refs BEFORE INSERT OR UPDATE ON "diagram_edges" FOR EACH ROW EXECUTE FUNCTION goithau_refs_diagram_edges();
