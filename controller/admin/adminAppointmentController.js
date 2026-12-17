import { db } from "../../config/db.js";
import { AppError, catchAsync } from "../../middleware/errorHandler.js";
import {
  APPOINTMENT_STATUS,
  toStatusCode,
  toStatusLabel,
} from "../../utils/appointmentStatus.js";

export function getTodayDateStrings(now = new Date()) {
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const yy = String(yyyy).slice(-2);

  const todayYmd = `${yyyy}-${mm}-${dd}`;
  const todayDmy4 = `${dd}-${mm}-${yyyy}`;
  const todayDmy2 = `${dd}-${mm}-${yy}`;
  const todayLabel = now.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  return { todayYmd, todayDmy4, todayDmy2, todayLabel };
}

export function formatDateLabel(value) {
  if (!value || !String(value).trim()) return "";
  const raw = String(value).trim();

  const ymd = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (ymd) {
    const d = new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]), 12);
    return d.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }

  const dmy2 = raw.match(/^(\d{2})-(\d{2})-(\d{2})$/);
  if (dmy2) {
    const year = Number(dmy2[3]) >= 70 ? `19${dmy2[3]}` : `20${dmy2[3]}`;
    const d = new Date(Number(year), Number(dmy2[2]) - 1, Number(dmy2[1]), 12);
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
    }
  }

  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function parseJsonOrArray(value) {
  if (!value) return [];
  if (Array.isArray(value)) {
    return value.map((v) => String(v).trim()).filter(Boolean);
  }
  const str = String(value).trim();
  if (!str) return [];
  if (str.startsWith("[")) {
    try {
      const parsed = JSON.parse(str);
      if (Array.isArray(parsed)) {
        return parsed.map((v) => String(v).trim()).filter(Boolean);
      }
    } catch {
      // fallback
    }
  }
  return str
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function normalizeImagePath(rawPath, folder = "appointments") {
  const s = String(rawPath || "").trim();
  if (!s) return "";
  if (s.startsWith("/") || /^https?:\/\//.test(s)) return s;
  return `/uploads/${folder}/${s}`;
}

export async function loadRelatedAppointmentData(appointmentIds) {
  const photosMap = new Map();
  const prescriptionsMap = new Map();
  const nextVisitedMap = new Map();

  if (!appointmentIds || appointmentIds.length === 0) {
    return { photosMap, prescriptionsMap, nextVisitedMap };
  }

  const placeholders = appointmentIds.map(() => "?").join(",");

  const [[imgRows], [prescRows], [nvRows]] = await Promise.all([
    db.query(
      `SELECT appointment_id, images FROM appointment_images WHERE appointment_id IN (${placeholders})`,
      appointmentIds,
    ),
    db.query(
      `SELECT appointment_id, medicine, dose, time FROM prescription WHERE appointment_id IN (${placeholders}) ORDER BY id ASC`,
      appointmentIds,
    ),
    db.query(
      `SELECT nv.*, ts.time_slot AS slot_label
       FROM next_visited nv
       LEFT JOIN time_slot ts ON ts.id = nv.time_slot_id
       WHERE nv.appointment_id IN (${placeholders})
       ORDER BY nv.id DESC`,
      appointmentIds,
    ),
  ]);

  for (const row of imgRows) {
    const list = photosMap.get(row.appointment_id) || [];
    const parsed = parseJsonOrArray(row.images);
    for (const img of parsed) {
      const url = normalizeImagePath(img, "appointments");
      if (url) list.push(url);
    }
    photosMap.set(row.appointment_id, list);
  }

  for (const row of prescRows) {
    const list = prescriptionsMap.get(row.appointment_id) || [];
    list.push({
      medicineName: row.medicine || "",
      medicineDose: row.dose || "",
      medicineTime: row.time || "Mor",
    });
    prescriptionsMap.set(row.appointment_id, list);
  }

  for (const row of nvRows) {
    if (!nextVisitedMap.has(row.appointment_id)) {
      const files = parseJsonOrArray(row.file).map((f) =>
        normalizeImagePath(f, "prescriptions"),
      );
      nextVisitedMap.set(row.appointment_id, {
        date: row.date || "",
        time: row.slot_label || (row.time_slot_id ? String(row.time_slot_id) : ""),
        time_slot_id: row.time_slot_id || null,
        remark: row.remark || "",
        files,
      });
    }
  }

  return { photosMap, prescriptionsMap, nextVisitedMap };
}

export function formatAppointmentRow(row, slotMap, related) {
  const id = row.id;
  const code = `#${String(id).padStart(5, "0")}`;
  const slotLabel =
    row.slot_label ||
    slotMap.get(String(row.time_slot_id)) ||
    (row.time_slot_id ? `Slot #${row.time_slot_id}` : "");

  const nv = related.nextVisitedMap.get(id);
  const nextDate = nv?.date || row.next_visited_date || "";
  const nextTimeRaw = nv?.time || row.next_visited_time || "";
  const nextTime =
    slotMap.get(String(nextTimeRaw)) || String(nextTimeRaw || "");

  const nextDateLabel = nextDate ? formatDateLabel(nextDate) : "";
  const nextVisit =
    nextDateLabel && nextTime ? `${nextDateLabel} | ${nextTime}`
    : nextDateLabel || nextTime || "";

  const dateLabel = formatDateLabel(row.date);
  const dateTime =
    dateLabel && slotLabel ? `${dateLabel} | ${slotLabel}`
    : dateLabel || slotLabel || "";

  return {
    id,
    bookingNumber: id,
    mysqlId: id,
    user_id: row.user_id,
    code,
    appointmentCode: code,
    patientName: row.user_name || `User #${row.user_id}`,
    phoneNumber: row.user_mobile || "",
    email: row.user_email || "",
    date: row.date || "",
    dateLabel,
    timeSlot: slotLabel,
    time_slot_id: row.time_slot_id || "",
    dateTime,
    problem: (row.description || "").trim(),
    description: row.description || "",
    photos: related.photosMap.get(id) || [],
    prescriptions: related.prescriptionsMap.get(id) || [],
    remark: nv?.remark || "",
    prescriptionFiles: nv?.files || [],
    status: toStatusLabel(row.status),
    statusCode: toStatusCode(row.status),
    rawStatus: row.status ?? "0",
    nextVisit,
    next_visited_date: nextDate,
    next_visited_time: nextTime,
    image_id: row.image_id ?? null,
    thank_you_sent: row.thank_you_sent ?? 0,
  };
}

// GET /api/admin/appointments?search=&status=
export const getAppointments = catchAsync(async (req, res) => {
  const { search = "", status = "" } = req.query;
  const where = [];
  const params = [];

  if (status && String(status).toLowerCase() !== "all") {
    const clean = String(status).trim().toLowerCase();
    if (clean === "pending" || clean === "0" || clean === "1") {
      where.push("a.status IN ('0', '1', 'Pending', 'pending')");
    } else if (clean === "reschedule" || clean === "2") {
      where.push("a.status IN ('2', 'Reschedule', 'reschedule')");
    } else if (clean === "accepted" || clean === "3") {
      where.push("a.status IN ('3', 'Accepted', 'accepted')");
    } else if (clean === "visited" || clean === "4" || clean === "6") {
      where.push("a.status IN ('4', '6', 'Visited', 'visited')");
    } else if (clean === "revisited" || clean === "5") {
      where.push("a.status IN ('5', 'Revisited', 'revisited')");
    } else {
      where.push("a.status = ?");
      params.push(String(status).trim());
    }
  }

  if (search && String(search).trim()) {
    const q = String(search).trim();
    const like = `%${q}%`;
    where.push(
      `(CAST(a.id AS CHAR) LIKE ? OR u.name LIKE ? OR u.mobile LIKE ? OR u.email LIKE ? OR a.date LIKE ? OR a.description LIKE ? OR ts.time_slot LIKE ?)`,
    );
    params.push(like, like, like, like, like, like, like);
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";

  const [[slotRows], [rows]] = await Promise.all([
    db.query("SELECT id, time_slot FROM time_slot"),
    db.query(
      `SELECT a.*, u.name AS user_name, u.mobile AS user_mobile, u.email AS user_email, ts.time_slot AS slot_label
       FROM appointment a
       LEFT JOIN users u ON u.id = a.user_id
       LEFT JOIN time_slot ts ON CAST(ts.id AS CHAR) = a.time_slot_id
       ${whereSql}
       ORDER BY a.id DESC`,
      params,
    ),
  ]);

  const slotMap = new Map(slotRows.map((s) => [String(s.id), s.time_slot]));
  const ids = rows.map((r) => r.id);
  const related = await loadRelatedAppointmentData(ids);

  const formatted = rows.map((r) => formatAppointmentRow(r, slotMap, related));

  return res.status(200).json({
    success: true,
    data: formatted,
  });
});

// PATCH /api/admin/appointments/:id/status
export const updateAppointmentStatus = catchAsync(async (req, res) => {
  const { id } = req.params;
  const { status } = req.body || {};

  if (status === undefined || status === null || String(status).trim() === "") {
    throw new AppError("Status is required", 400);
  }

  const nextCode = toStatusCode(status);
  const [result] = await db.query(
    "UPDATE appointment SET status = ? WHERE id = ?",
    [nextCode, id],
  );

  if (result.affectedRows === 0) {
    throw new AppError("Appointment not found", 404);
  }

  return res.status(200).json({
    success: true,
    message: "Appointment status updated",
    data: {
      id: Number(id),
      statusCode: nextCode,
      status: toStatusLabel(nextCode),
    },
  });
});

// POST /api/appointments  and  POST /api/admin/appointments
export const bookAppointment = catchAsync(async (req, res) => {
  const body = req.body || {};

  const patientName = String(
    body.patientName ?? body.patient_name ?? body.name ?? "",
  ).trim();
  const phoneNumber = String(
    body.phoneNumber ?? body.phone_number ?? body.phone ?? body.mobile ?? "",
  ).trim();
  const email = String(body.email ?? "").trim().toLowerCase();
  const date = String(body.date ?? "").trim();
  let timeSlot = String(body.timeSlot ?? body.time_slot ?? "").trim();
  let time_slot_id = String(body.time_slot_id ?? body.slotId ?? "").trim();

  if (!patientName) {
    throw new AppError("Patient name is required", 400);
  }
  if (!phoneNumber) {
    throw new AppError("Phone number is required", 400);
  }
  if (!date) {
    throw new AppError("Appointment date is required", 400);
  }
  if (!timeSlot && !time_slot_id) {
    throw new AppError("Time slot is required", 400);
  }

  // Resolve slot from time_slot table
  if (time_slot_id && !timeSlot) {
    const [sRows] = await db.query(
      "SELECT id, time_slot FROM time_slot WHERE id = ? LIMIT 1",
      [time_slot_id],
    );
    if (sRows[0]) timeSlot = sRows[0].time_slot;
  } else if (timeSlot && !time_slot_id) {
    const [sRows] = await db.query(
      "SELECT id, time_slot FROM time_slot WHERE time_slot = ? LIMIT 1",
      [timeSlot],
    );
    if (sRows[0]) time_slot_id = String(sRows[0].id);
  }

  const description = String(body.description ?? body.problem ?? "").trim();

  // Find or create user in `users` table so user_id links cleanly
  let userId =
    body.user_id !== undefined && body.user_id !== "" ?
      Number(body.user_id)
    : null;

  if (!userId || Number.isNaN(userId)) {
    const [existingUsers] = await db.query(
      "SELECT id FROM users WHERE (email IS NOT NULL AND email != '' AND LOWER(email) = ?) OR (mobile IS NOT NULL AND mobile != '' AND mobile = ?) LIMIT 1",
      [email || "__none__", phoneNumber || "__none__"],
    );
    if (existingUsers[0]) {
      userId = existingUsers[0].id;
    } else {
      const [userRes] = await db.query(
        "INSERT INTO users (name, email, mobile, address, login_type, created_at, updated_at) VALUES (?, ?, ?, '', '1', NOW(), NOW())",
        [patientName, email || null, phoneNumber],
      );
      userId = userRes.insertId;
    }
  }

  const [apptRes] = await db.query(
    `INSERT INTO appointment (user_id, date, time_slot_id, description, status, next_visited_date, next_visited_time, image_id, thank_you_sent)
     VALUES (?, ?, ?, ?, '0', '', '', NULL, 0)`,
    [userId, date, time_slot_id || timeSlot, description],
  );

  const appointmentId = apptRes.insertId;
  const code = `#${String(appointmentId).padStart(5, "0")}`;

  // Save uploaded photos to appointment_images
  const uploadedPhotos = Array.isArray(req.files) ?
    req.files.map((file) => `/uploads/appointments/${file.filename}`)
  : [];
  const bodyPhotos = parseJsonOrArray(body.photos);
  const photos = uploadedPhotos.length > 0 ? uploadedPhotos : bodyPhotos;

  for (const photo of photos) {
    await db.query(
      "INSERT INTO appointment_images (appointment_id, images) VALUES (?, ?)",
      [appointmentId, photo],
    );
  }

  const { todayYmd } = getTodayDateStrings();
  const isToday = date === todayYmd;

  return res.status(201).json({
    success: true,
    message: "Appointment booked successfully",
    data: {
      id: appointmentId,
      bookingNumber: appointmentId,
      code,
      appointmentCode: code,
      user_id: userId,
      patientName,
      phoneNumber,
      email,
      date,
      dateLabel: formatDateLabel(date),
      timeSlot,
      time_slot_id,
      problem: description,
      description,
      photos,
      statusCode: APPOINTMENT_STATUS.PENDING,
      status: "Pending",
      isToday,
      section: isToday ? "today-appointment" : "appointments",
    },
  });
});
