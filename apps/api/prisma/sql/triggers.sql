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
