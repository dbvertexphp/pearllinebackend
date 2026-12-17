import { db } from "../../config/db.js";
import { AppError, catchAsync } from "../../middleware/errorHandler.js";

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

function normalizeImageUrl(val) {
  const s = String(val || "").trim();
  if (!s) return "";
  if (s.startsWith("/") || /^https?:\/\//.test(s)) return s;
  return `/uploads/tips/${s}`;
}

function resolveUploadedImage(req) {
  if (req.file?.filename) return `/uploads/tips/${req.file.filename}`;
  const rawImg = req.body?.imageUrl || req.body?.image || "";
  return rawImg && String(rawImg).trim() ? String(rawImg).trim() : "";
}

export const getAdminTips = catchAsync(async (req, res) => {
  const search = String(req.query.search || "").trim();
  const where = search ? "WHERE title LIKE ?" : "";
  const params = search ? [`%${search}%`] : [];

  const [rows] = await db.query(
    `SELECT id, title, image, created_at FROM tip ${where} ORDER BY id DESC`,
    params,
  );

  const formatted = rows.map((row, idx) => ({
    id: String(row.id),
    sNo: idx + 1,
    title: row.title || "",
    imageUrl: normalizeImageUrl(row.image),
    created: formatCreatedDate(row.created_at),
  }));

  return res.status(200).json({
    success: true,
    data: formatted,
    tips: formatted,
  });
});

export const createAdminTip = catchAsync(async (req, res) => {
  const title = String(req.body?.title || "").trim();
  const imageUrl = resolveUploadedImage(req);
  if (!title) throw new AppError("Tip title is required", 400);

  const [result] = await db.query(
    "INSERT INTO tip (title, image, created_at, updated_at) VALUES (?, ?, NOW(), NOW())",
    [title, imageUrl],
  );

  return res.status(201).json({
    success: true,
    message: "Tip added successfully",
    data: {
      id: String(result.insertId),
      title,
      imageUrl: normalizeImageUrl(imageUrl),
      created: formatCreatedDate(new Date()),
    },
  });
});

export const updateAdminTip = catchAsync(async (req, res) => {
  const updates = [];
  const params = [];

  if (req.body?.title !== undefined) {
    updates.push("title = ?");
    params.push(String(req.body.title).trim());
  }
  const imageUrl = resolveUploadedImage(req);
  if (imageUrl) {
    updates.push("image = ?");
    params.push(imageUrl);
  }

  if (updates.length > 0) {
    updates.push("updated_at = NOW()");
    params.push(req.params.id);
    const [result] = await db.query(
      `UPDATE tip SET ${updates.join(", ")} WHERE id = ?`,
      params,
    );
    if (result.affectedRows === 0) throw new AppError("Tip not found", 404);
  }

  return res.status(200).json({
    success: true,
    message: "Tip updated successfully",
  });
});

export const deleteAdminTip = catchAsync(async (req, res) => {
  const [result] = await db.query("DELETE FROM tip WHERE id = ?", [
    req.params.id,
  ]);
  if (result.affectedRows === 0) throw new AppError("Tip not found", 404);

  return res.status(200).json({
    success: true,
    message: "Tip deleted successfully",
  });
});
