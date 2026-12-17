import { db } from "../../config/db.js";
import { AppError, catchAsync } from "../../middleware/errorHandler.js";

function formatDateDisplay(dateStr) {
  if (!dateStr) return "";
  const raw = String(dateStr).trim();
  const ymd = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const d =
    ymd ?
      new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]), 12)
    : new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

// GET /api/admin/doctor-schedules?search=
export const getDoctorSchedules = catchAsync(async (req, res) => {
  const search = String(req.query.search || "").trim();
  const where = [];
  const params = [];

  if (search) {
    const like = `%${search}%`;
    where.push("(na.date LIKE ? OR ts.time_slot LIKE ?)");
    params.push(like, like);
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
  const [rows] = await db.query(
    `SELECT na.id, na.date, na.time_slot_id, na.status, ts.time_slot AS slot_label
     FROM not_available na
     LEFT JOIN time_slot ts ON CAST(ts.id AS CHAR) = na.time_slot_id
     ${whereSql}
     ORDER BY na.id DESC`,
    params,
  );

  const formatted = rows.map((doc, idx) => ({
    id: String(doc.id),
    sNo: idx + 1,
    date: doc.date || "",
    dateLabel: formatDateDisplay(doc.date),
    time: doc.slot_label || (doc.time_slot_id === "0" ? "ALL DAY" : doc.time_slot_id || "ALL DAY"),
    status: Number(doc.status) === 0 ? "Available" : "Not Available",
    doctorName: "",
  }));

  return res.status(200).json({
    success: true,
    data: formatted,
  });
});

// POST /api/admin/doctor-schedules
export const createDoctorSchedule = catchAsync(async (req, res) => {
  const { date, time = "ALL DAY", status = "Not Available" } = req.body || {};

  if (!date || !String(date).trim()) {
    throw new AppError("Date is required", 400);
  }

  let timeSlotId = "0";
  const cleanTime = String(time || "ALL DAY").trim();
  if (cleanTime.toUpperCase() !== "ALL DAY") {
    const [sRows] = await db.query(
      "SELECT id FROM time_slot WHERE time_slot = ? OR CAST(id AS CHAR) = ? LIMIT 1",
      [cleanTime, cleanTime],
    );
    timeSlotId = sRows[0] ? String(sRows[0].id) : cleanTime;
  }

  const statusInt =
    String(status).toLowerCase() === "available" || status === 0 ? 0 : 1;

  const [result] = await db.query(
    "INSERT INTO not_available (date, time_slot_id, status) VALUES (?, ?, ?)",
    [String(date).trim(), timeSlotId, statusInt],
  );

  return res.status(201).json({
    success: true,
    message: "Doctor schedule added successfully",
    data: {
      id: String(result.insertId),
      date: String(date).trim(),
      dateLabel: formatDateDisplay(date),
      time: cleanTime,
      status: statusInt === 0 ? "Available" : "Not Available",
    },
  });
});

// PUT /api/admin/doctor-schedules/:id
export const updateDoctorSchedule = catchAsync(async (req, res) => {
  const { date, time, status } = req.body || {};
  const updates = [];
  const params = [];

  if (date !== undefined) {
    updates.push("date = ?");
    params.push(String(date).trim());
  }
  if (time !== undefined) {
    const cleanTime = String(time || "ALL DAY").trim();
    let timeSlotId = "0";
    if (cleanTime.toUpperCase() !== "ALL DAY") {
      const [sRows] = await db.query(
        "SELECT id FROM time_slot WHERE time_slot = ? OR CAST(id AS CHAR) = ? LIMIT 1",
        [cleanTime, cleanTime],
      );
      timeSlotId = sRows[0] ? String(sRows[0].id) : cleanTime;
    }
    updates.push("time_slot_id = ?");
    params.push(timeSlotId);
  }
  if (status !== undefined) {
    const statusInt =
      String(status).toLowerCase() === "available" || status === 0 ? 0 : 1;
    updates.push("status = ?");
    params.push(statusInt);
  }

  if (updates.length > 0) {
    params.push(req.params.id);
    const [result] = await db.query(
      `UPDATE not_available SET ${updates.join(", ")} WHERE id = ?`,
      params,
    );
    if (result.affectedRows === 0) {
      throw new AppError("Schedule not found", 404);
    }
  }

  return res.status(200).json({
    success: true,
    message: "Doctor schedule updated successfully",
  });
});

// DELETE /api/admin/doctor-schedules/:id
export const deleteDoctorSchedule = catchAsync(async (req, res) => {
  const [result] = await db.query("DELETE FROM not_available WHERE id = ?", [
    req.params.id,
  ]);
  if (result.affectedRows === 0) {
    throw new AppError("Schedule not found", 404);
  }

  return res.status(200).json({
    success: true,
    message: "Doctor schedule deleted successfully",
  });
});
