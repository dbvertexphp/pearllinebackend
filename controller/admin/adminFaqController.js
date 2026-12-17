import { db } from "../../config/db.js";
import { AppError, catchAsync } from "../../middleware/errorHandler.js";

// GET /api/admin/faqs?search=
export const getAdminFaqs = catchAsync(async (req, res) => {
  const search = String(req.query.search || "").trim();
  const where = search ? "WHERE question LIKE ? OR answer LIKE ?" : "";
  const params = search ? [`%${search}%`, `%${search}%`] : [];

  const [rows] = await db.query(
    `SELECT id, question, answer FROM faqs ${where} ORDER BY id ASC`,
    params,
  );

  const formatted = rows.map((row, idx) => ({
    id: String(row.id),
    sNo: idx + 1,
    question: row.question || "",
    answer: row.answer || "",
  }));

  return res.status(200).json({
    success: true,
    data: formatted,
    faqs: formatted,
  });
});

// POST /api/admin/faqs
export const createAdminFaq = catchAsync(async (req, res) => {
  const body = req.body || {};
  const question = String(body.question ?? body.questions ?? "").trim();
  const answer = String(body.answer ?? body.answers ?? "").trim();

  if (!question) throw new AppError("Question is required", 400);
  if (!answer) throw new AppError("Answer is required", 400);

  const [result] = await db.query(
    "INSERT INTO faqs (question, answer, created_at, updated_at) VALUES (?, ?, NOW(), NOW())",
    [question, answer],
  );

  return res.status(201).json({
    success: true,
    message: "FAQ added successfully",
    data: {
      id: String(result.insertId),
      question,
      answer,
    },
  });
});

// PUT /api/admin/faqs/:id
export const updateAdminFaq = catchAsync(async (req, res) => {
  const body = req.body || {};
  const updates = [];
  const params = [];

  const rawQuestion = body.question ?? body.questions;
  if (rawQuestion !== undefined) {
    const cleanQ = String(rawQuestion).trim();
    if (!cleanQ) throw new AppError("Question cannot be empty", 400);
    updates.push("question = ?");
    params.push(cleanQ);
  }

  const rawAnswer = body.answer ?? body.answers;
  if (rawAnswer !== undefined) {
    const cleanA = String(rawAnswer).trim();
    if (!cleanA) throw new AppError("Answer cannot be empty", 400);
    updates.push("answer = ?");
    params.push(cleanA);
  }

  if (updates.length > 0) {
    updates.push("updated_at = NOW()");
    params.push(req.params.id);
    const [result] = await db.query(
      `UPDATE faqs SET ${updates.join(", ")} WHERE id = ?`,
      params,
    );
    if (result.affectedRows === 0) throw new AppError("FAQ not found", 404);
  }

  const [rows] = await db.query(
    "SELECT id, question, answer FROM faqs WHERE id = ? LIMIT 1",
    [req.params.id],
  );
  if (!rows[0]) throw new AppError("FAQ not found", 404);

  return res.status(200).json({
    success: true,
    message: "FAQ updated successfully",
    data: {
      id: String(rows[0].id),
      question: rows[0].question,
      answer: rows[0].answer,
    },
  });
});

// DELETE /api/admin/faqs/:id
export const deleteAdminFaq = catchAsync(async (req, res) => {
  const [result] = await db.query("DELETE FROM faqs WHERE id = ?", [
    req.params.id,
  ]);
  if (result.affectedRows === 0) throw new AppError("FAQ not found", 404);

  return res.status(200).json({
    success: true,
    message: "FAQ deleted successfully",
  });
});
