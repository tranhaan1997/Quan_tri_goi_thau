import { testDbProblem } from './db-guard';

/** Chạy một lần trước mọi test của apps/api: từ chối CSDL không phải máy cục bộ / không phải CSDL test. */
export default function setup() {
  const problem = testDbProblem(process.env.DATABASE_URL);
  if (problem) throw new Error(problem);
}
