import { db } from "../../config/db.js";
import { AppError, catchAsync } from "../../middleware/errorHandler.js";

function formatQuery(row, sNo) {
  return {
    id: String(row.id),
    ...(typeof sNo === "number" ? { sNo } : {}),
    fullName: row.name || "",
    email: row.email || "",
    phoneNumber: row.mobile !== null && row.mobile !== undefined ? String(row.mobile) : "",
    subject: row.subject || "",
    message: row.description || "",
    createdAt: row.created || null,
  };
}

// POST /api/queries  and  POST /api/admin/queries
export const createQuery = catchAsync(async (req, res) => {
  const body = req.body || {};

  const fullName = String(
    body.fullName ?? body.full_name ?? body.name ?? "",
  ).trim();
  const email = String(
    body.email ?? body.emailAddress ?? body.email_address ?? "",
  )
    .trim()
    .toLowerCase();
  const phoneNumber = String(
    body.phoneNumber ?? body.phone_number ?? body.phone ?? body.mobile ?? "",
  ).trim();
  const subject = String(body.subject ?? "").trim();
  const message = String(body.message ?? body.description ?? "").trim();

  if (!fullName) throw new AppError("Full name is required", 400);
  if (!email) throw new AppError("Email address is required", 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new AppError("Please provide a valid email address", 400);
  }
  if (!phoneNumber) throw new AppError("Phone number is required", 400);
  if (!message) throw new AppError("Message is required", 400);

  const [result] = await db.query(
    "INSERT INTO contactus (name, email, mobile, subject, description, created) VALUES (?, ?, ?, ?, ?, NOW())",
    [fullName, email, phoneNumber, subject, message],
  );

  const [rows] = await db.query(
    "SELECT * FROM contactus WHERE id = ? LIMIT 1",
    [result.insertId],
  );

  return res.status(201).json({
    success: true,
    message: "Query submitted successfully",
    data: formatQuery(rows[0]),
  });
});

// GET /api/admin/queries?search=&page=&limit=
export const getAdminQueries = catchAsync(async (req, res) => {
  const search = String(req.query.search || "").trim();
  const where = [];
  const params = [];

  if (search) {
    const like = `%${search}%`;
    where.push(
      "(name LIKE ? OR email LIKE ? OR CAST(mobile AS CHAR) LIKE ? OR subject LIKE ? OR description LIKE ?)",
    );
    params.push(like, like, like, like, like);
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
  const hasPagination =
    req.query.page !== undefined || req.query.limit !== undefined;
  const page = Math.max(1, parseInt(String(req.query.page || "1"), 10) || 1);
  const limit = Math.max(
    1,
    Math.min(100, parseInt(String(req.query.limit || "10"), 10) || 10),
  );
  const offset = hasPagination ? (page - 1) * limit : 0;

  const [[countRows], [rows]] = await Promise.all([
    db.query(`SELECT COUNT(*) AS total FROM contactus ${whereSql}`, params),
    hasPagination ?
      db.query(
        `SELECT * FROM contactus ${whereSql} ORDER BY id DESC LIMIT ? OFFSET ?`,
        [...params, limit, offset],
      )
    : db.query(`SELECT * FROM contactus ${whereSql} ORDER BY id DESC`, params),
  ]);

  const totalEntries = Number(countRows[0]?.total || 0);
  const formatted = rows.map((row, idx) => formatQuery(row, offset + idx + 1));

  return res.status(200).json({
    success: true,
    data: formatted,
    queries: formatted,
    pagination: {
      page: hasPagination ? page : 1,
      limit: hasPagination ? limit : totalEntries || formatted.length,
      totalEntries,
      totalPages: hasPagination ? Math.max(1, Math.ceil(totalEntries / limit)) : 1,
    },
  });
});

// DELETE /api/admin/queries/:id
export const deleteAdminQuery = catchAsync(async (req, res) => {
  const [result] = await db.query("DELETE FROM contactus WHERE id = ?", [
    req.params.id,
  ]);
  if (result.affectedRows === 0) {
    throw new AppError("Query not found", 404);
  }

  return res.status(200).json({
    success: true,
    message: "Query deleted successfully",
  });
});
