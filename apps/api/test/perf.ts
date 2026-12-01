/**
 * Đo hiệu năng (PLAN §10.1): 100 gói, tổng 30.000 báo cáo ngày → bootstrap < 1,5 s, bundle một gói < 1 s,
 * ghi p95 < 300 ms, versions < 100 ms. Chạy (CSDL test RIÊNG, bị xóa sạch):
 *   DATABASE_URL=postgresql://…/goithau_perf_test tsx test/perf.ts
 */
import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { testDbProblem } from './db-guard';
import { agent, closeApp, getApp, prisma, resetDb, userAgent } from './helpers';
import { shiftDay } from '@goithau/shared';

const PROJECTS = Number(process.env.PERF_PROJECTS ?? 100);
const REPORTS_PER_PHASE = 30;
const PHASES = 10; // 10 đợt × 30 báo cáo = 300 báo cáo/gói → 30.000
const TODAY = '2026-12-01';

async function seedVolume(adminId: string) {
  const day = (n: number) => new Date(shiftDay(TODAY, n) + 'T00:00:00Z');
  for (let i = 0; i < PROJECTS; i++) {
    const pid = randomUUID();
    await prisma.bidPackage.create({
      data: {
        id: pid, title: `Gói hiệu năng ${i + 1}`, code: `PERF-${i + 1}`, codeNorm: `perf-${i + 1}`, client: 'CĐT', mainWork: 'x', leadUnit: 'ACT Telecom', province: 'Hà Nội',
        estimateStatus: 'Chưa có thông tin', bidStatus: 'Chưa có thông tin', contractStatus: 'Chưa có thông tin', startStatus: 'Chưa có thông tin', dueStatus: 'Chưa có thông tin',
        stage: 2, dataVersion: 1, createdBy: adminId, updatedBy: adminId,
      },
    });
    const work = randomUUID(), team = randomUUID(), sup = randomUUID(), task = randomUUID();
    await prisma.workItem.create({ data: { id: work, projectId: pid, code: 'HM-1', codeNorm: 'hm-1', title: 'Hạng mục', unit: 'm', quantity: '100000' } });
    await prisma.projectPerson.createMany({
      data: [
        { id: team, projectId: pid, title: 'Đội trưởng', fullName: 'A', kind: 'Đội trưởng thi công', status: 'Đã phân công' },
        { id: sup, projectId: pid, title: 'Giám sát', fullName: 'B', kind: 'Giám sát thi công', status: 'Đã phân công' },
      ],
    });
    await prisma.constructionTask.create({ data: { id: task, projectId: pid, title: 'Công việc', code: 'CV-1', codeNorm: 'cv-1', workId: work, teamId: team, supervisorId: sup, assigned: '100000', unit: 'm' } });
    for (let ph = 0; ph < PHASES; ph++) {
      const phase = randomUUID();
      await prisma.taskPhase.create({
        data: { id: phase, projectId: pid, parentId: task, number: String(ph + 1), materialDate: day(-60), quantity: '10000', start: day(-40), due: day(20), status: 'Đang thi công', title: `Đợt ${ph + 1} · CV-1 · Công việc` },
      });
      await prisma.dailyReport.createMany({
        data: Array.from({ length: REPORTS_PER_PHASE }, (_, r) => ({ id: randomUUID(), projectId: pid, parentId: phase, date: day(-35 + r), quantity: '10', title: 'báo cáo' })),
      });
    }
  }
}

const pct = (arr: number[], p: number) => [...arr].sort((a, b) => a - b)[Math.min(arr.length - 1, Math.floor((p / 100) * arr.length))]!;
async function time(fn: () => Promise<unknown>) {
  const t = performance.now();
  await fn();
  return performance.now() - t;
}

async function main() {
  const problem = testDbProblem(process.env.DATABASE_URL);
  if (problem) throw new Error(problem);
  process.env.APP_TODAY = TODAY;
  process.env.COOKIE_SECURE = 'false';
  await resetDb();
  const app = await getApp();
  const { ag, user } = await userAgent(app, { email: 'perf@test.local', admin: true, canCreate: true });
  console.log(`Sinh dữ liệu: ${PROJECTS} gói × ${PHASES * REPORTS_PER_PHASE} báo cáo…`);
  await seedVolume(user.id);
  console.log('Tổng báo cáo ngày:', await prisma.dailyReport.count());
  const cold = await time(() => ag.get('/api/bootstrap'));
  const warm: number[] = [];
  for (let i = 0; i < 5; i++) warm.push(await time(() => ag.get('/api/bootstrap')));
  const projects = (await ag.get('/api/bootstrap')).body.projects as { id: string }[];
  const bundles: number[] = [];
  for (let i = 0; i < 10; i++) bundles.push(await time(() => ag.get(`/api/projects/${projects[i]!.id}/bundle`)));
  const versions: number[] = [];
  for (let i = 0; i < 20; i++) versions.push(await time(() => ag.get('/api/versions')));
  const target = projects[0]!.id;
  const phases = (await ag.get(`/api/projects/${target}/bundle`)).body.rows.filter((r: { type: string }) => r.type === 'phases');
  const writes: number[] = [];
  for (let i = 0; i < 30; i++)
    writes.push(await time(() => ag.post(`/api/projects/${target}/records/coord`, { fields: { title: 'Phối hợp ' + i, kind: 'Mặt bằng', priority: 'Cao', status: 'Mở' }, requestId: randomUUID() })));
  for (let i = 0; i < 10; i++) writes.push(await time(() => ag.post(`/api/projects/${target}/records/reports`, { fields: { parentId: phases[i % phases.length].id, date: shiftDay(TODAY, -2 - Math.floor(i / phases.length)), quantity: 1 }, requestId: randomUUID() })));
  const result = {
    'bootstrap lần đầu (tính digest 100 gói)': Math.round(cold),
    'bootstrap (digest đã có) p50': Math.round(pct(warm, 50)),
    'bundle một gói p95': Math.round(pct(bundles, 95)),
    'ghi p95': Math.round(pct(writes, 95)),
    'versions p95': Math.round(pct(versions, 95)),
  };
  console.table(result);
  const ok = result['bootstrap (digest đã có) p50'] < 1500 && result['bundle một gói p95'] < 1000 && result['ghi p95'] < 300 && result['versions p95'] < 100;
  console.log(ok ? 'ĐẠT ngưỡng PLAN §10.1' : 'CHƯA ĐẠT ngưỡng PLAN §10.1');
  await closeApp();
  await prisma.$disconnect();
  void agent;
  process.exit(ok ? 0 : 1);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
