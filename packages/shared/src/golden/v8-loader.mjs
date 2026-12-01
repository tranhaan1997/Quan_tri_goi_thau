// Nạp mã gốc v8 (docs/ACT-Group-Quan-tri-goi-thau-v8/dist) vào MỘT context node:vm theo đúng thứ tự index.html
// (giống tests/raci.cjs của v8) để làm oracle cho golden test và để trích schema hiệu lực.
// PLAN §10.2: thiếu thư mục v8 thì THẤT BẠI (không bỏ qua).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { webcrypto } from 'node:crypto';

const here = path.dirname(fileURLToPath(import.meta.url));
export const V8_DIR = path.resolve(here, '../../../../docs/ACT-Group-Quan-tri-goi-thau-v8');
export const V8_FILES = ['data.js', 'bid-timeline.js', 'workflow-data.js', 'workflow.js', 'catalog-import.js', 'raci.js', 'diagrams.js', 'app.js'];

/** Mốc "bây giờ" cho ngày dạng YYYY-MM-DD: 12:00 giờ Việt Nam (05:00Z) để today() theo Asia/Ho_Chi_Minh trả đúng ngày đó. */
export const noonVn = (day) => Date.parse(day + 'T05:00:00Z');

/**
 * Tạo context v8. `today` = ngày cố định (YYYY-MM-DD). Trả về {ctx, run, get, setToday, resetIds}.
 * - run(code): chạy mã trong context (biến let/const cấp cao nhất của 8 tệp dùng chung giữa các script).
 * - get(name): đọc giá trị của một biến cấp cao nhất.
 */
export function loadV8({ today = '2026-12-01' } = {}) {
  if (!fs.existsSync(path.join(V8_DIR, 'dist', 'app.js'))) {
    throw new Error('Thiếu mã gốc v8 tại ' + V8_DIR + ' — golden test bắt buộc có oracle (PLAN §10.2).');
  }
  const RealDate = Date;
  const clock = { now: noonVn(today) };
  class FixedDate extends RealDate {
    constructor(...args) {
      if (args.length === 0) super(clock.now);
      else super(...args);
    }
    static now() {
      return clock.now;
    }
  }
  let serial = 0;
  const queue = [];
  const crypto = {
    getRandomValues: (a) => webcrypto.getRandomValues(a),
    randomUUID: () => {
      if (queue.length) return queue.shift();
      serial += 1;
      const hex = serial.toString(16).padStart(12, '0');
      return '00000000-0000-4000-8000-' + hex;
    },
  };
  const noop = () => {};
  const element = () => ({ addEventListener: noop, classList: { add: noop, remove: noop, toggle: noop }, querySelector: () => null, style: {} });
  const ctx = vm.createContext({
    TextDecoder,
    console,
    Intl,
    Date: FixedDate,
    URL,
    Set,
    Map,
    crypto,
    document: { addEventListener: noop, querySelector: () => element(), querySelectorAll: () => [] },
    window: { innerHeight: 844, scrollTo: noop },
    localStorage: { getItem: () => null, setItem: noop, removeItem: noop },
    setTimeout,
    clearTimeout,
  });
  for (const file of V8_FILES) {
    let source = fs.readFileSync(path.join(V8_DIR, 'dist', file), 'utf8');
    if (file === 'app.js') source = source.slice(0, source.indexOf("document.addEventListener('click'"));
    vm.runInContext(source, ctx, { filename: file });
  }
  const run = (code) => vm.runInContext(code, ctx);
  return {
    ctx,
    run,
    get: (name) => vm.runInContext(name, ctx),
    setToday: (day) => {
      clock.now = noonVn(day);
    },
    resetIds: () => {
      serial = 0;
      queue.length = 0;
    },
    /** ID cho các lần gọi `id()` tiếp theo của v8 (để oracle và hàm TS sinh cùng ID). */
    queueIds: (ids) => {
      queue.length = 0;
      queue.push(...ids);
    },
    /** Đặt tập dữ liệu (định dạng v8) làm cơ sở dữ liệu hiện hành của oracle. */
    setData: (items, view = {}) => {
      ctx.__items = items;
      ctx.__view = view;
      vm.runInContext("db = {version:1, items: __items, history: [], showDemo:false}; sample = []; view = {page:'home',scope:'',tab:'summary',query:'',status:'',type:'',group:'', ...__view};", ctx);
    },
  };
}
