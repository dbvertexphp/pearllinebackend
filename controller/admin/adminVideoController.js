import { db } from "../../config/db.js";
import { AppError, catchAsync } from "../../middleware/errorHandler.js";

function normalizeImageUrl(val) {
  const s = String(val || "").trim();
  if (!s) return "";
  if (s.startsWith("/") || /^https?:\/\//.test(s)) return s;
  return `/uploads/videos/${s}`;
}

function resolveUploadedImage(req) {
  if (req.file?.filename) return `/uploads/videos/${req.file.filename}`;
  const rawImg = req.body?.imageUrl || req.body?.image || "";
  return rawImg && String(rawImg).trim() ? String(rawImg).trim() : "";
}

export const getAdminVideos = catchAsync(async (req, res) => {
  const search = String(req.query.search || "").trim();
  const where = search ? "WHERE title LIKE ? OR videolink LIKE ?" : "";
  const params = search ? [`%${search}%`, `%${search}%`] : [];

  const [rows] = await db.query(
    `SELECT id, title, video, videolink FROM video ${where} ORDER BY id DESC`,
    params,
  );

  const formatted = rows.map((row, idx) => ({
    id: String(row.id),
    sNo: idx + 1,
    title: row.title || "",
    imageUrl: normalizeImageUrl(row.video),
    videoLink: row.videolink || "",
  }));

  return res.status(200).json({
    success: true,
    data: formatted,
    videos: formatted,
  });
});

export const createAdminVideo = catchAsync(async (req, res) => {
  const title = String(req.body?.title || "").trim();
  const videoLink = String(
    req.body?.videoLink ?? req.body?.videolink ?? "",
  ).trim();
  const imageUrl = resolveUploadedImage(req);

  if (!title) throw new AppError("Video title is required", 400);

  const [result] = await db.query(
    "INSERT INTO video (title, video, videolink) VALUES (?, ?, ?)",
    [title.slice(0, 30), imageUrl.slice(0, 30), videoLink],
  );

  return res.status(201).json({
    success: true,
    message: "Video added successfully",
    data: {
      id: String(result.insertId),
      title,
      imageUrl: normalizeImageUrl(imageUrl),
      videoLink,
    },
  });
});

export const updateAdminVideo = catchAsync(async (req, res) => {
  const updates = [];
  const params = [];

  if (req.body?.title !== undefined) {
    updates.push("title = ?");
    params.push(String(req.body.title).trim().slice(0, 30));
  }
  const rawLink = req.body?.videoLink ?? req.body?.videolink;
  if (rawLink !== undefined) {
    updates.push("videolink = ?");
    params.push(String(rawLink).trim());
  }
  const imageUrl = resolveUploadedImage(req);
  if (imageUrl) {
    updates.push("video = ?");
    params.push(imageUrl.slice(0, 30));
  }

  if (updates.length > 0) {
    params.push(req.params.id);
    const [result] = await db.query(
      `UPDATE video SET ${updates.join(", ")} WHERE id = ?`,
      params,
    );
    if (result.affectedRows === 0) throw new AppError("Video not found", 404);
  }

  return res.status(200).json({
    success: true,
    message: "Video updated successfully",
  });
});

export const deleteAdminVideo = catchAsync(async (req, res) => {
  const [result] = await db.query("DELETE FROM video WHERE id = ?", [
    req.params.id,
  ]);
  if (result.affectedRows === 0) throw new AppError("Video not found", 404);

  return res.status(200).json({
    success: true,
    message: "Video deleted successfully",
  });
});
