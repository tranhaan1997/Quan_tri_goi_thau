/** Chặn công thức khi xuất Excel (PLAN §7.10): chuỗi bắt đầu bằng = + - @ (hoặc tab/CR) thêm dấu nháy đơn. */
export const safeCell = (v: string) => (/^[=+\-@\t\r]/.test(v) ? "'" + v : v);
