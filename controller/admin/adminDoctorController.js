import { db } from "../../config/db.js";
import { AppError, catchAsync } from "../../middleware/errorHandler.js";

// GET /api/admin/doctors?search=
export const getAdminDoctors = catchAsync(async (req, res) => {
  const search = String(req.query.search || "").trim();
  const where = [];
  const params = [];

  if (search) {
    const like = `%${search}%`;
    where.push("(name LIKE ? OR email LIKE ? OR phone LIKE ? OR mpin LIKE ?)");
    params.push(like, like, like, like);
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
  const [rows] = await db.query(
    `SELECT id, name, email, phone, mpin, image, created_at FROM doctors ${whereSql} ORDER BY id ASC`,
    params,
  );

  const formatted = rows.map((doc, index) => ({
    id: String(doc.id),
    sNo: index + 1,
    name: doc.name || "",
    mobile: doc.phone || "",
    phone: doc.phone || "",
    email: doc.email || "",
    mpin: doc.mpin || "",
  }));

  return res.status(200).json({
    success: true,
    data: formatted,
    doctors: formatted,
  });
});

// POST /api/admin/doctors
export const createAdminDoctor = catchAsync(async (req, res) => {
  const name = String(req.body.name ?? req.body.doctorName ?? "").trim();
  const email = String(req.body.email ?? req.body.doctorEmail ?? "")
    .trim()
    .toLowerCase();
  const mobile = String(
    req.body.mobile ?? req.body.phone ?? req.body.doctorPhone ?? "",
  ).trim();
  const mpin = String(req.body.mpin ?? "").trim();

  if (!name || !email || !mobile || !mpin) {
    throw new AppError("Doctor name, email, phone, and MPIN are required", 400);
  }

  if (!/^\d{4}$/.test(mpin)) {
    throw new AppError("MPIN must be a 4-digit number", 400);
  }

  const [result] = await db.query(
    "INSERT INTO doctors (name, email, phone, mpin, created_at, updated_at) VALUES (?, ?, ?, ?, NOW(), NOW())",
    [name, email, mobile, mpin],
  );

  return res.status(201).json({
    success: true,
    message: "Doctor added successfully",
    data: {
      id: String(result.insertId),
      name,
      mobile,
      email,
      mpin,
    },
  });
});

// PUT /api/admin/doctors/:id
export const updateAdminDoctor = catchAsync(async (req, res) => {
  const body = req.body || {};
  const updates = [];
  const params = [];

  const rawName = body.name ?? body.doctorName;
  if (rawName !== undefined) {
    updates.push("name = ?");
    params.push(String(rawName).trim());
  }
  const rawEmail = body.email ?? body.doctorEmail;
  if (rawEmail !== undefined) {
    updates.push("email = ?");
    params.push(String(rawEmail).trim().toLowerCase());
  }
  const rawPhone = body.mobile ?? body.phone ?? body.doctorPhone;
  if (rawPhone !== undefined) {
    updates.push("phone = ?");
    params.push(String(rawPhone).trim());
  }
  if (body.mpin !== undefined) {
    const cleanMpin = String(body.mpin).trim();
    if (!/^\d{4}$/.test(cleanMpin)) {
      throw new AppError("MPIN must be a 4-digit number", 400);
    }
    updates.push("mpin = ?");
    params.push(cleanMpin);
  }

  if (updates.length > 0) {
    updates.push("updated_at = NOW()");
    params.push(req.params.id);
    const [result] = await db.query(
      `UPDATE doctors SET ${updates.join(", ")} WHERE id = ?`,
      params,
    );
    if (result.affectedRows === 0) {
      throw new AppError("Doctor not found", 404);
    }
  }

  const [rows] = await db.query(
    "SELECT id, name, email, phone, mpin FROM doctors WHERE id = ? LIMIT 1",
    [req.params.id],
  );
  if (!rows[0]) {
    throw new AppError("Doctor not found", 404);
  }

  return res.status(200).json({
    success: true,
    message: "Doctor updated successfully",
    data: {
      id: String(rows[0].id),
      name: rows[0].name,
      mobile: rows[0].phone,
      email: rows[0].email,
      mpin: rows[0].mpin,
    },
  });
});

// DELETE /api/admin/doctors/:id
export const deleteAdminDoctor = catchAsync(async (req, res) => {
  const [result] = await db.query("DELETE FROM doctors WHERE id = ?", [
    req.params.id,
  ]);
  if (result.affectedRows === 0) {
    throw new AppError("Doctor not found", 404);
  }

  return res.status(200).json({
    success: true,
    message: "Doctor deleted successfully",
  });
});
