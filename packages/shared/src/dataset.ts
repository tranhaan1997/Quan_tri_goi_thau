import type { Row } from './registry';

/**
 * Thay các hàm toàn cục của v8 (`activeItems`, `lookup`, `projectRows`, `projects`, `today`) bằng một đối tượng
 * truyền vào hàm thuần. Thứ tự bản ghi = thứ tự mảng (như `db.items` của v8).
 */
export class Dataset {
  private byId = new Map<string, Row>();
  private byProject = new Map<string, Row[]>();
  constructor(
    public readonly items: Row[],
    public readonly today: string,
  ) {
    for (const row of items) {
      if (!this.byId.has(row.id)) this.byId.set(row.id, row);
      if (row.project !== undefined) {
        const list = this.byProject.get(row.project);
        if (list) list.push(row);
        else this.byProject.set(row.project, [row]);
      }
    }
  }
  lookup(id: unknown): Row | undefined {
    return typeof id === 'string' ? this.byId.get(id) : undefined;
  }
  projectRows(project: string | undefined, type?: string): Row[] {
    const list = (project !== undefined && this.byProject.get(project)) || [];
    return type ? list.filter((r) => r.type === type) : [...list];
  }
  projects(): Row[] {
    return this.items.filter((r) => r.type === 'project');
  }
  /** Tập mới (sau khi ghi) cùng ngày. */
  with(items: Row[]) {
    return new Dataset(items, this.today);
  }
}
