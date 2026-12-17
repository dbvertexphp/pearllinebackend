import { db } from "../../config/db.js";
import { AppError, catchAsync } from "../../middleware/errorHandler.js";

function inferSession(label) {
  const s = String(label || "").toUpperCase();
  if (s.includes("AM") || s.startsWith("12:") || s.startsWith("01:")) {
    return "Morning";
  }
  if (
    s.startsWith("02:") ||
    s.startsWith("03:") ||
    s.startsWith("04:")
  ) {
    return "Afternoon";
  }
  return "Evening";
}

function formatSlot(row) {
  const label = String(row.time_slot || "").trim();
  return {
    id: String(row.id),
    label,
    session: inferSession(label),
  };
}

// GET /api/slots  and  GET /api/admin/slots
export const getSlots = catchAsync(async (_req, res) => {
  const [rows] = await db.query(
    "SELECT id, time_slot FROM time_slot WHERE id > 0 ORDER BY id ASC",
  );

  return res.status(200).json({
    success: true,
    data: rows.map(formatSlot),
  });
});

// POST /api/slots/seed  and  POST /api/admin/slots/seed
export const seedSlots = catchAsync(async (_req, res) => {
  const [rows] = await db.query(
    "SELECT id, time_slot FROM time_slot WHERE id > 0 ORDER BY id ASC",
  );
  return res.status(200).json({
    success: true,
    message: "Loaded slots from MySQL time_slot table",
    data: rows.map(formatSlot),
  });
});

// POST /api/admin/slots
export const createSlot = catchAsync(async (req, res) => {
  const label = String(req.body?.label || req.body?.time_slot || "").trim();
  if (!label) {
    throw new AppError("Slot label is required", 400);
  }

  const [result] = await db.query(
    "INSERT INTO time_slot (time_slot) VALUES (?)",
    [label],
  );

  return res.status(201).json({
    success: true,
    message: "Slot created successfully",
    data: formatSlot({ id: result.insertId, time_slot: label }),
  });
});

// DELETE /api/admin/slots/:id
export const deleteSlot = catchAsync(async (req, res) => {
  const [result] = await db.query("DELETE FROM time_slot WHERE id = ?", [
    req.params.id,
  ]);
  if (result.affectedRows === 0) {
    throw new AppError("Slot not found", 404);
  }

  return res.status(200).json({
    success: true,
    message: "Slot deleted successfully",
  });
});
