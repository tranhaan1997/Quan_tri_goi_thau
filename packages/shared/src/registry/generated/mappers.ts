// SINH TỰ ĐỘNG bởi tools/codegen từ registry (schema-v8.json + overrides.ts). KHÔNG sửa tay — chạy `pnpm codegen`.
export type ColKind = 'text' | 'date' | 'money' | 'moneyOptional' | 'signed' | 'quantity' | 'ref';
export interface TableMeta { model: string; delegate: string; table: string; module: string; columns: { key: string; kind: ColKind }[]; legacyNumeric: string[]; extra: string[] }
/** Metadata cột theo loại v8 (chỉ trường được lưu; trường cũ số → 0 khi đọc như parseBackup của v8). */
export const TABLE_META: Record<string, TableMeta> = {
  "project": {
    "model": "BidPackage",
    "delegate": "bidPackage",
    "table": "bid_packages",
    "module": "project",
    "columns": [
      {
        "key": "title",
        "kind": "text"
      },
      {
        "key": "code",
        "kind": "text"
      },
      {
        "key": "client",
        "kind": "text"
      },
      {
        "key": "taxId",
        "kind": "text"
      },
      {
        "key": "investment",
        "kind": "text"
      },
      {
        "key": "mainWork",
        "kind": "text"
      },
      {
        "key": "leadUnit",
        "kind": "text"
      },
      {
        "key": "province",
        "kind": "text"
      },
      {
        "key": "site",
        "kind": "text"
      },
      {
        "key": "contractRef",
        "kind": "text"
      },
      {
        "key": "signedDate",
        "kind": "date"
      },
      {
        "key": "owner",
        "kind": "text"
      },
      {
        "key": "estimateStatus",
        "kind": "text"
      },
      {
        "key": "estimateGross",
        "kind": "moneyOptional"
      },
      {
        "key": "bidStatus",
        "kind": "text"
      },
      {
        "key": "bidGross",
        "kind": "moneyOptional"
      },
      {
        "key": "contractStatus",
        "kind": "text"
      },
      {
        "key": "contractGross",
        "kind": "moneyOptional"
      },
      {
        "key": "contractVat",
        "kind": "moneyOptional"
      },
      {
        "key": "contract",
        "kind": "money"
      },
      {
        "key": "startStatus",
        "kind": "text"
      },
      {
        "key": "start",
        "kind": "date"
      },
      {
        "key": "dueStatus",
        "kind": "text"
      },
      {
        "key": "due",
        "kind": "date"
      },
      {
        "key": "budget",
        "kind": "money"
      },
      {
        "key": "remaining",
        "kind": "moneyOptional"
      },
      {
        "key": "notes",
        "kind": "text"
      }
    ],
    "legacyNumeric": [],
    "extra": [
      "stage"
    ]
  },
  "docs": {
    "model": "LegalDocument",
    "delegate": "legalDocument",
    "table": "legal_documents",
    "module": "docs",
    "columns": [
      {
        "key": "title",
        "kind": "text"
      },
      {
        "key": "kind",
        "kind": "text"
      },
      {
        "key": "ref",
        "kind": "text"
      },
      {
        "key": "due",
        "kind": "date"
      },
      {
        "key": "status",
        "kind": "text"
      },
      {
        "key": "link",
        "kind": "text"
      },
      {
        "key": "notes",
        "kind": "text"
      },
      {
        "key": "ownerId",
        "kind": "ref"
      },
      {
        "key": "partner",
        "kind": "text"
      },
      {
        "key": "unit",
        "kind": "text"
      },
      {
        "key": "duty",
        "kind": "text"
      },
      {
        "key": "submitted",
        "kind": "date"
      },
      {
        "key": "effective",
        "kind": "date"
      },
      {
        "key": "expiry",
        "kind": "date"
      },
      {
        "key": "issueDate",
        "kind": "date"
      },
      {
        "key": "issue",
        "kind": "text"
      },
      {
        "key": "solution",
        "kind": "text"
      },
      {
        "key": "resolution",
        "kind": "text"
      },
      {
        "key": "bidMethod",
        "kind": "text"
      },
      {
        "key": "bidChannel",
        "kind": "text"
      },
      {
        "key": "directMode",
        "kind": "text"
      },
      {
        "key": "bidScenario",
        "kind": "text"
      },
      {
        "key": "bidStep",
        "kind": "text"
      },
      {
        "key": "bidDate",
        "kind": "date"
      },
      {
        "key": "bidDateBasis",
        "kind": "text"
      },
      {
        "key": "approvalDate",
        "kind": "date"
      },
      {
        "key": "bidOverrides",
        "kind": "text"
      }
    ],
    "legacyNumeric": [],
    "extra": []
  },
  "resources": {
    "model": "Resource",
    "delegate": "resource",
    "table": "resources",
    "module": "resources",
    "columns": [
      {
        "key": "title",
        "kind": "text"
      },
      {
        "key": "kind",
        "kind": "text"
      },
      {
        "key": "unit",
        "kind": "text"
      },
      {
        "key": "needed",
        "kind": "quantity"
      },
      {
        "key": "due",
        "kind": "date"
      },
      {
        "key": "source",
        "kind": "text"
      },
      {
        "key": "notes",
        "kind": "text"
      },
      {
        "key": "workId",
        "kind": "ref"
      },
      {
        "key": "design",
        "kind": "quantity"
      },
      {
        "key": "ownerId",
        "kind": "ref"
      },
      {
        "key": "unitOrg",
        "kind": "text"
      },
      {
        "key": "issueDate",
        "kind": "date"
      },
      {
        "key": "issue",
        "kind": "text"
      },
      {
        "key": "solution",
        "kind": "text"
      },
      {
        "key": "resolution",
        "kind": "text"
      }
    ],
    "legacyNumeric": [
      "ready"
    ],
    "extra": []
  },
  "tasks": {
    "model": "ConstructionTask",
    "delegate": "constructionTask",
    "table": "construction_tasks",
    "module": "tasks",
    "columns": [
      {
        "key": "title",
        "kind": "text"
      },
      {
        "key": "code",
        "kind": "text"
      },
      {
        "key": "area",
        "kind": "text"
      },
      {
        "key": "predecessor",
        "kind": "text"
      },
      {
        "key": "notes",
        "kind": "text"
      },
      {
        "key": "workId",
        "kind": "ref"
      },
      {
        "key": "unit",
        "kind": "text"
      },
      {
        "key": "teamId",
        "kind": "ref"
      },
      {
        "key": "supervisorId",
        "kind": "ref"
      },
      {
        "key": "assigned",
        "kind": "quantity"
      },
      {
        "key": "issueDate",
        "kind": "date"
      },
      {
        "key": "issue",
        "kind": "text"
      },
      {
        "key": "solution",
        "kind": "text"
      },
      {
        "key": "resolution",
        "kind": "text"
      }
    ],
    "legacyNumeric": [
      "weight",
      "plan",
      "actual"
    ],
    "extra": []
  },
  "coord": {
    "model": "CoordinationItem",
    "delegate": "coordinationItem",
    "table": "coordination_items",
    "module": "coord",
    "columns": [
      {
        "key": "title",
        "kind": "text"
      },
      {
        "key": "kind",
        "kind": "text"
      },
      {
        "key": "partner",
        "kind": "text"
      },
      {
        "key": "owner",
        "kind": "text"
      },
      {
        "key": "priority",
        "kind": "text"
      },
      {
        "key": "due",
        "kind": "date"
      },
      {
        "key": "status",
        "kind": "text"
      },
      {
        "key": "notes",
        "kind": "text"
      },
      {
        "key": "link",
        "kind": "text"
      },
      {
        "key": "issueDate",
        "kind": "date"
      }
    ],
    "legacyNumeric": [],
    "extra": []
  },
  "quality": {
    "model": "QualityCheck",
    "delegate": "qualityCheck",
    "table": "quality_checks",
    "module": "quality",
    "columns": [
      {
        "key": "title",
        "kind": "text"
      },
      {
        "key": "kind",
        "kind": "text"
      },
      {
        "key": "criteria",
        "kind": "text"
      },
      {
        "key": "owner",
        "kind": "text"
      },
      {
        "key": "due",
        "kind": "date"
      },
      {
        "key": "result",
        "kind": "text"
      },
      {
        "key": "status",
        "kind": "text"
      },
      {
        "key": "link",
        "kind": "text"
      },
      {
        "key": "notes",
        "kind": "text"
      }
    ],
    "legacyNumeric": [],
    "extra": []
  },
  "close": {
    "model": "CloseoutItem",
    "delegate": "closeoutItem",
    "table": "closeout_items",
    "module": "close",
    "columns": [
      {
        "key": "title",
        "kind": "text"
      },
      {
        "key": "kind",
        "kind": "text"
      },
      {
        "key": "ref",
        "kind": "text"
      },
      {
        "key": "owner",
        "kind": "text"
      },
      {
        "key": "due",
        "kind": "date"
      },
      {
        "key": "status",
        "kind": "text"
      },
      {
        "key": "amount",
        "kind": "money"
      },
      {
        "key": "link",
        "kind": "text"
      },
      {
        "key": "notes",
        "kind": "text"
      }
    ],
    "legacyNumeric": [],
    "extra": []
  },
  "changes": {
    "model": "ContractChange",
    "delegate": "contractChange",
    "table": "contract_changes",
    "module": "finance",
    "columns": [
      {
        "key": "title",
        "kind": "text"
      },
      {
        "key": "ref",
        "kind": "text"
      },
      {
        "key": "owner",
        "kind": "text"
      },
      {
        "key": "amount",
        "kind": "signed"
      },
      {
        "key": "due",
        "kind": "date"
      },
      {
        "key": "status",
        "kind": "text"
      },
      {
        "key": "link",
        "kind": "text"
      },
      {
        "key": "notes",
        "kind": "text"
      }
    ],
    "legacyNumeric": [],
    "extra": []
  },
  "revenue": {
    "model": "RevenueEntry",
    "delegate": "revenueEntry",
    "table": "revenue_entries",
    "module": "finance",
    "columns": [
      {
        "key": "title",
        "kind": "text"
      },
      {
        "key": "ref",
        "kind": "text"
      },
      {
        "key": "due",
        "kind": "date"
      },
      {
        "key": "amount",
        "kind": "signed"
      },
      {
        "key": "status",
        "kind": "text"
      },
      {
        "key": "notes",
        "kind": "text"
      }
    ],
    "legacyNumeric": [],
    "extra": []
  },
  "cost": {
    "model": "CostEntry",
    "delegate": "costEntry",
    "table": "cost_entries",
    "module": "finance",
    "columns": [
      {
        "key": "title",
        "kind": "text"
      },
      {
        "key": "kind",
        "kind": "text"
      },
      {
        "key": "ref",
        "kind": "text"
      },
      {
        "key": "committed",
        "kind": "money"
      },
      {
        "key": "amount",
        "kind": "money"
      },
      {
        "key": "due",
        "kind": "date"
      },
      {
        "key": "notes",
        "kind": "text"
      }
    ],
    "legacyNumeric": [],
    "extra": []
  },
  "invoice": {
    "model": "Invoice",
    "delegate": "invoice",
    "table": "invoices",
    "module": "finance",
    "columns": [
      {
        "key": "title",
        "kind": "text"
      },
      {
        "key": "ref",
        "kind": "text"
      },
      {
        "key": "date",
        "kind": "date"
      },
      {
        "key": "due",
        "kind": "date"
      },
      {
        "key": "status",
        "kind": "text"
      },
      {
        "key": "amount",
        "kind": "money"
      },
      {
        "key": "vat",
        "kind": "money"
      },
      {
        "key": "paid",
        "kind": "money"
      },
      {
        "key": "retained",
        "kind": "money"
      },
      {
        "key": "received",
        "kind": "date"
      },
      {
        "key": "link",
        "kind": "text"
      },
      {
        "key": "notes",
        "kind": "text"
      }
    ],
    "legacyNumeric": [],
    "extra": []
  },
  "gates": {
    "model": "StageGate",
    "delegate": "stageGate",
    "table": "stage_gates",
    "module": "gates",
    "columns": [
      {
        "key": "title",
        "kind": "text"
      },
      {
        "key": "owner",
        "kind": "text"
      },
      {
        "key": "due",
        "kind": "date"
      },
      {
        "key": "status",
        "kind": "text"
      },
      {
        "key": "link",
        "kind": "text"
      },
      {
        "key": "notes",
        "kind": "text"
      }
    ],
    "legacyNumeric": [],
    "extra": [
      "stage"
    ]
  },
  "partners": {
    "model": "ProjectParty",
    "delegate": "projectParty",
    "table": "project_parties",
    "module": "organization",
    "columns": [
      {
        "key": "title",
        "kind": "text"
      },
      {
        "key": "kind",
        "kind": "text"
      },
      {
        "key": "parentId",
        "kind": "ref"
      },
      {
        "key": "owner",
        "kind": "text"
      },
      {
        "key": "taxId",
        "kind": "text"
      },
      {
        "key": "contact",
        "kind": "text"
      },
      {
        "key": "duty",
        "kind": "text"
      },
      {
        "key": "notes",
        "kind": "text"
      }
    ],
    "legacyNumeric": [],
    "extra": []
  },
  "departments": {
    "model": "ProjectDepartment",
    "delegate": "projectDepartment",
    "table": "project_departments",
    "module": "organization",
    "columns": [
      {
        "key": "title",
        "kind": "text"
      },
      {
        "key": "kind",
        "kind": "text"
      },
      {
        "key": "parentId",
        "kind": "ref"
      },
      {
        "key": "duty",
        "kind": "text"
      }
    ],
    "legacyNumeric": [],
    "extra": []
  },
  "people": {
    "model": "ProjectPerson",
    "delegate": "projectPerson",
    "table": "project_people",
    "module": "organization",
    "columns": [
      {
        "key": "title",
        "kind": "text"
      },
      {
        "key": "fullName",
        "kind": "text"
      },
      {
        "key": "kind",
        "kind": "text"
      },
      {
        "key": "parentId",
        "kind": "ref"
      },
      {
        "key": "unit",
        "kind": "text"
      },
      {
        "key": "contact",
        "kind": "text"
      },
      {
        "key": "status",
        "kind": "text"
      },
      {
        "key": "duty",
        "kind": "text"
      }
    ],
    "legacyNumeric": [],
    "extra": []
  },
  "resourceLog": {
    "model": "ResourceCommitment",
    "delegate": "resourceCommitment",
    "table": "resource_commitments",
    "module": "resources",
    "columns": [
      {
        "key": "parentId",
        "kind": "ref"
      },
      {
        "key": "kind",
        "kind": "text"
      },
      {
        "key": "date",
        "kind": "date"
      },
      {
        "key": "quantity",
        "kind": "quantity"
      },
      {
        "key": "notes",
        "kind": "text"
      }
    ],
    "legacyNumeric": [],
    "extra": [
      "title"
    ]
  },
  "norms": {
    "model": "ProductivityNorm",
    "delegate": "productivityNorm",
    "table": "productivity_norms",
    "module": "tasks",
    "columns": [
      {
        "key": "workId",
        "kind": "ref"
      },
      {
        "key": "kind",
        "kind": "text"
      },
      {
        "key": "shift",
        "kind": "text"
      },
      {
        "key": "unit",
        "kind": "text"
      },
      {
        "key": "productivity",
        "kind": "quantity"
      }
    ],
    "legacyNumeric": [],
    "extra": [
      "title"
    ]
  },
  "conditions": {
    "model": "SiteCondition",
    "delegate": "siteCondition",
    "table": "site_conditions",
    "module": "tasks",
    "columns": [
      {
        "key": "title",
        "kind": "text"
      },
      {
        "key": "workId",
        "kind": "ref"
      },
      {
        "key": "status",
        "kind": "text"
      },
      {
        "key": "notes",
        "kind": "text"
      }
    ],
    "legacyNumeric": [],
    "extra": []
  },
  "phases": {
    "model": "TaskPhase",
    "delegate": "taskPhase",
    "table": "task_phases",
    "module": "tasks",
    "columns": [
      {
        "key": "parentId",
        "kind": "ref"
      },
      {
        "key": "number",
        "kind": "text"
      },
      {
        "key": "materialDate",
        "kind": "date"
      },
      {
        "key": "siteDate",
        "kind": "date"
      },
      {
        "key": "quantity",
        "kind": "quantity"
      },
      {
        "key": "start",
        "kind": "date"
      },
      {
        "key": "due",
        "kind": "date"
      },
      {
        "key": "status",
        "kind": "text"
      },
      {
        "key": "done",
        "kind": "date"
      },
      {
        "key": "notes",
        "kind": "text"
      },
      {
        "key": "issueDate",
        "kind": "date"
      },
      {
        "key": "issue",
        "kind": "text"
      },
      {
        "key": "solution",
        "kind": "text"
      },
      {
        "key": "resolution",
        "kind": "text"
      }
    ],
    "legacyNumeric": [],
    "extra": [
      "title"
    ]
  },
  "reports": {
    "model": "DailyReport",
    "delegate": "dailyReport",
    "table": "daily_reports",
    "module": "tasks",
    "columns": [
      {
        "key": "parentId",
        "kind": "ref"
      },
      {
        "key": "date",
        "kind": "date"
      },
      {
        "key": "quantity",
        "kind": "quantity"
      },
      {
        "key": "notes",
        "kind": "text"
      }
    ],
    "legacyNumeric": [],
    "extra": [
      "title"
    ]
  },
  "materials": {
    "model": "Material",
    "delegate": "material",
    "table": "materials",
    "module": "catalogs",
    "columns": [
      {
        "key": "code",
        "kind": "text"
      },
      {
        "key": "title",
        "kind": "text"
      },
      {
        "key": "unit",
        "kind": "text"
      },
      {
        "key": "provider",
        "kind": "text"
      },
      {
        "key": "kind",
        "kind": "text"
      },
      {
        "key": "criteria",
        "kind": "text"
      },
      {
        "key": "link",
        "kind": "text"
      },
      {
        "key": "brand",
        "kind": "text"
      },
      {
        "key": "origin",
        "kind": "text"
      },
      {
        "key": "notes",
        "kind": "text"
      }
    ],
    "legacyNumeric": [],
    "extra": []
  },
  "equipment": {
    "model": "Equipment",
    "delegate": "equipment",
    "table": "equipment",
    "module": "catalogs",
    "columns": [
      {
        "key": "code",
        "kind": "text"
      },
      {
        "key": "title",
        "kind": "text"
      },
      {
        "key": "kind",
        "kind": "text"
      },
      {
        "key": "unit",
        "kind": "text"
      },
      {
        "key": "criteria",
        "kind": "text"
      },
      {
        "key": "link",
        "kind": "text"
      },
      {
        "key": "brand",
        "kind": "text"
      },
      {
        "key": "origin",
        "kind": "text"
      },
      {
        "key": "notes",
        "kind": "text"
      }
    ],
    "legacyNumeric": [],
    "extra": []
  },
  "protective": {
    "model": "ProtectiveGear",
    "delegate": "protectiveGear",
    "table": "protective_gear",
    "module": "catalogs",
    "columns": [
      {
        "key": "code",
        "kind": "text"
      },
      {
        "key": "title",
        "kind": "text"
      },
      {
        "key": "unit",
        "kind": "text"
      },
      {
        "key": "criteria",
        "kind": "text"
      },
      {
        "key": "link",
        "kind": "text"
      },
      {
        "key": "brand",
        "kind": "text"
      },
      {
        "key": "origin",
        "kind": "text"
      },
      {
        "key": "notes",
        "kind": "text"
      }
    ],
    "legacyNumeric": [],
    "extra": []
  },
  "vendors": {
    "model": "Vendor",
    "delegate": "vendor",
    "table": "vendors",
    "module": "catalogs",
    "columns": [
      {
        "key": "code",
        "kind": "text"
      },
      {
        "key": "title",
        "kind": "text"
      },
      {
        "key": "kind",
        "kind": "text"
      },
      {
        "key": "taxId",
        "kind": "text"
      },
      {
        "key": "owner",
        "kind": "text"
      },
      {
        "key": "contact",
        "kind": "text"
      },
      {
        "key": "duty",
        "kind": "text"
      },
      {
        "key": "notes",
        "kind": "text"
      }
    ],
    "legacyNumeric": [],
    "extra": []
  },
  "workitems": {
    "model": "WorkItem",
    "delegate": "workItem",
    "table": "work_items",
    "module": "catalogs",
    "columns": [
      {
        "key": "code",
        "kind": "text"
      },
      {
        "key": "title",
        "kind": "text"
      },
      {
        "key": "parentId",
        "kind": "ref"
      },
      {
        "key": "unit",
        "kind": "text"
      },
      {
        "key": "quantity",
        "kind": "quantity"
      },
      {
        "key": "notes",
        "kind": "text"
      }
    ],
    "legacyNumeric": [],
    "extra": []
  },
  "terms": {
    "model": "ContractTerm",
    "delegate": "contractTerm",
    "table": "contract_terms",
    "module": "catalogs",
    "columns": [
      {
        "key": "title",
        "kind": "text"
      },
      {
        "key": "kind",
        "kind": "text"
      },
      {
        "key": "milestone",
        "kind": "text"
      },
      {
        "key": "ref",
        "kind": "text"
      },
      {
        "key": "notes",
        "kind": "text"
      },
      {
        "key": "link",
        "kind": "text"
      }
    ],
    "legacyNumeric": [],
    "extra": []
  },
  "raci": {
    "model": "RaciTask",
    "delegate": "raciTask",
    "table": "raci_tasks",
    "module": "raci",
    "columns": [
      {
        "key": "title",
        "kind": "text"
      },
      {
        "key": "kind",
        "kind": "text"
      },
      {
        "key": "rUnit",
        "kind": "ref"
      },
      {
        "key": "rOthers",
        "kind": "text"
      },
      {
        "key": "aUnit",
        "kind": "ref"
      },
      {
        "key": "cUnits",
        "kind": "text"
      },
      {
        "key": "iUnits",
        "kind": "text"
      },
      {
        "key": "ownerId",
        "kind": "ref"
      },
      {
        "key": "output",
        "kind": "text"
      },
      {
        "key": "handoff",
        "kind": "text"
      },
      {
        "key": "escalation",
        "kind": "text"
      },
      {
        "key": "due",
        "kind": "date"
      },
      {
        "key": "docId",
        "kind": "ref"
      },
      {
        "key": "link",
        "kind": "text"
      },
      {
        "key": "status",
        "kind": "text"
      },
      {
        "key": "owner",
        "kind": "text"
      },
      {
        "key": "confirmed",
        "kind": "date"
      },
      {
        "key": "notes",
        "kind": "text"
      }
    ],
    "legacyNumeric": [],
    "extra": []
  },
  "raciFlow": {
    "model": "RaciFlow",
    "delegate": "raciFlow",
    "table": "raci_flows",
    "module": "raci",
    "columns": [
      {
        "key": "title",
        "kind": "text"
      },
      {
        "key": "raciId",
        "kind": "ref"
      },
      {
        "key": "kind",
        "kind": "text"
      },
      {
        "key": "fromUnit",
        "kind": "ref"
      },
      {
        "key": "checkUnit",
        "kind": "ref"
      },
      {
        "key": "signUnit",
        "kind": "ref"
      },
      {
        "key": "toUnit",
        "kind": "ref"
      },
      {
        "key": "externalParty",
        "kind": "text"
      },
      {
        "key": "signer",
        "kind": "text"
      },
      {
        "key": "documents",
        "kind": "text"
      },
      {
        "key": "sla",
        "kind": "text"
      },
      {
        "key": "returnRule",
        "kind": "text"
      },
      {
        "key": "docId",
        "kind": "ref"
      },
      {
        "key": "link",
        "kind": "text"
      },
      {
        "key": "status",
        "kind": "text"
      },
      {
        "key": "notes",
        "kind": "text"
      }
    ],
    "legacyNumeric": [],
    "extra": []
  },
  "raciResult": {
    "model": "RaciResult",
    "delegate": "raciResult",
    "table": "raci_results",
    "module": "raci",
    "columns": [
      {
        "key": "title",
        "kind": "text"
      },
      {
        "key": "unitId",
        "kind": "ref"
      },
      {
        "key": "raciId",
        "kind": "ref"
      },
      {
        "key": "legalRole",
        "kind": "text"
      },
      {
        "key": "contractUnit",
        "kind": "ref"
      },
      {
        "key": "invoiceUnit",
        "kind": "ref"
      },
      {
        "key": "revenueUnit",
        "kind": "ref"
      },
      {
        "key": "costUnit",
        "kind": "ref"
      },
      {
        "key": "scope",
        "kind": "text"
      },
      {
        "key": "internalContract",
        "kind": "text"
      },
      {
        "key": "recognition",
        "kind": "text"
      },
      {
        "key": "pool",
        "kind": "text"
      },
      {
        "key": "period",
        "kind": "text"
      },
      {
        "key": "metric",
        "kind": "text"
      },
      {
        "key": "basis",
        "kind": "text"
      },
      {
        "key": "share",
        "kind": "moneyOptional"
      },
      {
        "key": "elimination",
        "kind": "text"
      },
      {
        "key": "docId",
        "kind": "ref"
      },
      {
        "key": "link",
        "kind": "text"
      },
      {
        "key": "status",
        "kind": "text"
      },
      {
        "key": "owner",
        "kind": "text"
      },
      {
        "key": "confirmed",
        "kind": "date"
      },
      {
        "key": "notes",
        "kind": "text"
      }
    ],
    "legacyNumeric": [],
    "extra": []
  },
  "diagramNode": {
    "model": "DiagramNode",
    "delegate": "diagramNode",
    "table": "diagram_nodes",
    "module": "organization",
    "columns": [
      {
        "key": "title",
        "kind": "text"
      },
      {
        "key": "diagram",
        "kind": "text"
      },
      {
        "key": "kind",
        "kind": "text"
      },
      {
        "key": "color",
        "kind": "text"
      },
      {
        "key": "body",
        "kind": "text"
      },
      {
        "key": "partnerId",
        "kind": "ref"
      },
      {
        "key": "departmentId",
        "kind": "ref"
      },
      {
        "key": "personId",
        "kind": "ref"
      },
      {
        "key": "useSource",
        "kind": "text"
      },
      {
        "key": "x",
        "kind": "quantity"
      },
      {
        "key": "y",
        "kind": "quantity"
      },
      {
        "key": "width",
        "kind": "quantity"
      },
      {
        "key": "height",
        "kind": "quantity"
      },
      {
        "key": "notes",
        "kind": "text"
      }
    ],
    "legacyNumeric": [],
    "extra": []
  },
  "diagramEdge": {
    "model": "DiagramEdge",
    "delegate": "diagramEdge",
    "table": "diagram_edges",
    "module": "organization",
    "columns": [
      {
        "key": "title",
        "kind": "text"
      },
      {
        "key": "diagram",
        "kind": "text"
      },
      {
        "key": "fromNode",
        "kind": "ref"
      },
      {
        "key": "toNode",
        "kind": "ref"
      },
      {
        "key": "relation",
        "kind": "text"
      },
      {
        "key": "lineStyle",
        "kind": "text"
      },
      {
        "key": "direction",
        "kind": "text"
      },
      {
        "key": "route",
        "kind": "text"
      },
      {
        "key": "fromPort",
        "kind": "text"
      },
      {
        "key": "toPort",
        "kind": "text"
      },
      {
        "key": "labelDx",
        "kind": "signed"
      },
      {
        "key": "labelDy",
        "kind": "signed"
      },
      {
        "key": "notes",
        "kind": "text"
      }
    ],
    "legacyNumeric": [],
    "extra": []
  }
};
