import { db } from "../../config/db.js";
import {
  formatAppointmentRow,
  loadRelatedAppointmentData,
} from "./adminAppointmentController.js";
import { catchAsync } from "../../middleware/errorHandler.js";

// GET /api/admin/revisit-appointments?search=&page=1&limit=10
export const getAdminRevisitAppointments = catchAsync(async (req, res) => {
  const search = String(req.query.search || "").trim();
  const page = Math.max(1, parseInt(String(req.query.page || "1"), 10) || 1);
  const limit = Math.max(1, parseInt(String(req.query.limit || "10"), 10) || 10);

  const where = [
    "(a.status IN ('4', '5', '6', 'Visited', 'Revisited') OR (a.next_visited_date IS NOT NULL AND a.next_visited_date != ''))",
  ];
  const params = [];

  if (search) {
    const like = `%${search}%`;
    where.push(
      "(CAST(a.id AS CHAR) LIKE ? OR u.name LIKE ? OR u.mobile LIKE ? OR a.description LIKE ? OR a.date LIKE ? OR ts.time_slot LIKE ?)",
    );
    params.push(like, like, like, like, like, like);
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
