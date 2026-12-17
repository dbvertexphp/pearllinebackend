import { db } from "../../config/db.js";
import { getTodayDateStrings } from "./adminAppointmentController.js";
import { catchAsync } from "../../middleware/errorHandler.js";

// GET /api/admin/dashboard-stats
export const getAdminDashboardStats = catchAsync(async (_req, res) => {
  const { todayYmd, todayDmy4, todayDmy2, todayLabel } = getTodayDateStrings();

  const [
    [usersRes],
    [apptsRes],
    [todayRes],
    [pendingRes],
    [revisitRes],
  ] = await Promise.all([
    db.query("SELECT COUNT(*) AS cnt FROM users"),
    db.query("SELECT COUNT(*) AS cnt FROM appointment"),
    db.query(
      "SELECT COUNT(*) AS cnt FROM appointment WHERE date IN (?, ?, ?, ?)",
      [todayYmd, todayDmy4, todayDmy2, todayLabel],
    ),
    db.query(
      "SELECT COUNT(*) AS cnt FROM appointment WHERE status IN ('0', '1', 'Pending', 'pending')",
    ),
    db.query(
      `SELECT COUNT(*) AS cnt FROM appointment
       WHERE status IN ('4', '5', '6', 'Visited', 'Revisited')
          OR (next_visited_date IS NOT NULL AND next_visited_date != '')`,
    ),
  ]);

  return res.status(200).json({
    success: true,
    data: {
      users: Number(usersRes[0]?.cnt || 0),
      appointments: Number(apptsRes[0]?.cnt || 0),
      todayAppointments: Number(todayRes[0]?.cnt || 0),
      pendingAppointments: Number(pendingRes[0]?.cnt || 0),
      revisitAppointments: Number(revisitRes[0]?.cnt || 0),
    },
  });
});
