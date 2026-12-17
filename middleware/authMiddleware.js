import { db } from "../config/db.js";
import { AppError, catchAsync } from "./errorHandler.js";
import { verifyToken } from "../utils/jwt.js";

const getBearerToken = (req) => {
  const authorization = req.get("authorization");
  const match = authorization?.match(/^Bearer\s+(\S+)$/i);
  return match?.[1];
};

function mapUserRow(row) {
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
    tokenVersion: 0,
    createdAt: row.created_at || null,
    updatedAt: row.updated_at || null,
  };
}

export const protect = catchAsync(async (req, res, next) => {
  const token = getBearerToken(req);
  if (!token) {
    throw new AppError("Not authorized, no token provided", 401);
  }

  const decoded = verifyToken(token);
  if (
    typeof decoded === "string" ||
    !decoded.id ||
    (decoded.tokenType && decoded.tokenType !== "access")
  ) {
    throw new AppError("Invalid token", 401);
  }

  const [rows] = await db.query("SELECT * FROM users WHERE id = ? LIMIT 1", [
    decoded.id,
  ]);
  const user = mapUserRow(rows[0]);
  if (!user) {
    throw new AppError("User not found", 401);
  }

  req.user = user;
  return next();
});

export const optionalAuth = catchAsync(async (req, res, next) => {
  const token = getBearerToken(req);
  if (!token) {
    return next();
  }

  let decoded;
  try {
    decoded = verifyToken(token);
  } catch (error) {
    if (
      error.name === "JsonWebTokenError" ||
      error.name === "TokenExpiredError"
    ) {
      return next();
    }
    throw error;
  }

  if (
    typeof decoded !== "string" &&
    decoded.id &&
    (!decoded.tokenType || decoded.tokenType === "access")
  ) {
    const [rows] = await db.query("SELECT * FROM users WHERE id = ? LIMIT 1", [
      decoded.id,
    ]);
    const user = mapUserRow(rows[0]);
    if (user) {
      req.user = user;
    }
  }

  return next();
});
