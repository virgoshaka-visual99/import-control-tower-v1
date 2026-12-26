/**
 * 04_excel_sync.js — Partial Update Importer (Shipping Template V2 Central)
 * & Role-Based 2-Way Export (.xlsx + .json Backup)
 *
 * Requires SheetJS (XLSX) loaded locally or via CDN in Step 3.
 */
window.ICT = window.ICT || {};

window.ICT.SYNC = {
  // Allowed columns for Partial Update (Never overwrite PO/Price from Shipping file)
  SHEET1_CLEARANCE_FIELDS: [
    "ETD", "ATD", "ETA", "ATA", "Free_Time_Days", "Import_Entry_No",
    "Customs_Entry_Date", "Customs_Status", "Status_0409_Flag",
    "Customs_Release_Date", "Privilege_Form_Used", "Duty_THB",
    "VAT_7_THB", "Actual_Delivery_Date"
  ],

  SHEET2_BILLING_FIELDS: [
    "Billing_Doc_No", "Billing_Submission_Date", "Freight_THB",
    "Clearance_Fee_THB", "DO_Port_THC_THB", "Delivery_Trucking_THB",
    "Storage_THB", "Demurrage_Other_Extra_THB", "Sub_Total_THB",
    "Billing_VAT_7_THB", "Grand_Total_THB", "Root_Cause_Comment"
  ],

  /**
   * Preview Diff & Merge Partial Update by Job_ID (Skips blank cells so old data is safe)
   */
  mergePartialRows: function (incomingRows, sheetType) {
    const allowedFields =
      sheetType === "BILLING" ? this.SHEET2_BILLING_FIELDS : this.SHEET1_CLEARANCE_FIELDS;
    const store = window.ICT.STORE;
    const summary = { matched: 0, skippedLocked: 0, notFound: [], changes: [] };

    incomingRows.forEach((inc) => {
      const jobId = String(inc.Job_ID || "").trim();
      if (!jobId) return;

      const target = store.shipments.find((s) => s.Job_ID === jobId);
      if (!target) {
        summary.notFound.push(jobId);
        return;
      }

      const monthKey = (target.ATA || target.Invoice_Date || "").slice(0, 7);
      if (monthKey && store.isPeriodLocked(monthKey)) {
        summary.skippedLocked++;
        return;
      }

      let updatedAny = false;
      allowedFields.forEach((field) => {
        const val = inc[field];
        if (val !== undefined && val !== null && String(val).trim() !== "") {
          if (target[field] !== val) {
            summary.changes.push({ jobId, field, before: target[field] || "-", after: val });
            target[field] = val;
            updatedAny = true;
          }
        }
      });

      if (updatedAny) summary.matched++;
    });

    if (summary.matched > 0) {
      store.saveAll();
      store.logAudit("PARTIAL_IMPORT", sheetType, `อัปเดต ${summary.matched} ชิปเมนต์จากไฟล์ชิปปิ้ง`);
    }
    return summary;
  },

  /**
   * Export JSON Audit Backup (Paired with Master Excel in SharePoint 02_Weekly_Backup)
   */
  exportJsonBackup: function () {
    const payload = {
      exportedAt: new Date().toISOString(),
      exportedByRole: window.ICT.STORE.getActiveRole(),
      department: window.ICT.CONFIG.DEPARTMENT,
      periodLocks: window.ICT.STORE.periodLocks,
      shipments: window.ICT.STORE.shipments,
      auditTrail: window.ICT.STORE.auditTrail
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    const url = URL.createObjectURL(blob);
    a.href = url;
    a.download = `ICT_Pharma_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    window.ICT.STORE.hasUnsavedChanges = false;
  }
};
