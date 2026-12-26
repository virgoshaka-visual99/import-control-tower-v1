/**
 * 02_store.js — State Management, Master Data Auto-Fill, Audit Trail & Period Lock
 */
window.ICT = window.ICT || {};

window.ICT.STORE = {
  shipments: [],
  periodLocks: {}, // Format: { "2026-11": { lockedBy: "Manager", lockedAt: "..." } }
  auditTrail: [],
  hasUnsavedChanges: false,

  // Sample Master Data for Auto-Fill (Mock Only — Replace locally inside SharePoint)
  MASTER_CATALOG: [
    {
      skuCode: "SKU-JP-001",
      vendorName: "Otsuka Pharma Supply (Mock)",
      originCountry: "Japan",
      productGroup: "Finished Goods",
      hsCode: "3004.90.99",
      mfnImportRatePct: 10,
      importPermit: "LPI (FDA)",
      defaultPrivilege: "JTEPA"
    },
    {
      skuCode: "SKU-CH-002",
      vendorName: "Zurich MedTech AG (Mock)",
      originCountry: "Switzerland",
      productGroup: "Med Devices",
      hsCode: "9018.39.90",
      mfnImportRatePct: 5,
      importPermit: "LPI (FDA)",
      defaultPrivilege: "Normal"
    },
    {
      skuCode: "SKU-KR-003",
      vendorName: "Seoul BioPack Co. (Mock)",
      originCountry: "South Korea",
      productGroup: "Pack Mat",
      hsCode: "3923.30.90",
      mfnImportRatePct: 10,
      importPermit: "TISI",
      defaultPrivilege: "AK"
    }
  ],

  safeParse: function (raw, fallback) {
    if (!raw) return fallback;
    try {
      return JSON.parse(raw);
    } catch (e) {
      console.warn("ICT.STORE: Corrupted localStorage data, using fallback.", e);
      return fallback;
    }
  },

  init: function () {
    const cfg = window.ICT.CONFIG;
    const saved = localStorage.getItem(cfg.STORAGE_KEY_DATA);
    const locks = localStorage.getItem(cfg.STORAGE_KEY_LOCKS);
    const audit = localStorage.getItem(cfg.STORAGE_KEY_AUDIT);

    this.shipments = this.safeParse(saved, null) || this.getMockShipments();
    this.periodLocks = this.safeParse(locks, {});
    this.auditTrail = this.safeParse(audit, []);
    this.syncFromApi();

    // Warn user before closing browser if unsaved to Master Excel
    window.addEventListener("beforeunload", (e) => {
      if (this.hasUnsavedChanges) {
        e.preventDefault();
        e.returnValue = "มีข้อมูลที่ยังไม่ได้ Export สำรองลงไฟล์ Master Excel บน SharePoint";
      }
    });
  },

  getActiveRole: function () {
    return localStorage.getItem(window.ICT.CONFIG.STORAGE_KEY_ROLE) || null;
  },

  setActiveRole: function (roleKey) {
    localStorage.setItem(window.ICT.CONFIG.STORAGE_KEY_ROLE, roleKey);
    this.logAudit("ROLE_LOGIN", "SYSTEM", `เข้าใช้งานในบทบาท ${roleKey}`);
  },

  isPeriodLocked: function (yyyyMm) {
    return Boolean(this.periodLocks[yyyyMm]);
  },

  lockPeriod: function (yyyyMm) {
    const role = this.getActiveRole();
    const perm = window.ICT.CONFIG.ROLES[role];
    if (!perm || !perm.canLockPeriod) {
      return { ok: false, message: "สิทธิ์ไม่เพียงพอ: เฉพาะ Manager (หรือ Asso Manager สำรอง) เท่านั้น" };
    }
    this.periodLocks[yyyyMm] = {
      lockedBy: role,
      lockedAt: new Date().toISOString()
    };
    localStorage.setItem(window.ICT.CONFIG.STORAGE_KEY_LOCKS, JSON.stringify(this.periodLocks));
    this.logAudit("MONTH_END_LOCK", yyyyMm, `ปิดงวดบัญชีประจำเดือน ${yyyyMm}`);
    return { ok: true };
  },

  logAudit: function (action, refId, detail) {
    const role = this.getActiveRole() || "UNKNOWN";
    this.auditTrail.unshift({
      timestamp: new Date().toISOString(),
      role: role,
      action: action,
      refId: refId,
      detail: detail
    });
    localStorage.setItem(
      window.ICT.CONFIG.STORAGE_KEY_AUDIT,
      JSON.stringify(this.auditTrail.slice(0, 500))
    );
  },

  saveAll: function () {
    localStorage.setItem(window.ICT.CONFIG.STORAGE_KEY_DATA, JSON.stringify(this.shipments));
    this.hasUnsavedChanges = true;
  },

  syncFromApi: async function () {
    const base = window.ICT.CONFIG.API_BASE_URL;
    if (!base) return;
    try {
      const res = await fetch(`${base}/api/state`);
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.shipments) && data.shipments.length > 0) {
        this.shipments = data.shipments;
        this.periodLocks = data.periodLocks || this.periodLocks;
        this.auditTrail = data.auditTrail || this.auditTrail;
        localStorage.setItem(window.ICT.CONFIG.STORAGE_KEY_DATA, JSON.stringify(this.shipments));
        if (window.ICT.UI_LOG && document.getElementById("master-log-tbody")) {
          window.ICT.UI_LOG.renderMasterTable();
          window.ICT.UI_DASH.renderSummary();
        }
      }
    } catch (e) {
      console.warn("ICT.STORE: Backend API unreachable, using local cache.", e);
    }
  },

  postToApi: function (path, payload) {
    const base = window.ICT.CONFIG.API_BASE_URL;
    if (!base) return;
    fetch(`${base}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    }).catch((e) => console.warn("ICT.STORE: Background API sync failed.", e));
  },

  generateNextJobId: function () {
    const year = new Date().getFullYear();
    const prefix = `IMP-${year}-`;
    let maxNum = 0;
    this.shipments.forEach((s) => {
      if (typeof s.Job_ID === "string" && s.Job_ID.startsWith(prefix)) {
        const n = parseInt(s.Job_ID.slice(prefix.length), 10);
        if (!isNaN(n) && n > maxNum) maxNum = n;
      }
    });
    return `${prefix}${String(maxNum + 1).padStart(3, "0")}`;
  },

  addShipment: function (payload) {
    const role = this.getActiveRole();
    const perm = window.ICT.CONFIG.ROLES[role];
    if (!perm || !perm.canEdit) {
      return { ok: false, message: "สิทธิ์ไม่เพียงพอสำหรับการเพิ่มรายการ" };
    }
    const newJob = Object.assign(
      {
        Job_ID: this.generateNextJobId(),
        Payment_Status: "Pending Check",
        Status_0409_Flag: "Pending",
        Customs_Status: "Green Line",
        Storage_THB: 0,
        Demurrage_Other_Extra_THB: 0,
        Duty_THB: 0,
        VAT_7_THB: 0,
        Root_Cause_Comment: ""
      },
      payload
    );
    this.shipments.unshift(newJob);
    this.saveAll();
    this.logAudit("ADD_JOB", newJob.Job_ID, `สร้างรายการใหม่ ${newJob.PO_No || "-"}`);
    this.postToApi("/api/shipments", { job: newJob, role: role });
    return { ok: true, job: newJob };
  },

  approveBill: function (jobId, rootCauseComment) {
    const target = this.shipments.find((s) => s.Job_ID === jobId);
    if (!target) return { ok: false, message: "ไม่พบ Job_ID" };

    if (typeof rootCauseComment === "string" && rootCauseComment.trim()) {
      target.Root_Cause_Comment = rootCauseComment.trim();
    }

    const refMonth = (target.Billing_Submission_Date || target.ATA || target.Invoice_Date || "").slice(0, 7);
    const monthlySummary = window.ICT.RULES.evaluateMonthlyStorage(this.shipments, refMonth);
    const check = window.ICT.RULES.canApproveBill(target, monthlySummary, this.getActiveRole());
    if (!check.allowed) {
      return { ok: false, message: check.reason };
    }

    target.Payment_Status = "Approved";
    this.saveAll();
    this.logAudit("APPROVE_BILL", jobId, `อนุมัติใบวางบิล (Monthly Storage: ฿${monthlySummary.totalStorage.toLocaleString()})`);
    this.postToApi(`/api/shipments/${encodeURIComponent(jobId)}/approve`, {
      role: this.getActiveRole(),
      rootCauseComment: target.Root_Cause_Comment
    });
    return { ok: true };
  },

  getMockShipments: function () {
    return [
      {
        Job_ID: "IMP-2026-001",
        PO_No: "PO-45011",
        Invoice_No: "INV-JP881",
        Invoice_Date: "2026-11-01",
        Vendor_Name: "Otsuka Pharma Supply (Mock)",
        Product_Group: "Finished Goods",
        HS_Code: "3004.90.99",
        MFN_Import_Rate_Pct: 10,
        Import_Permit: "LPI (FDA)",
        Privilege_Form: "JTEPA",
        Privilege_Form_Used: "JTEPA",
        Transport_Mode: "SEA",
        Shipping: "MITSU",
        DELIVERY_PLAN: "ZPL (Zuellig)",
        Handle_By: "Senior Admin",
        Manual_FX_Rate: 0.235,
        Invoice_Amount_FCY: 5000000,
        ATA: "2026-11-15",
        Actual_Delivery_Date: "2026-11-18",
        Customs_Status: "Green Line",
        Status_0409_Flag: "0409 - Released",
        Customs_Payment: "Tax",
        Duty_THB: 0,
        VAT_7_THB: 82250,
        Billing_Submission_Date: "2026-11-20",
        Storage_THB: 0,
        Demurrage_Other_Extra_THB: 0,
        Grand_Total_THB: 25110,
        Payment_Status: "Approved",
        Root_Cause_Comment: ""
      },
      {
        Job_ID: "IMP-2026-002",
        PO_No: "PO-45025",
        Invoice_No: "INV-CH510",
        Invoice_Date: "2026-11-18",
        Vendor_Name: "Zurich MedTech AG (Mock)",
        Product_Group: "Med Devices",
        HS_Code: "9018.39.90",
        MFN_Import_Rate_Pct: 5,
        Import_Permit: "LPI (FDA)",
        Privilege_Form: "JTEPA",
        Privilege_Form_Used: "Normal", // Intentionally mismatched for FTA alert demo
        Transport_Mode: "AIR",
        Shipping: "3X",
        DELIVERY_PLAN: "TOP (Factory)",
        Handle_By: "Specialist Import",
        Manual_FX_Rate: 39.5,
        Invoice_Amount_FCY: 20000,
        ATA: "2026-11-23",
        Actual_Delivery_Date: "2026-11-27",
        Customs_Status: "Red Line",
        Status_0409_Flag: "0409 - Released",
        Customs_Payment: "Advance",
        Duty_THB: 39500,
        VAT_7_THB: 58065,
        Billing_Submission_Date: "2026-12-01",
        Storage_THB: 6500,
        Demurrage_Other_Extra_THB: 2500,
        Grand_Total_THB: 44600,
        Payment_Status: "Pending Check",
        Root_Cause_Comment: ""
      }
    ];
  }
};
