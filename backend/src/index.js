import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { errorHandler, notFound } from "./middleware/errorHandler.js";
import logger from "./utils/logger.js";
import routes from "./routes/index.js";
import { initializeDatabase, sequelize } from "./config/database.js";
import { seedDefaultAccounts } from "../seed/seedUsers.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const allowedOrigins = new Set([
  process.env.FRONTEND_URL || "http://localhost:5173",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
]);

// ============================================
// MIDDLEWARE
// ============================================
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.has(origin)) return callback(null, true);
      return callback(new Error("Origin tidak diizinkan oleh kebijakan CORS."));
    },
    credentials: true,
  }),
);
app.use("/uploads", express.static(path.join(__dirname, "../uploads")));
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// Request logger (development only)
if (process.env.NODE_ENV === "development") {
  app.use((req, res, next) => {
    logger.debug(`${req.method} ${req.originalUrl}`);
    next();
  });
}

// ============================================
// HEALTH CHECK
// ============================================
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "🚀 ALINT Backend - Aljabar Linear Test",
    version: "1.0.0",
    environment: process.env.NODE_ENV || "development",
    timestamp: new Date().toISOString(),
  });
});

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    status: "healthy",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

// ============================================
// API ROUTES
// ============================================
app.use("/api", routes);

// ============================================
// ERROR HANDLING
// ============================================
app.use(notFound);
app.use(errorHandler);

const startServer = async () => {
  try {
    await initializeDatabase();
    logger.success("Database MySQL siap dan skema sudah disinkronkan.");
    if (
      process.env.NODE_ENV === "development"
      && process.env.SEED_DEFAULT_ACCOUNTS === "true"
    ) {
      await seedDefaultAccounts();
    }

    app.listen(PORT, () => {
      console.log("");
      logger.success(`ALINT Backend running on http://localhost:${PORT}`);
      logger.info(`Environment: ${process.env.NODE_ENV || "development"}`);
      logger.info(`Frontend URL: ${process.env.FRONTEND_URL}`);
      console.log("");
    });
  } catch (err) {
    logger.error("Server gagal dijalankan:", err.message);
    await sequelize.close();
    process.exitCode = 1;
  }
};

startServer();

export default app;
