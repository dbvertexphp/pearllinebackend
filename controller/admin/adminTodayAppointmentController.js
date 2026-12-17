import { db } from "../../config/db.js";
import {
  formatAppointmentRow,
  formatDateLabel,
  getTodayDateStrings,
  loadRelatedAppointmentData,
} from "./adminAppointmentController.js";
import { AppError, catchAsync } from "../../middleware/errorHandler.js";
import {
  APPOINTMENT_STATUS,
  toStatusCode,
  toStatusLabel,
} from "../../utils/appointmentStatus.js";

// GET /api/admin/today-appointments?search=&page=1&limit=10
export const getAdminTodayAppointments = catchAsync(async (req, res) => {
  const search = String(req.query.search || "").trim();
  const page = Math.max(1, parseInt(String(req.query.page || "1"), 10) || 1);
  const limit = Math.max(1, parseInt(String(req.query.limit || "10"), 10) || 10);

  const { todayYmd, todayDmy4, todayDmy2, todayLabel } = getTodayDateStrings();

  const where = ["a.date IN (?, ?, ?, ?)"];
  const params = [todayYmd, todayDmy4, todayDmy2, todayLabel];

  if (search) {
    const like = `%${search}%`;
    where.push(
      "(CAST(a.id AS CHAR) LIKE ? OR u.name LIKE ? OR u.mobile LIKE ? OR a.description LIKE ? OR ts.time_slot LIKE ?)",
    );
    params.push(like, like, like, like, like);
  }

  const whereSql = `WHERE ${where.join(" AND ")}`;
  const offset = (page - 1) * limit;

  const [[slotRows], [countRows], [rows]] = await Promise.all([
    db.query("SELECT id, time_slot FROM time_slot"),
    db.query(
      `SELECT COUNT(*) AS total
       FROM appointment a
       LEFT JOIN users u ON u.id = a.user_id
       LEFT JOIN time_slot ts ON CAST(ts.id AS CHAR) = a.time_slot_id
       ${whereSql}`,
      params,
    ),
    db.query(
      `SELECT a.*, u.name AS user_name, u.mobile AS user_mobile, u.email AS user_email, ts.time_slot AS slot_label
       FROM appointment a
       LEFT JOIN users u ON u.id = a.user_id
       LEFT JOIN time_slot ts ON CAST(ts.id AS CHAR) = a.time_slot_id
       ${whereSql}
       ORDER BY a.id DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    ),
  ]);

  const total = Number(countRows[0]?.total || 0);
  const slotMap = new Map(slotRows.map((s) => [String(s.id), s.time_slot]));
  const related = await loadRelatedAppointmentData(rows.map((r) => r.id));
  const data = rows.map((r) => formatAppointmentRow(r, slotMap, related));

  return res.status(200).json({
    success: true,
    date: todayLabel,
    data,
    appointments: data,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
});

// PUT /api/admin/today-appointments/:id/status
export const updateTodayAppointmentStatus = catchAsync(async (req, res) => {
  const cleanStatus = String(req.body?.status || "").trim();
  if (!cleanStatus) {
    throw new AppError("Status is required", 400);
  }

  const statusCode = toStatusCode(cleanStatus);
  const [result] = await db.query(
    "UPDATE appointment SET status = ? WHERE id = ?",
    [statusCode, req.params.id],
  );

  if (result.affectedRows === 0) {
    throw new AppError("Appointment not found", 404);
  }

  return res.status(200).json({
    success: true,
    message: "Appointment status updated",
    data: {
      id: String(req.params.id),
      statusCode,
      status: toStatusLabel(statusCode),
    },
  });
});

// PUT /api/admin/today-appointments/:id
export const updateTodayAppointmentDetails = catchAsync(async (req, res) => {
  const body = req.body || {};
  const updates = [];
  const params = [];

  if (body.date !== undefined && String(body.date).trim() !== "") {
    updates.push("date = ?");
    params.push(String(body.date).trim());
  }

  if (body.timeSlot !== undefined && String(body.timeSlot).trim() !== "") {
    const cleanSlot = String(body.timeSlot).trim();
    const [slotRows] = await db.query(
      "SELECT id FROM time_slot WHERE time_slot = ? OR CAST(id AS CHAR) = ? LIMIT 1",
      [cleanSlot, cleanSlot],
    );
    updates.push("time_slot_id = ?");
    params.push(slotRows[0] ? String(slotRows[0].id) : cleanSlot);
  }

  if (body.problem !== undefined) {
    updates.push("description = ?");
    params.push(String(body.problem).trim());
  }

  if (body.status !== undefined && String(body.status).trim() !== "") {
    updates.push("status = ?");
    params.push(toStatusCode(body.status));
  }

  if (updates.length === 0) {
    throw new AppError("No fields to update", 400);
  }

  params.push(req.params.id);
  const [result] = await db.query(
    `UPDATE appointment SET ${updates.join(", ")} WHERE id = ?`,
    params,
  );

  if (result.affectedRows === 0) {
    throw new AppError("Appointment not found", 404);
  }

  const [[slotRows], [rows]] = await Promise.all([
    db.query("SELECT id, time_slot FROM time_slot"),
    db.query(
      `SELECT a.*, u.name AS user_name, u.mobile AS user_mobile, u.email AS user_email, ts.time_slot AS slot_label
       FROM appointment a
       LEFT JOIN users u ON u.id = a.user_id
       LEFT JOIN time_slot ts ON CAST(ts.id AS CHAR) = a.time_slot_id
       WHERE a.id = ? LIMIT 1`,
      [req.params.id],
    ),
  ]);

  const slotMap = new Map(slotRows.map((s) => [String(s.id), s.time_slot]));
  const related = await loadRelatedAppointmentData([rows[0].id]);

  return res.status(200).json({
    success: true,
    message: "Appointment details updated successfully",
    data: formatAppointmentRow(rows[0], slotMap, related),
  });
});

// POST /api/admin/today-appointments/:id/prescription
export const addTodayAppointmentPrescription = catchAsync(async (req, res) => {
  const appointmentId = req.params.id;
  const body = req.body || {};

  const [apptRows] = await db.query(
    "SELECT * FROM appointment WHERE id = ? LIMIT 1",
    [appointmentId],
  );
  const existing = apptRows[0];
  if (!existing) {
    throw new AppError("Appointment not found", 404);
  }

  // Block overwriting if next visit is already submitted
  const [existingNv] = await db.query(
    "SELECT id FROM next_visited WHERE appointment_id = ? LIMIT 1",
    [appointmentId],
  );
  if (
    existingNv.length > 0 ||
    (existing.next_visited_date && String(existing.next_visited_date).trim() !== "")
  ) {
    throw new AppError(
      "Next visit already submitted for this appointment. First Delete than update!",
      400,
    );
  }

  const nextVisitedDate = String(
    body.nextVisitedDate ?? body.next_visited_date ?? "",
  ).trim();
  const nextVisitedTime = String(
    body.nextVisitedTime ?? body.next_visited_time ?? "",
  ).trim();
  const remark = String(body.remark ?? "").trim();

  if (nextVisitedDate) {
    const { todayYmd } = getTodayDateStrings();
    if (nextVisitedDate <= todayYmd) {
      throw new AppError(
        "Next visited date cannot be today or a past date. Please select a future date.",
        400,
      );
    }
  }

  let medicines = [];
  if (Array.isArray(body.medicines)) {
    medicines = body.medicines;
  } else if (typeof body.medicines === "string" && body.medicines.trim()) {
    try {
      const parsed = JSON.parse(body.medicines);
      if (Array.isArray(parsed)) medicines = parsed;
    } catch {
      medicines = [];
    }
  }

  const cleanMedicines = medicines
    .map((m) => ({
      medicineName: String(m.medicineName || "").trim(),
      medicineDose: String(m.medicineDose || "").trim(),
      medicineTime: String(m.medicineTime || "Mor").trim(),
    }))
    .filter((m) => m.medicineName || m.medicineDose);

  if (cleanMedicines.length > 0) {
    await db.query("DELETE FROM prescription WHERE appointment_id = ?", [
      appointmentId,
    ]);
    for (const m of cleanMedicines) {
      await db.query(
        "INSERT INTO prescription (appointment_id, medicine, dose, time) VALUES (?, ?, ?, ?)",
        [appointmentId, m.medicineName, m.medicineDose, m.medicineTime],
      );
    }
  }

  // Resolve slot id for nextVisitedTime
  let nextSlotId = 0;
  if (nextVisitedTime) {
    const [slotRows] = await db.query(
      "SELECT id FROM time_slot WHERE time_slot = ? OR CAST(id AS CHAR) = ? LIMIT 1",
      [nextVisitedTime, nextVisitedTime],
    );
    if (slotRows[0]) nextSlotId = slotRows[0].id;
  }

  const uploadedFiles = Array.isArray(req.files) ?
    req.files.map((file) => `/uploads/prescriptions/${file.filename}`)
  : [];

  if (nextVisitedDate || nextVisitedTime || remark || uploadedFiles.length > 0) {
    await db.query(
      "INSERT INTO next_visited (appointment_id, date, time_slot_id, file, remark, created) VALUES (?, ?, ?, ?, ?, NOW())",
      [
        appointmentId,
        nextVisitedDate,
        nextSlotId,
        JSON.stringify(uploadedFiles),
        remark,
      ],
    );
  }

  // First visit -> status "4" (Visited), Repeat visit -> status "5" (Revisited)
  const currentCode = toStatusCode(existing.status);
  const nextStatus =
    currentCode === APPOINTMENT_STATUS.VISITED ||
    currentCode === APPOINTMENT_STATUS.REVISITED ?
      APPOINTMENT_STATUS.REVISITED
    : APPOINTMENT_STATUS.VISITED;

  await db.query(
    "UPDATE appointment SET status = ?, next_visited_date = ?, next_visited_time = ? WHERE id = ?",
    [
      nextStatus,
      nextVisitedDate,
      nextSlotId ? String(nextSlotId) : nextVisitedTime,
      appointmentId,
    ],
  );

  const nextDateLabel = nextVisitedDate ? formatDateLabel(nextVisitedDate) : "";
  const nextVisit =
    nextDateLabel && nextVisitedTime ? `${nextDateLabel} | ${nextVisitedTime}`
    : nextDateLabel || nextVisitedTime || "";

  return res.status(200).json({
    success: true,
    message: "Prescription saved successfully",
    data: {
      id: String(appointmentId),
      statusCode: nextStatus,
      status: toStatusLabel(nextStatus),
      prescriptions: cleanMedicines,
      next_visited_date: nextVisitedDate,
      next_visited_time: nextVisitedTime,
      nextVisit,
      remark,
      prescriptionFiles: uploadedFiles,
    },
  });
});

// DELETE /api/admin/today-appointments/:id/next-visit
export const deleteAppointmentNextVisit = catchAsync(async (req, res) => {
  const appointmentId = req.params.id;
  const [apptRows] = await db.query(
    "SELECT id, status FROM appointment WHERE id = ? LIMIT 1",
    [appointmentId],
  );
  if (!apptRows[0]) {
    throw new AppError("Appointment not found", 404);
  }

  await db.query("DELETE FROM next_visited WHERE appointment_id = ?", [
    appointmentId,
  ]);
  await db.query(
    "UPDATE appointment SET next_visited_date = '', next_visited_time = '' WHERE id = ?",
    [appointmentId],
  );

  return res.status(200).json({
    success: true,
    message: "Next visit deleted successfully",
    data: {
      id: String(appointmentId),
      statusCode: toStatusCode(apptRows[0].status),
      status: toStatusLabel(apptRows[0].status),
      next_visited_date: "",
      next_visited_time: "",
      nextVisit: "",
      remark: "",
      prescriptionFiles: [],
    },
  });
});
