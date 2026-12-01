// Trích "cấu hình hiệu lực" của v8 (sau khi 8 tệp sửa đè nhau) → packages/shared/src/registry/schema-v8.json.
// Chạy: node tools/schema-extract/extract.mjs            (ghi tệp)
//       node tools/schema-extract/extract.mjs --check    (so với tệp đã đóng băng; khác → mã thoát 1)
// PLAN §4.3: đây là nguồn duy nhất của siêu dữ liệu; không port tay 346 trường.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadV8 } from '../../packages/shared/src/golden/v8-loader.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
export const SCHEMA_PATH = path.resolve(here, '../../packages/shared/src/registry/schema-v8.json');

export function extractSchema() {
  const v8 = loadV8({ today: '2026-12-01' });
  const json = v8.run(`JSON.stringify((() => {
    const cleanField = f => {
      const out = { key: f.key, label: f.label, type: f.type, required: !!f.required };
      if (f.options) out.options = [...f.options];
      if (f.source) out.source = f.source;
      return out;
    };
    const types = {};
    for (const [type, r] of Object.entries(registers)) {
      types[type] = { label: r.label, help: r.help || '', icon: r.icon, add: r.add, columns: [...r.columns], fields: r.fields.map(cleanField) };
    }
    return {
      _note: 'Sinh tự động bởi tools/schema-extract từ docs/ACT-Group-Quan-tri-goi-thau-v8 (commit fc6ff4e4). KHÔNG sửa tay.',
      projectFields: projectFields.map(cleanField),
      registers: types,
      registerOrder: Object.keys(registers),
      editRequired,
      featureLabels: { ...featureLabels },
      columnLabels: { ...columnLabels },
      issueTypes: { ...issueTypes },
      virtualKeys: [...virtualKeys],
      bidKeys: [...bidKeys],
      catalogTypes: [...catalogTypes],
      financeTypes: [...financeTypes],
      projectTabs: [...projectTabs],
      importParents: { ...importParents },
      groups: groups.map(([g, entries]) => [g, entries.map(e => [...e])]),
      constants: {
        stages, gateTemplates, lifecycle, issueStates, noInfo, priceStates, actUnits, provinces, bidMethods, bidSteps,
        partnerRoles, departmentNames, personRoles, phaseStates, countryNames, termMilestones, termKinds, raciGroups,
        diagramKinds, diagramColors, resourceStates
      },
      bidTimeline,
      iconPaths: { ...paths }
    };
  })())`);
  return JSON.parse(json);
}

export function serialize(schema) {
  return JSON.stringify(schema, null, 2) + '\n';
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const text = serialize(extractSchema());
  if (process.argv.includes('--check')) {
    const current = fs.existsSync(SCHEMA_PATH) ? fs.readFileSync(SCHEMA_PATH, 'utf8') : '';
    if (current !== text) {
      console.error('schema-v8.json khác với kết quả trích từ v8. Chạy lại: node tools/schema-extract/extract.mjs');
      process.exit(1);
    }
    console.log('schema-v8.json khớp với v8.');
  } else {
    fs.writeFileSync(SCHEMA_PATH, text);
    const s = JSON.parse(text);
    const fields = s.projectFields.length + Object.values(s.registers).reduce((n, r) => n + r.fields.length, 0);
    console.log(`Đã ghi ${SCHEMA_PATH}: ${Object.keys(s.registers).length + 1} loại bản ghi, ${fields} trường.`);
  }
}
