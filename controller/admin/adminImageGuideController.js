import { db } from "../../config/db.js";
import { AppError, catchAsync } from "../../middleware/errorHandler.js";

function parseImages(raw) {
  if (!raw) return [];
  const s = String(raw).trim();
  if (!s) return [];
  let list = [];
  if (s.startsWith("[")) {
    try {
      const parsed = JSON.parse(s);
      if (Array.isArray(parsed)) list = parsed;
    } catch {
      list = [s];
    }
  } else {
    list = s.split(",").map((x) => x.trim());
  }
  return list
    .filter(Boolean)
    .map((img) =>
      img.startsWith("/") || /^https?:\/\//.test(img) ?
        img
      : `/uploads/image-guides/${img}`,
    );
}

function resolveUploadedImages(req) {
  const uploaded = [];
  if (Array.isArray(req.files) && req.files.length > 0) {
    for (const file of req.files) {
      if (file.filename) uploaded.push(`/uploads/image-guides/${file.filename}`);
    }
  }
  const existing = req.body?.images ?? req.body?.existingImages;
  if (existing) {
    for (const item of parseImages(
      Array.isArray(existing) ? JSON.stringify(existing) : existing,
    )) {
      uploaded.push(item);
    }
  }
  return uploaded.slice(0, 3);
}

export const getAdminImageGuides = catchAsync(async (req, res) => {
  const search = String(req.query.search || "").trim();
  const where = search ? "WHERE title LIKE ? OR description LIKE ?" : "";
  const params = search ? [`%${search}%`, `%${search}%`] : [];

  const [rows] = await db.query(
    `SELECT id, title, description, image FROM image ${where} ORDER BY id DESC`,
    params,
  );

  const formatted = rows.map((row, idx) => {
    const images = parseImages(row.image);
    return {
      id: String(row.id),
      sNo: idx + 1,
      title: row.title || "",
      description: row.description || "",
      images,
      imageUrl: images[0] || "",
    };
  });

  return res.status(200).json({
    success: true,
    data: formatted,
    imageGuides: formatted,
  });
});

export const createAdminImageGuide = catchAsync(async (req, res) => {
  const title = String(req.body?.title || "").trim();
  const description = String(req.body?.description || "").trim();
  const images = resolveUploadedImages(req);

  if (!title) throw new AppError("Title is required", 400);

  const [result] = await db.query(
    "INSERT INTO image (title, description, image) VALUES (?, ?, ?)",
    [title, description, JSON.stringify(images)],
  );

  return res.status(201).json({
    success: true,
    message: "Service / image guide added successfully",
    data: {
      id: String(result.insertId),
      title,
      description,
      images,
      imageUrl: images[0] || "",
    },
  });
});

export const updateAdminImageGuide = catchAsync(async (req, res) => {
  const updates = [];
  const params = [];

  if (req.body?.title !== undefined) {
    updates.push("title = ?");
    params.push(String(req.body.title).trim());
  }
  if (req.body?.description !== undefined) {
    updates.push("description = ?");
    params.push(String(req.body.description).trim());
  }
  const images = resolveUploadedImages(req);
  if (images.length > 0) {
    updates.push("image = ?");
    params.push(JSON.stringify(images));
  }

  if (updates.length > 0) {
    params.push(req.params.id);
    const [result] = await db.query(
      `UPDATE image SET ${updates.join(", ")} WHERE id = ?`,
      params,
    );
    if (result.affectedRows === 0) {
      throw new AppError("Image guide not found", 404);
    }
  }

  return res.status(200).json({
    success: true,
    message: "Service / image guide updated successfully",
  });
});

export const deleteAdminImageGuide = catchAsync(async (req, res) => {
  const [result] = await db.query("DELETE FROM image WHERE id = ?", [
    req.params.id,
  ]);
  if (result.affectedRows === 0) {
    throw new AppError("Image guide not found", 404);
  }

  return res.status(200).json({
    success: true,
    message: "Service / image guide deleted successfully",
  });
});
