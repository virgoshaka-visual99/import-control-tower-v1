/**
 * 01_config.js — Central Standard Configuration (Pharma & Medical: New Episode)
 * - Role-Based Only (No personal names)
 * - Lean Edition (Excludes 15 removed fields)
 * - Manual FX Rate Only (No External API)
 */
window.ICT = window.ICT || {};

window.ICT.CONFIG = {
  PROJECT_NAME: "IMPORT CONTROL TOWER — New Episode",
  DEPARTMENT: "Pharma & Medical",
  // Set to your Railway backend URL (e.g. "https://ict-backend.up.railway.app") when deployed, or "" for local-only mode
  API_BASE_URL: "",
  STORAGE_KEY_DATA: "ict_pharma_shipments_v2",
  STORAGE_KEY_LOCKS: "ict_pharma_period_locks_v2",
  STORAGE_KEY_ROLE: "ict_active_role",
  STORAGE_KEY_AUDIT: "ict_audit_trail_v2",

  // 5 Central Roles + Executive Preview (RBAC Matrix - Blueprint Section 5)
  ROLES: {
    "Manager": {
      level: 2,
      label: "Manager",
      desc: "Level 2: อนุมัติปลดล็อก Storage > 45,000, Master Data & Month-End Lock",
      canEdit: true,
      canApproveBilling: true,
      canUnlockStorageCap: true,
      canEditMasterData: true,
      canLockPeriod: true
    },
    "Asso Manager": {
      level: 2,
      label: "Asso Manager",
      desc: "Level 2: กำกับ SLA รายสัปดาห์, ตรวจ Storage 70% & Backup Manager",
      canEdit: true,
      canApproveBilling: true,
      canUnlockStorageCap: true, // Backup PIC Policy
      canEditMasterData: false,
      canLockPeriod: true        // Backup PIC Policy when Manager is on leave
    },
    "Specialist Import": {
      level: 1,
      label: "Specialist Import",
      desc: "Level 1: ตรวจ HS Code, สิทธิ์ FTA เทียบ MFN_Import_Rate_% & LPI/TISI",
      canEdit: true,
      canApproveBilling: false,
      canUnlockStorageCap: false,
      canEditMasterData: false,
      canLockPeriod: false
    },
    "Senior Admin": {
      level: 1,
      label: "Senior Admin",
      desc: "Level 1: ตรวจ Pre-Alert, กระทบยอดใบวางบิล & Backup Admin",
      canEdit: true,
      canApproveBilling: true,
      canUnlockStorageCap: false,
      canEditMasterData: false,
      canLockPeriod: false
    },
    "Admin": {
      level: 1,
      label: "Admin",
      desc: "Level 1: คีย์ข้อมูลหลัก (~12 ช่อง) & อัปโหลด Shipping Template",
      canEdit: true,
      canApproveBilling: false,
      canUnlockStorageCap: false,
      canEditMasterData: false,
      canLockPeriod: false
    },
    "Executive Preview": {
      level: 0,
      label: "Executive Preview (Read-Only)",
      desc: "โหมดผู้บริหาร: ดู Dashboard SQCD และ Watchlist อย่างเดียว",
      canEdit: false,
      canApproveBilling: false,
      canUnlockStorageCap: false,
      canEditMasterData: false,
      canLockPeriod: false
    }
  },

  // Standard Dropdown Lists (Blueprint Section 2.2)
  DROPDOWNS: {
    Product_Group: [
      "Finished Goods", "Raw Mat (Drug)", "Raw Mat (Food)",
      "Pack Mat", "Med Devices", "Spare-parts", "Re-use", "Sample"
    ],
    DELIVERY_PLAN: [
      "ZPL (Zuellig)", "TOP (Factory)", "IPML (Interthai)", "Office", "Others"
    ],
    Privilege_Form: [
      "JTEPA", "AJ", "ACN", "ATG", "AK", "TJ", "ACFTA", "RCEP", "Normal"
    ],
    Import_Permit: ["LPI (FDA)", "TISI", "Normal"],
    Shipping: ["3X", "MITSU", "DSV", "DHL", "FEDEX", "MOL"],
    Handle_By: ["Manager", "Asso Manager", "Specialist Import", "Senior Admin", "Admin"],
    Transport_Mode: ["SEA", "AIR", "TRUCK"],
    Customs_Status: ["Green Line", "Red Line"],
    Status_0409_Flag: ["Pending", "0409 - Released"],
    Customs_Payment: ["Coupon", "Tax", "Advance"],
    Payment_Status: ["Pending Check", "Approved", "Filing to AC"],
    Incoterms: ["CIF", "FOB", "EXW", "CFR", "CIP", "DDP"]
  },

  // SLA & Storage Cap Thresholds (Blueprint Section 2.1 - 2.2)
  SLA_CLEARANCE_DAYS: { SEA: 3, TRUCK: 3, AIR: 2 },
  SLA_BILLING_TARGET_DAYS: 3,
  SLA_BILLING_MAX_DAYS: 5,
  STORAGE_CAP_MONTHLY_THB: 45000,
  STORAGE_WARN_MONTHLY_THB: 31500, // 70% threshold
  STORAGE_WARN_SINGLE_THB: 5000,

  // Thai Public Holidays (Sample 2026-2027 — update annually)
  THAI_HOLIDAYS: [
    "2026-01-01", "2026-03-03", "2026-04-06", "2026-04-13", "2026-04-14",
    "2026-04-15", "2026-05-01", "2026-05-04", "2026-06-03", "2026-07-28",
    "2026-08-12", "2026-10-13", "2026-10-23", "2026-12-05", "2026-12-10",
    "2026-12-31", "2027-01-01"
  ]
};
