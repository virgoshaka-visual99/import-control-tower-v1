const express = require("express");
const cors = require("cors");

const app = express();
const PORT = process.env.PORT || 3001;

const allowedOrigins = (process.env.ALLOWED_ORIGINS || "*")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin || allowedOrigins.includes("*") || allowedOrigins.includes(origin)) {
        return cb(null, true);
      }
      return cb(new Error("CORS not allowed for origin: " + origin));
    }
  })
);
app.use(express.json({ limit: "2mb" }));

// In-memory store (replace with Railway PostgreSQL pool in production)
const state = {
  shipments: [],
  periodLocks: {},
  auditTrail: []
};

function logAudit(role, action, refId, detail) {
  state.auditTrail.unshift({
    timestamp: new Date().toISOString(),
    role: role || "UNKNOWN",
    action,
    refId,
    detail
  });
  state.auditTrail = state.auditTrail.slice(0, 500);
}

app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "ict-pharma-backend", time: new Date().toISOString() });
});

app.get("/api/state", (_req, res) => {
  res.json(state);
});

app.post("/api/shipments", (req, res) => {
  const { job, role } = req.body || {};
  if (!job || !job.Job_ID) {
    return res.status(400).json({ ok: false, message: "Missing job.Job_ID" });
  }
  state.shipments.unshift(job);
  logAudit(role, "ADD_JOB", job.Job_ID, `สร้างรายการใหม่ ${job.PO_No || "-"}`);
  res.status(201).json({ ok: true, job });
});

app.post("/api/shipments/:jobId/approve", (req, res) => {
  const { jobId } = req.params;
  const { role, rootCauseComment } = req.body || {};
  const target = state.shipments.find((s) => s.Job_ID === jobId);
  if (!target) {
    return res.status(404).json({ ok: false, message: "ไม่พบ Job_ID" });
  }
  if (typeof rootCauseComment === "string" && rootCauseComment.trim()) {
    target.Root_Cause_Comment = rootCauseComment.trim();
  }
  target.Payment_Status = "Approved";
  logAudit(role, "APPROVE_BILL", jobId, "อนุมัติใบวางบิลผ่าน API");
  res.json({ ok: true, job: target });
});

app.post("/api/locks/:yyyyMm", (req, res) => {
  const { yyyyMm } = req.params;
  const { role } = req.body || {};
  state.periodLocks[yyyyMm] = { lockedBy: role || "Manager", lockedAt: new Date().toISOString() };
  logAudit(role, "MONTH_END_LOCK", yyyyMm, `ปิดงวดบัญชีประจำเดือน ${yyyyMm}`);
  res.json({ ok: true, lock: state.periodLocks[yyyyMm] });
});

app.listen(PORT, () => {
  console.log(`ICT Pharma Backend listening on port ${PORT}`);
});
