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
