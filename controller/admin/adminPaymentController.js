import { db } from "../../config/db.js";
import { catchAsync } from "../../middleware/errorHandler.js";

function formatCreatedDate(dateVal) {
  if (!dateVal) return "";
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return String(dateVal);
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

// GET /api/admin/payments?search=&page=1&limit=10
export const getAdminPayments = catchAsync(async (req, res) => {
  const search = String(req.query.search || "").trim();
  const page = Math.max(1, parseInt(String(req.query.page || "1"), 10) || 1);
  const limit = Math.max(1, parseInt(String(req.query.limit || "10"), 10) || 10);

  const where = [];
  const params = [];

  if (search) {
    const like = `%${search}%`;
    where.push(
      "(u.name LIKE ? OR p.razarpay_payment_id LIKE ? OR p.amount LIKE ?)",
    );
    params.push(like, like, like);
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
  const offset = (page - 1) * limit;

  const [[countRows], [rows]] = await Promise.all([
    db.query(
      `SELECT COUNT(*) AS total FROM payment p LEFT JOIN users u ON CAST(u.id AS CHAR) = p.user_id ${whereSql}`,
      params,
    ),
    db.query(
      `SELECT p.id, p.user_id, p.razarpay_payment_id, p.amount, p.created, u.name AS user_name
       FROM payment p
       LEFT JOIN users u ON CAST(u.id AS CHAR) = p.user_id
       ${whereSql}
       ORDER BY p.id DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    ),
  ]);

  const total = Number(countRows[0]?.total || 0);
  const data = rows.map((row, idx) => ({
    id: String(row.id),
    sNo: offset + idx + 1,
    patientName: row.user_name || (row.user_id ? `User #${row.user_id}` : ""),
    amount: row.amount ?? 0,
    paymentId: row.razarpay_payment_id || "",
    created: formatCreatedDate(row.created),
  }));

  return res.status(200).json({
    success: true,
    data,
    payments: data,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
});
