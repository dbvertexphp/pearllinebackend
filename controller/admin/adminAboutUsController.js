import { db } from "../../config/db.js";
import { AppError, catchAsync } from "../../middleware/errorHandler.js";

// GET /api/admin/about-us
export const getAdminAboutUs = catchAsync(async (_req, res) => {
  const [rows] = await db.query(
    "SELECT id, aboutus FROM aboutus ORDER BY id DESC LIMIT 1",
  );
  const doc = rows[0];

  return res.status(200).json({
    success: true,
    data: {
      id: doc ? String(doc.id) : "",
      content: doc?.aboutus || "",
      updatedAt: null,
    },
  });
});

// PUT /api/admin/about-us (and POST)
export const upsertAdminAboutUs = catchAsync(async (req, res) => {
  const body = req.body || {};
  const rawContent = String(
    body.content ?? body.aboutUs ?? body.aboutus ?? body.text ?? "",
  ).trim();

  if (!rawContent) {
    throw new AppError("About Us content is required", 400);
  }

  const [existing] = await db.query(
    "SELECT id FROM aboutus ORDER BY id DESC LIMIT 1",
  );
  let id;
  if (existing[0]) {
    id = existing[0].id;
    await db.query("UPDATE aboutus SET aboutus = ? WHERE id = ?", [
      rawContent,
      id,
    ]);
  } else {
    const [result] = await db.query("INSERT INTO aboutus (aboutus) VALUES (?)", [
      rawContent,
    ]);
    id = result.insertId;
  }

  return res.status(200).json({
    success: true,
    message: "About Us updated successfully",
    data: {
      id: String(id),
      content: rawContent,
      updatedAt: new Date().toISOString(),
    },
  });
});
