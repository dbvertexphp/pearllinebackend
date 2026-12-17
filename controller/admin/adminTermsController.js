import { db } from "../../config/db.js";
import { AppError, catchAsync } from "../../middleware/errorHandler.js";

// GET /api/admin/terms-and-conditions
export const getAdminTermsAndConditions = catchAsync(async (_req, res) => {
  const [rows] = await db.query(
    "SELECT id, termscondition FROM termscondition ORDER BY id DESC LIMIT 1",
  );
  const doc = rows[0];

  return res.status(200).json({
    success: true,
    data: {
      id: doc ? String(doc.id) : "",
      content: doc?.termscondition || "",
      updatedAt: null,
    },
  });
});

// PUT /api/admin/terms-and-conditions (and POST)
export const upsertAdminTermsAndConditions = catchAsync(async (req, res) => {
  const body = req.body || {};
  const rawContent = String(
    body.content ??
      body.termsAndCondition ??
      body.termscondition ??
      body.terms ??
      body.text ??
      "",
  ).trim();

  if (!rawContent) {
    throw new AppError("Terms & Condition content is required", 400);
  }

  const [existing] = await db.query(
    "SELECT id FROM termscondition ORDER BY id DESC LIMIT 1",
  );
  let id;
  if (existing[0]) {
    id = existing[0].id;
    await db.query(
      "UPDATE termscondition SET termscondition = ? WHERE id = ?",
      [rawContent, id],
    );
  } else {
    const [result] = await db.query(
      "INSERT INTO termscondition (termscondition) VALUES (?)",
      [rawContent],
    );
    id = result.insertId;
  }

  return res.status(200).json({
    success: true,
    message: "Terms & Condition updated successfully",
    data: {
      id: String(id),
      content: rawContent,
      updatedAt: new Date().toISOString(),
    },
  });
});
