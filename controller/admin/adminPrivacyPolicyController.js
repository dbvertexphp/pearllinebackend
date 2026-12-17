import { db } from "../../config/db.js";
import { AppError, catchAsync } from "../../middleware/errorHandler.js";

// GET /api/admin/privacy-policy
export const getAdminPrivacyPolicy = catchAsync(async (_req, res) => {
  const [rows] = await db.query(
    "SELECT id, privacypolicy FROM privacypolicy ORDER BY id DESC LIMIT 1",
  );
  const doc = rows[0];

  return res.status(200).json({
    success: true,
    data: {
      id: doc ? String(doc.id) : "",
      content: doc?.privacypolicy || "",
      updatedAt: null,
    },
  });
});

// PUT /api/admin/privacy-policy (and POST)
export const upsertAdminPrivacyPolicy = catchAsync(async (req, res) => {
  const body = req.body || {};
  const rawContent = String(
    body.content ?? body.privacyPolicy ?? body.privacypolicy ?? body.text ?? "",
  ).trim();

  if (!rawContent) {
    throw new AppError("Privacy Policy content is required", 400);
  }

  const [existing] = await db.query(
    "SELECT id FROM privacypolicy ORDER BY id DESC LIMIT 1",
  );
  let id;
  if (existing[0]) {
    id = existing[0].id;
    await db.query("UPDATE privacypolicy SET privacypolicy = ? WHERE id = ?", [
      rawContent,
      id,
    ]);
  } else {
    const [result] = await db.query(
      "INSERT INTO privacypolicy (privacypolicy) VALUES (?)",
      [rawContent],
    );
    id = result.insertId;
  }

  return res.status(200).json({
    success: true,
    message: "Privacy Policy updated successfully",
    data: {
      id: String(id),
      content: rawContent,
      updatedAt: new Date().toISOString(),
    },
  });
});
