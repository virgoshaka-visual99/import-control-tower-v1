/**
 * 06_ui_dashboard.js — Executive SQCD Cards, Storage Watch & Presentation Mode
 */
window.ICT = window.ICT || {};

window.ICT.UI_DASH = {
  renderSummary: function () {
    const all = window.ICT.STORE.shipments;
    const mode = window.ICT.UI_LOG.activeModeFilter;
    const rows = all.filter((s) => (mode === "ALL" ? true : s.Transport_Mode === mode));

    const ftaErrors = rows.filter((r) => window.ICT.RULES.evaluateShipment(r).hasFtaError).length;
    const latestMonth = rows
      .map((r) => (r.Billing_Submission_Date || r.ATA || r.Invoice_Date || "").slice(0, 7))
      .filter(Boolean)
      .sort()
      .pop() || window.ICT.RULES.formatLocalIso(new Date()).slice(0, 7);
    const monthly = window.ICT.RULES.evaluateMonthlyStorage(rows, latestMonth);

    const elTotal = document.getElementById("kpi-total-shipments");
    const elFta = document.getElementById("kpi-fta-errors");
    const elStorage = document.getElementById("kpi-storage-total");

    if (elTotal) elTotal.textContent = rows.length;
    if (elFta) elFta.textContent = ftaErrors === 0 ? "0% Error" : `${ftaErrors} Case(s)`;
    if (elStorage) {
      elStorage.textContent = `฿${monthly.totalStorage.toLocaleString()} / ฿${monthly.cap.toLocaleString()} (${latestMonth})`;
      elStorage.style.color =
        monthly.level === "CRITICAL_LOCK"
          ? "#991B1B"
          : monthly.level === "WARNING_70PCT"
          ? "#92400E"
          : "#166534";
    }
  },

  togglePresentationMode: function () {
    document.body.classList.toggle("presentation-mode");
  }
};
