import bcrypt from "bcryptjs";
import { db } from "../../config/db.js";
import { AppError, catchAsync } from "../../middleware/errorHandler.js";
import {
  generateAccessToken,
  generateRefreshToken,
  hashRefreshToken,
  refreshTokenMatchesHash,
  verifyToken,
} from "../../utils/jwt.js";

function formatUserResponse(row) {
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
    dob: row.dob || null,
    profileImage,
    role: "admin",
    isActive: true,
    createdAt: row.created_at || null,
    updatedAt: row.updated_at || null,
  };
}

async function isPasswordValid(storedPassword, candidatePassword) {
  if (!storedPassword || !candidatePassword) return false;
  const stored = String(storedPassword);
  const candidate = String(candidatePassword);

  if (stored === candidate) return true;

  // Support PHP $2y$ and Node $2a$/$2b$ bcrypt hashes
  if (/^\$2[aby]\$/.test(stored)) {
    const normalizedHash = stored.replace(/^\$2y\$/, "$2a$");
    return bcrypt.compare(candidate, normalizedHash);
  }

  return false;
}

export const signup = catchAsync(async (req, res) => {
  const { name, email, address, mobile, password, dob, fcm_token } =
    req.body || {};

  const cleanEmail = email ? String(email).trim().toLowerCase() : null;
  const cleanMobile = mobile ? String(mobile).trim() : null;

  if (cleanEmail) {
    const [existingEmail] = await db.query(
      "SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1",
      [cleanEmail],
    );
    if (existingEmail.length > 0) {
      throw new AppError("Email already registered", 409);
    }
  }

  if (cleanMobile) {
    const [existingMobile] = await db.query(
      "SELECT id FROM users WHERE mobile = ? LIMIT 1",
      [cleanMobile],
    );
    if (existingMobile.length > 0) {
      throw new AppError("Mobile number already registered", 409);
    }
  }

  const hashedPassword = await bcrypt.hash(String(password), 10);
  const dobVal = dob ? String(dob).slice(0, 10) : null;

  const [result] = await db.query(
    `INSERT INTO users (name, email, dob, mobile, password, address, fcm_token, login_type, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, '0', NOW(), NOW())`,
    [
      String(name || "").trim(),
      cleanEmail,
      dobVal,
      cleanMobile,
      hashedPassword,
      String(address || "").trim(),
      fcm_token || null,
    ],
  );

  const [rows] = await db.query("SELECT * FROM users WHERE id = ? LIMIT 1", [
    result.insertId,
  ]);

  return res.status(201).json({
    success: true,
    message: "User registered successfully",
    user: formatUserResponse(rows[0]),
  });
});

const loginHandler = catchAsync(async (req, res) => {
  const { email, mobile, password, fcm_token } = req.body || {};

  if (!password || (!email && !mobile)) {
    throw new AppError("Email/mobile and password are required", 400);
  }

  let rows;
  if (email) {
    [rows] = await db.query(
      "SELECT * FROM users WHERE LOWER(email) = ? LIMIT 1",
      [String(email).trim().toLowerCase()],
    );
  } else {
    [rows] = await db.query("SELECT * FROM users WHERE mobile = ? LIMIT 1", [
      String(mobile).trim(),
    ]);
  }

  const userRow = rows[0];
  const passwordMatches = await isPasswordValid(userRow?.password, password);

  if (!userRow || !passwordMatches) {
    throw new AppError("Invalid email/mobile or password", 401);
  }

  const accessToken = generateAccessToken(String(userRow.id), 0);
  const refreshToken = generateRefreshToken(String(userRow.id), 0);
  const tokenHash = hashRefreshToken(refreshToken);

  await db.query(
    "UPDATE users SET token = ?, fcm_token = COALESCE(?, fcm_token), updated_at = NOW() WHERE id = ?",
    [tokenHash, fcm_token ?? null, userRow.id],
  );

  return res.status(200).json({
    success: true,
    message: "Login successful",
    accessToken,
    refreshToken,
    user: formatUserResponse(userRow),
  });
});

export const login = loginHandler;
export const adminLogin = loginHandler;

export const refreshAuthToken = catchAsync(async (req, res) => {
  const decoded = verifyToken(req.body.refreshToken);
  if (
    typeof decoded === "string" ||
    !decoded.id ||
    decoded.tokenType !== "refresh"
  ) {
    throw new AppError("Invalid refresh token", 401);
  }

  const [rows] = await db.query("SELECT * FROM users WHERE id = ? LIMIT 1", [
    decoded.id,
  ]);
  const userRow = rows[0];
  if (
    !userRow ||
    !userRow.token ||
    !refreshTokenMatchesHash(req.body.refreshToken, userRow.token)
  ) {
    throw new AppError("Invalid refresh token", 401);
  }

  const accessToken = generateAccessToken(String(userRow.id), 0);
  const refreshToken = generateRefreshToken(String(userRow.id), 0);
  const newTokenHash = hashRefreshToken(refreshToken);

  await db.query("UPDATE users SET token = ?, updated_at = NOW() WHERE id = ?", [
    newTokenHash,
    userRow.id,
  ]);

  return res.status(200).json({
    success: true,
    accessToken,
    refreshToken,
  });
});

export const logout = catchAsync(async (req, res) => {
  if (String(req.user.id) !== String(req.params.userId)) {
    throw new AppError("You can only log out your own account", 403);
  }

  await db.query(
    "UPDATE users SET token = NULL, fcm_token = NULL, updated_at = NOW() WHERE id = ?",
    [req.user.id],
  );

  return res.status(200).json({
    success: true,
    message: "Logout successful",
  });
});
