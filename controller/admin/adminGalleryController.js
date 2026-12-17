import { db } from "../../config/db.js";
import { AppError, catchAsync } from "../../middleware/errorHandler.js";

function normalizeImageUrl(val) {
  const s = String(val || "").trim();
  if (!s) return "";
  if (s.startsWith("/") || /^https?:\/\//.test(s)) return s;
  return `/uploads/gallery/${s}`;
}

function resolveUploadedImage(req) {
  if (req.file?.filename) return `/uploads/gallery/${req.file.filename}`;
  const rawImg = req.body?.imageUrl || req.body?.image || "";
  return rawImg && String(rawImg).trim() ? String(rawImg).trim() : "";
}

export const getAdminGallery = catchAsync(async (req, res) => {
  const search = String(req.query.search || "").trim();
  const where = search ? "WHERE title LIKE ?" : "";
  const params = search ? [`%${search}%`] : [];

  const [rows] = await db.query(
    `SELECT id, title, image FROM gallery ${where} ORDER BY id DESC`,
    params,
  );

  const formatted = rows.map((row, idx) => ({
    id: String(row.id),
    sNo: idx + 1,
    title: row.title || "",
    imageUrl: normalizeImageUrl(row.image),
  }));

  return res.status(200).json({
    success: true,
    data: formatted,
    gallery: formatted,
  });
});

export const createAdminGallery = catchAsync(async (req, res) => {
  const title = String(req.body?.title || "").trim();
  const imageUrl = resolveUploadedImage(req);
  if (!title) throw new AppError("Gallery title is required", 400);

  const [result] = await db.query(
    "INSERT INTO gallery (title, image) VALUES (?, ?)",
    [title, imageUrl],
  );

  return res.status(201).json({
    success: true,
    message: "Gallery image added successfully",
    data: {
      id: String(result.insertId),
      title,
      imageUrl: normalizeImageUrl(imageUrl),
    },
  });
});

export const updateAdminGallery = catchAsync(async (req, res) => {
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
    params.push(req.params.id);
    const [result] = await db.query(
      `UPDATE gallery SET ${updates.join(", ")} WHERE id = ?`,
      params,
    );
    if (result.affectedRows === 0) {
      throw new AppError("Gallery item not found", 404);
    }
  }

  return res.status(200).json({
    success: true,
    message: "Gallery item updated successfully",
  });
});

export const deleteAdminGallery = catchAsync(async (req, res) => {
  const [result] = await db.query("DELETE FROM gallery WHERE id = ?", [
    req.params.id,
  ]);
  if (result.affectedRows === 0) {
    throw new AppError("Gallery item not found", 404);
  }

  return res.status(200).json({
    success: true,
    message: "Gallery item deleted successfully",
  });
});
