/**
 * 03_rules_engine.js — Core Compliance, SLA & Storage Lock Engine
 * Implements:
 * 1. NETWORKDAYS excluding Thai Public Holidays (ATA+1 -> Actual_Delivery_Date)
 * 2. FTA Privilege Cross-Check vs MFN_Import_Rate_% (0% FTA Error target)
 * 3. Two-Tier Storage Cap Alert (31,500 warning / 45,000 hard approval lock)
 */
window.ICT = window.ICT || {};

window.ICT.RULES = {
  /**
   * Format a local Date object as YYYY-MM-DD without UTC timezone shift
   */
  formatLocalIso: function (dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, "0");
    const d = String(dateObj.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  },

  /**
   * Calculate Thai working days between startDate and endDate (exclusive of startDate if ATA+1)
   */
  networkDaysTH: function (startIso, endIso, startNextDay = true) {
    if (!startIso || !endIso) return null;
    const start = new Date(startIso + "T00:00:00");
    const end = new Date(endIso + "T00:00:00");
    if (isNaN(start) || isNaN(end) || end < start) return 0;

    const holidays = new Set(window.ICT.CONFIG.THAI_HOLIDAYS);
    const cur = new Date(start);
    if (startNextDay) cur.setDate(cur.getDate() + 1);

    let days = 0;
    while (cur <= end) {
      const dow = cur.getDay(); // 0=Sun, 6=Sat
      const iso = this.formatLocalIso(cur);
      if (dow !== 0 && dow !== 6 && !holidays.has(iso)) {
        days++;
      }
      cur.setDate(cur.getDate() + 1);
    }
    return days;
  },

  /**
   * Evaluate single shipment for SLA, FTA Error, Billing SLA & Storage Warning
   */
  evaluateShipment: function (row) {
    const cfg = window.ICT.CONFIG;
    const slaLimit = cfg.SLA_CLEARANCE_DAYS[row.Transport_Mode] || 3;
    const clearanceDays = this.networkDaysTH(row.ATA, row.Actual_Delivery_Date, true);
    const billingDays = this.networkDaysTH(row.Actual_Delivery_Date, row.Billing_Submission_Date, true);

    const isGovHold = row.Customs_Status === "Red Line";
    let slaStatus = "Pending";
    if (clearanceDays !== null) {
      if (clearanceDays <= slaLimit) {
        slaStatus = "On-Time";
      } else {
        slaStatus = isGovHold ? "Gov Hold (Red Line)" : "SLA Over";
      }
    }

    // FTA Compliance Check
    const plannedFta = row.Privilege_Form || "Normal";
    const usedFta = row.Privilege_Form_Used || "";
    const hasFtaError = Boolean(usedFta && plannedFta !== "Normal" && usedFta !== plannedFta);

    // Total Amount THB (Manual FX Rate only — zero external API)
    const fx = Number(row.Manual_FX_Rate) || 0;
    const fcy = Number(row.Invoice_Amount_FCY) || 0;
    const totalThb = fx * fcy;

    // Single shipment storage alert (> 5,000 THB)
    const storageThb = Number(row.Storage_THB) || 0;
    const isSingleStorageHigh = storageThb > cfg.STORAGE_WARN_SINGLE_THB;

    return {
      clearanceDays,
      slaLimit,
      slaStatus,
      billingDays,
      isBillingLate: billingDays !== null && billingDays > cfg.SLA_BILLING_MAX_DAYS,
      hasFtaError,
      totalThb,
      isSingleStorageHigh
    };
  },

  /**
   * Monthly Storage Cap Check (Tier 1: 31,500 | Tier 2: 45,000 Hard Lock)
   */
  evaluateMonthlyStorage: function (shipments, yyyyMm) {
    const cfg = window.ICT.CONFIG;
    const monthRows = shipments.filter((s) => {
      const refDate = s.Billing_Submission_Date || s.ATA || s.Invoice_Date || "";
      return refDate.startsWith(yyyyMm);
    });
    const totalStorage = monthRows.reduce((acc, s) => acc + (Number(s.Storage_THB) || 0), 0);

    let level = "NORMAL";
    if (totalStorage > cfg.STORAGE_CAP_MONTHLY_THB) level = "CRITICAL_LOCK";
    else if (totalStorage >= cfg.STORAGE_WARN_MONTHLY_THB) level = "WARNING_70PCT";

    return {
      yyyyMm,
      totalStorage,
      cap: cfg.STORAGE_CAP_MONTHLY_THB,
      pctOfCap: Math.round((totalStorage / cfg.STORAGE_CAP_MONTHLY_THB) * 100),
      level
    };
  },

  /**
   * Gatekeeper before approving a shipping bill (Human-in-the-loop Level 1 & 2)
   */
  canApproveBill: function (row, monthlyStorageSummary, activeRole) {
    const perm = window.ICT.CONFIG.ROLES[activeRole];
    if (!perm || !perm.canApproveBilling) {
      return { allowed: false, reason: "ตำแหน่งปัจจุบันไม่มีสิทธิ์อนุมัติใบวางบิล" };
    }
    if (monthlyStorageSummary.level === "CRITICAL_LOCK") {
      if (!perm.canUnlockStorageCap) {
        return {
          allowed: false,
          reason: "ค่า Storage สะสมเกิน 45,000 บาท ต้องให้ Manager / Asso Manager ปลดล็อกเท่านั้น"
        };
      }
      if (!row.Root_Cause_Comment || row.Root_Cause_Comment.trim().length < 5) {
        return {
          allowed: false,
          reason: "ระบบล็อกปุ่มอนุมัติ: กรุณาระบุเหตุผลความล่าช้า (Root_Cause_Comment) ให้ครบถ้วนก่อน"
        };
      }
    }
    return { allowed: true, reason: "OK" };
  }
};
