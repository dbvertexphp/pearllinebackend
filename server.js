import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import connectDB, { checkDbHealth } from "./config/db.js";
import { AppError, errorHandler } from "./middleware/errorHandler.js";
import userAuthRoutes from "./routes/user/authRoutes.js";
import adminRoutes from "./routes/admin/adminRoutes.js";
import { validateJwtConfig } from "./utils/jwt.js";
import { UPLOADS_ROOT } from "./middleware/uploadMiddleware.js";
import path from "path";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 3001);
const NODE_ENV = process.env.NODE_ENV || "development";

const allowedOrigins = [
  "http://localhost:3000",
  "http://localhost:3001",
  "http://localhost:5173",
  ...(process.env.CORS_ORIGIN ?
    process.env.CORS_ORIGIN.split(",")
      .map((o) => o.trim())
      .filter(Boolean)
  : []),
];

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`Not allowed by CORS: ${origin}`));
    },
    credentials: true,
  }),
);

app.use("/uploads", express.static(path.resolve("uploads")));
app.use(express.json({ limit: "5mb" }));
app.use(express.urlencoded({ extended: true }));

// Uploaded images (profile photos). nosniff stops browsers treating them as anything but images.
app.use(
  "/uploads",
  express.static(UPLOADS_ROOT, {
    index: false,
    dotfiles: "deny",
    maxAge: "7d",
    setHeaders: (res) => {
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Content-Security-Policy", "default-src 'none'");
      res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    },
  }),
);

app.get("/", (req, res) =>
  res.json({
    message: "Dento-care API Server Running",
    environment: NODE_ENV,
    timestamp: new Date().toISOString(),
  }),
);

app.get("/health", async (req, res) => {
  const connected = await checkDbHealth();
  res.status(connected ? 200 : 503).json({
    status: connected ? "OK" : "UNAVAILABLE",
    database: connected ? "connected" : "disconnected",
    driver: "mysql",
    environment: NODE_ENV,
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

app.use("/api", userAuthRoutes);
app.use("/api/admin", adminRoutes);

app.use((req, res, next) => next(new AppError("Route not found", 404)));
app.use(errorHandler);

validateJwtConfig();
await connectDB();

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));

export default app;
