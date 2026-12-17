import { db } from "../../config/db.js";
import { AppError, catchAsync } from "../../middleware/errorHandler.js";

function formatRegisteredDate(dateValue) {
  if (!dateValue) return "";
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return String(dateValue);
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export const getAdminUsers = catchAsync(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 10));
  const search = String(req.query.search || "").trim();

  const sortFieldMap = {
    username: "name",
    mobile: "mobile",
    email: "email",
    registeredOn: "created_at",
    sNo: "id",
  };
  const sortBy = sortFieldMap[req.query.sortBy] || "id";
  const sortOrder = req.query.sortOrder === "asc" ? "ASC" : "DESC";

  const where = [];
  const params = [];

  if (search) {
    where.push("(name LIKE ? OR mobile LIKE ? OR email LIKE ?)");
    const like = `%${search}%`;
    params.push(like, like, like);
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
  const offset = (page - 1) * limit;

  const [[countRows], [userRows]] = await Promise.all([
    db.query(`SELECT COUNT(*) AS total FROM users ${whereSql}`, params),
    db.query(
      `SELECT id, name, mobile, email, created_at
       FROM users ${whereSql}
       ORDER BY ${sortBy} ${sortOrder}, id DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    ),
  ]);

  const totalEntries = Number(countRows[0]?.total || 0);
  const formattedUsers = userRows.map((u, idx) => ({
    id: u.id,
    sNo: offset + idx + 1,
    username: u.name || "",
    mobile: u.mobile || "",
    email: u.email || "",
    registeredOn: formatRegisteredDate(u.created_at),
  }));

  return res.status(200).json({
    success: true,
    users: formattedUsers,
    pagination: {
      page,
      limit,
      totalEntries,
      totalPages: Math.max(1, Math.ceil(totalEntries / limit)),
    },
  });
});

export const deleteAdminUser = catchAsync(async (req, res) => {
  const [result] = await db.query("DELETE FROM users WHERE id = ?", [
    req.params.id,
  ]);
  if (result.affectedRows === 0) {
    throw new AppError("User not found", 404);
  }

  return res.status(200).json({
    success: true,
    message: "User deleted successfully",
  });
});
