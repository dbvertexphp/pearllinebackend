import { db } from "../../config/db.js";
import { AppError, catchAsync } from "../../middleware/errorHandler.js";

function resolveUploadedImage(req) {
  if (req.file) {
    const filename = req.file.filename || "";
    return filename ? `/uploads/notifications/${filename}` : "";
  }
  const body = req.body || {};
  const rawImg = body.imageUrl || body.image || "";
  return rawImg && String(rawImg).trim() ? String(rawImg).trim() : "";
}

function parseMobileNumbers(rawValue) {
  if (Array.isArray(rawValue)) {
    return rawValue.map((n) => String(n || "").trim()).filter(Boolean);
  }
  if (typeof rawValue === "string") {
    try {
      const parsed = JSON.parse(rawValue);
      if (Array.isArray(parsed)) {
        return parsed.map((n) => String(n || "").trim()).filter(Boolean);
      }
    } catch {
      // fallback
    }
    return rawValue
      .split(",")
      .map((n) => n.trim())
      .filter(Boolean);
  }
  return [];
}

// GET /api/admin/notifications
export const getAdminNotifications = catchAsync(async (_req, res) => {
  const [rows] = await db.query(
    "SELECT id, user_id, appointment_id, title, message, image, created_at FROM notification ORDER BY id DESC LIMIT 100",
  );

  const data = rows.map((row, idx) => ({
    id: String(row.id),
    sNo: idx + 1,
    type: row.user_id ? "custom" : "broadcast",
    title: row.title || "",
    message: row.message || "",
    mobileNumbers: [],
    imageUrl: row.image || "",
    createdAt: row.created_at,
  }));

  return res.status(200).json({
    success: true,
    data,
    notifications: data,
  });
});

// POST /api/admin/notifications/send
export const sendBroadcastNotification = catchAsync(async (req, res) => {
  const body = req.body || {};
  const title = String(body.title ?? "").trim();
  const message = String(body.message ?? "").trim();
  const imageUrl = resolveUploadedImage(req);

  if (!title) throw new AppError("Notification title is required", 400);
  if (!message) throw new AppError("Notification message is required", 400);

  const [result] = await db.query(
    "INSERT INTO notification (user_id, appointment_id, title, message, image, created_at, updated_at) VALUES (0, 0, ?, ?, ?, NOW(), NOW())",
    [title, message, imageUrl],
  );

  return res.status(201).json({
    success: true,
    message: "Notification sent successfully",
    data: {
      id: String(result.insertId),
      type: "broadcast",
      title,
      message,
      imageUrl,
    },
  });
});

// POST /api/admin/notifications/custom
export const sendCustomNotification = catchAsync(async (req, res) => {
  const body = req.body || {};
  const title = String(body.title ?? "").trim();
  const message = String(body.message ?? "").trim();
  const imageUrl = resolveUploadedImage(req);
  const mobileNumbers = parseMobileNumbers(
    body.mobileNumbers ?? body.mobiles ?? body.phoneNumbers ?? "",
  );

  if (!title) throw new AppError("Notification title is required", 400);
  if (!message) throw new AppError("Notification message is required", 400);
  if (mobileNumbers.length === 0) {
    throw new AppError("At least one mobile number is required", 400);
  }

  let lastId = 0;
  for (const mobile of mobileNumbers) {
    const [uRows] = await db.query(
      "SELECT id FROM users WHERE mobile = ? LIMIT 1",
      [mobile],
    );
    const uid = uRows[0]?.id || 0;
    const [resInsert] = await db.query(
      "INSERT INTO notification (user_id, appointment_id, title, message, image, created_at, updated_at) VALUES (?, 0, ?, ?, ?, NOW(), NOW())",
      [uid, title, message, imageUrl],
    );
    lastId = resInsert.insertId;
  }

  return res.status(201).json({
    success: true,
    message: "Custom notification sent successfully",
    data: {
      id: String(lastId),
      type: "custom",
      title,
      message,
      mobileNumbers,
      imageUrl,
    },
  });
});
