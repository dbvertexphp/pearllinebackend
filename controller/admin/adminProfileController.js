import bcrypt from "bcryptjs";
import { db } from "../../config/db.js";
import { AppError, catchAsync } from "../../middleware/errorHandler.js";
import {
  deleteProfileImage,
  saveProfileImage,
} from "../../middleware/uploadMiddleware.js";

function mapAdminRow(row) {
  if (!row) return null;
  const profileImg = (row.profile_images || "").trim();
  const profileImage =
    profileImg ?
      profileImg.startsWith("/") || /^https?:\/\//.test(profileImg) ?
        profileImg
      : `/uploads/profile/${profileImg}`
    : undefined;

  return {
    _id: String(row.id),
    id: row.id,
    name: row.name || "",
    email: row.email || "",
    mobile: row.mobile || "",
    address: row.address || "",
    profileImage,
    role: "admin",
  };
}

export const updateAdminProfileImage = catchAsync(async (req, res) => {
  if (!req.file) {
    throw new AppError("Please choose an image to upload", 400);
  }

  const adminId = req.user.id;
  const previousImage = req.user.profileImage;
  const imageUrl = await saveProfileImage(req.file.buffer, String(adminId));

  try {
    await db.query(
      "UPDATE users SET profile_images = ?, updated_at = NOW() WHERE id = ?",
      [imageUrl, adminId],
    );
  } catch (error) {
    await deleteProfileImage(imageUrl);
    throw error;
  }

  const [rows] = await db.query("SELECT * FROM users WHERE id = ? LIMIT 1", [
    adminId,
  ]);
  if (!rows[0]) {
    await deleteProfileImage(imageUrl);
    throw new AppError("Admin not found", 404);
  }

  await deleteProfileImage(previousImage);

  return res.status(200).json({
    success: true,
    message: "Profile image updated successfully",
    admin: mapAdminRow(rows[0]),
  });
});

export const removeAdminProfileImage = catchAsync(async (req, res) => {
  const adminId = req.user.id;
  const previousImage = req.user.profileImage;

  await db.query(
    "UPDATE users SET profile_images = NULL, updated_at = NOW() WHERE id = ?",
    [adminId],
  );

  const [rows] = await db.query("SELECT * FROM users WHERE id = ? LIMIT 1", [
    adminId,
  ]);
  if (!rows[0]) {
    throw new AppError("Admin not found", 404);
  }

  await deleteProfileImage(previousImage);

  return res.status(200).json({
    success: true,
    message: "Profile image removed",
    admin: mapAdminRow(rows[0]),
  });
});

export const getAdminProfile = catchAsync(async (req, res) => {
  const [rows] = await db.query("SELECT * FROM users WHERE id = ? LIMIT 1", [
    req.user.id,
  ]);
  return res.status(200).json({
    success: true,
    admin: mapAdminRow(rows[0]) || req.user,
  });
});

export const updateAdminProfile = catchAsync(async (req, res) => {
  const body = req.body || {};
  const name = body.name !== undefined ? String(body.name).trim() : undefined;
  const email =
    body.email !== undefined ?
      String(body.email).trim().toLowerCase()
    : undefined;
  const rawMobile = body.mobile !== undefined ? body.mobile : body.phone;
  const mobile =
    rawMobile !== undefined ? String(rawMobile).trim() : undefined;
  const adminId = req.user.id;

  if (email) {
    const [emailTaken] = await db.query(
      "SELECT id FROM users WHERE LOWER(email) = ? AND id != ? LIMIT 1",
      [email, adminId],
    );
    if (emailTaken.length > 0) {
      throw new AppError("Email already registered", 409);
    }
  }

  if (mobile) {
    const [mobileTaken] = await db.query(
      "SELECT id FROM users WHERE mobile = ? AND id != ? LIMIT 1",
      [mobile, adminId],
    );
    if (mobileTaken.length > 0) {
      throw new AppError("Mobile number already registered", 409);
    }
  }

  const fields = [];
  const values = [];
  if (name !== undefined && name !== "") {
    fields.push("name = ?");
    values.push(name);
  }
  if (email !== undefined && email !== "") {
    fields.push("email = ?");
    values.push(email);
  }
  if (mobile !== undefined && mobile !== "") {
    fields.push("mobile = ?");
    values.push(mobile);
  }

  if (fields.length > 0) {
    fields.push("updated_at = NOW()");
    values.push(adminId);
    await db.query(
      `UPDATE users SET ${fields.join(", ")} WHERE id = ?`,
      values,
    );
  }

  const [rows] = await db.query("SELECT * FROM users WHERE id = ? LIMIT 1", [
    adminId,
  ]);
  if (!rows[0]) {
    throw new AppError("Admin not found", 404);
  }

  return res.status(200).json({
    success: true,
    message: "Profile updated successfully",
    admin: mapAdminRow(rows[0]),
  });
});

export const changeAdminPassword = catchAsync(async (req, res) => {
  const { currentPassword, newPassword, confirmPassword } = req.body || {};

  if (!currentPassword || !String(currentPassword).trim()) {
    throw new AppError("Current password is required", 400);
  }
  if (!newPassword || String(newPassword).length < 6) {
    throw new AppError("New password must be at least 6 characters", 400);
  }
  if (confirmPassword !== undefined && newPassword !== confirmPassword) {
    throw new AppError("New password and confirm password do not match", 400);
  }

  const [rows] = await db.query("SELECT * FROM users WHERE id = ? LIMIT 1", [
    req.user.id,
  ]);
  const admin = rows[0];
  if (!admin) {
    throw new AppError("Admin not found", 404);
  }

  const stored = String(admin.password || "");
  let isMatch = stored === String(currentPassword);
  if (!isMatch && /^\$2[aby]\$/.test(stored)) {
    isMatch = await bcrypt.compare(
      String(currentPassword),
      stored.replace(/^\$2y\$/, "$2a$"),
    );
  }

  if (!isMatch) {
    throw new AppError("Current password is incorrect", 400);
  }

  if (String(currentPassword) === String(newPassword)) {
    throw new AppError(
      "New password must be different from current password",
      400,
    );
  }

  const hashed = await bcrypt.hash(String(newPassword), 10);
  await db.query("UPDATE users SET password = ?, updated_at = NOW() WHERE id = ?", [
    hashed,
    admin.id,
  ]);

  return res.status(200).json({
    success: true,
    message: "Password changed successfully",
  });
});
