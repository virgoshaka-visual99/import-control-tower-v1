/**
 * 05_ui_portal_log.js — Welcome Portal (5 Central Roles) & Master Log Renderer
 */
window.ICT = window.ICT || {};

window.ICT.UI_LOG = {
  activeModeFilter: "ALL",

  renderPortalButtons: function () {
    const container = document.getElementById("role-buttons-container");
    if (!container) return;
    const roles = window.ICT.CONFIG.ROLES;
    container.innerHTML = Object.keys(roles)
      .filter((k) => k !== "Executive Preview")
      .map((key) => {
        const r = roles[key];
        return `
          <button class="btn-outline" style="width:100%;margin-bottom:8px;" onclick="window.ICT.UI_LOG.enterRole('${key}')">
            <div style="font-weight:700;color:#0F1E36;">${r.label}</div>
            <div style="font-size:12px;color:#6B7280;">${r.desc}</div>
          </button>`;
      })
      .join("");
  },

  enterRole: function (roleKey) {
    window.ICT.STORE.setActiveRole(roleKey);
    document.getElementById("welcome-portal").classList.add("hidden");
    document.getElementById("main-workspace").classList.remove("hidden");
    document.getElementById("active-role-badge").textContent = roleKey;

    const perm = window.ICT.CONFIG.ROLES[roleKey];
    document.querySelectorAll(".edit-only").forEach((el) => {
      el.classList.toggle("hidden", !perm.canEdit);
    });

    this.renderMasterTable();
    window.ICT.UI_DASH.renderSummary();
  },

  switchRole: function () {
    document.getElementById("main-workspace").classList.add("hidden");
    document.getElementById("welcome-portal").classList.remove("hidden");
  },

  setModeFilter: function (mode) {
    this.activeModeFilter = mode;
    document.querySelectorAll("#mode-filter-group button").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-mode") === mode);
    });
    this.renderMasterTable();
    window.ICT.UI_DASH.renderSummary();
  },

  populateSelect: function (elId, items) {
    const el = document.getElementById(elId);
    if (!el) return;
    el.innerHTML = items.map((v) => `<option value="${v}">${v}</option>`).join("");
  },

  openAddJobModal: function () {
    const dd = window.ICT.CONFIG.DROPDOWNS;
    this.populateSelect("f-product-group", dd.Product_Group);
    this.populateSelect("f-permit", dd.Import_Permit);
    this.populateSelect("f-priv", dd.Privilege_Form);
    this.populateSelect("f-mode", dd.Transport_Mode);
    this.populateSelect("f-shipping", dd.Shipping);
    this.populateSelect("f-delivery", dd.DELIVERY_PLAN);

    const skuSelect = document.getElementById("f-sku-preset");
    if (skuSelect) {
      skuSelect.innerHTML =
        `<option value="">-- เลือก SKU ตัวอย่างเพื่อกรอกอัตโนมัติ --</option>` +
        window.ICT.STORE.MASTER_CATALOG.map(
          (m) => `<option value="${m.skuCode}">${m.skuCode} — ${m.vendorName}</option>`
        ).join("");
    }
    const invDate = document.getElementById("f-inv-date");
    if (invDate && !invDate.value) {
      invDate.value = window.ICT.RULES.formatLocalIso(new Date());
    }
    document.getElementById("add-job-modal").classList.remove("hidden");
  },

  closeAddJobModal: function () {
    document.getElementById("add-job-modal").classList.add("hidden");
  },

  applyMasterPreset: function (skuCode) {
    const item = window.ICT.STORE.MASTER_CATALOG.find((m) => m.skuCode === skuCode);
    if (!item) return;
    document.getElementById("f-vendor").value = item.vendorName;
    document.getElementById("f-product-group").value = item.productGroup;
    document.getElementById("f-hs").value = item.hsCode;
    document.getElementById("f-mfn").value = item.mfnImportRatePct;
    document.getElementById("f-permit").value = item.importPermit;
    document.getElementById("f-priv").value = item.defaultPrivilege;
  },

  submitAddJob: function (e) {
    e.preventDefault();
    const res = window.ICT.STORE.addShipment({
      PO_No: document.getElementById("f-po").value.trim(),
      Invoice_No: document.getElementById("f-inv").value.trim(),
      Invoice_Date: document.getElementById("f-inv-date").value,
      Vendor_Name: document.getElementById("f-vendor").value.trim(),
      Product_Group: document.getElementById("f-product-group").value,
      HS_Code: document.getElementById("f-hs").value.trim(),
      MFN_Import_Rate_Pct: Number(document.getElementById("f-mfn").value) || 0,
      Import_Permit: document.getElementById("f-permit").value,
      Privilege_Form: document.getElementById("f-priv").value,
      Transport_Mode: document.getElementById("f-mode").value,
      Shipping: document.getElementById("f-shipping").value,
      DELIVERY_PLAN: document.getElementById("f-delivery").value,
      Handle_By: window.ICT.STORE.getActiveRole() || "Admin",
      Manual_FX_Rate: Number(document.getElementById("f-fx").value) || 0,
      Invoice_Amount_FCY: Number(document.getElementById("f-fcy").value) || 0
    });
    if (!res.ok) {
      alert(res.message);
      return;
    }
    document.getElementById("add-job-form").reset();
    this.closeAddJobModal();
    this.renderMasterTable();
    window.ICT.UI_DASH.renderSummary();
  },

  handleApproveBill: function (jobId) {
    const row = window.ICT.STORE.shipments.find((s) => s.Job_ID === jobId);
    if (!row) return;
    const refMonth = (row.Billing_Submission_Date || row.ATA || row.Invoice_Date || "").slice(0, 7);
    const monthlySummary = window.ICT.RULES.evaluateMonthlyStorage(window.ICT.STORE.shipments, refMonth);

    let rootCause = row.Root_Cause_Comment || "";
    if (monthlySummary.level === "CRITICAL_LOCK" && !rootCause.trim()) {
      rootCause = prompt("ค่า Storage สะสมเกิน ฿45,000 กรุณาระบุเหตุผลความล่าช้า (Root Cause):") || "";
      if (!rootCause.trim()) return;
    }

    const res = window.ICT.STORE.approveBill(jobId, rootCause);
    if (!res.ok) {
      alert(res.message);
      return;
    }
    this.renderMasterTable();
    window.ICT.UI_DASH.renderSummary();
  },

  renderMasterTable: function () {
    const tbody = document.getElementById("master-log-tbody");
    if (!tbody) return;

    const activeRole = window.ICT.STORE.getActiveRole();
    const perm = window.ICT.CONFIG.ROLES[activeRole] || {};
    const rows = window.ICT.STORE.shipments.filter((s) =>
      this.activeModeFilter === "ALL" ? true : s.Transport_Mode === this.activeModeFilter
    );

    tbody.innerHTML = rows
      .map((row) => {
        const ev = window.ICT.RULES.evaluateShipment(row);
        const slaBadge =
          ev.slaStatus === "On-Time"
            ? `<span class="badge-green">${ev.slaStatus} (${ev.clearanceDays}d)</span>`
            : `<span class="badge-red">${ev.slaStatus} (${ev.clearanceDays ?? "-"}d)</span>`;
        const ftaBadge = ev.hasFtaError
          ? `<span class="badge-red">FTA Error (${row.Privilege_Form_Used})</span>`
          : `<span class="badge-green">${row.Privilege_Form}</span>`;
        const storageWarn = ev.isSingleStorageHigh
          ? ` <span class="badge-amber" title="เกิน ฿5,000/ชิปเมนต์">High</span>`
          : "";
        const actionCell = perm.canEdit
          ? row.Payment_Status === "Approved"
            ? `<td style="padding:10px;"><span class="badge-green">Approved</span></td>`
            : `<td style="padding:10px;"><button class="btn-outline" style="padding:4px 8px;font-size:12px;" onclick="window.ICT.UI_LOG.handleApproveBill('${row.Job_ID}')">Approve Bill</button></td>`
          : "";

        return `
          <tr style="border-bottom:1px solid #DDD3BA;">
            <td style="padding:10px;font-weight:700;">${row.Job_ID}</td>
            <td style="padding:10px;">${row.PO_No}<br><small style="color:#6B7280;">${row.Invoice_No}</small></td>
            <td style="padding:10px;">${row.Transport_Mode} / ${row.Shipping}</td>
            <td style="padding:10px;">${row.DELIVERY_PLAN}</td>
            <td style="padding:10px;">${ftaBadge}</td>
            <td style="padding:10px;">${slaBadge}</td>
            <td style="padding:10px;text-align:right;">฿${Number(row.Storage_THB || 0).toLocaleString()}${storageWarn}</td>
            <td style="padding:10px;">${row.Payment_Status}</td>
            ${actionCell}
          </tr>`;
      })
      .join("");
  }
};
