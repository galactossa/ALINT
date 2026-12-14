import { Router } from "express";
import * as authController from "../controllers/authController.js";
import { authMiddleware } from "../middleware/auth.js";
import { adminOnly } from "../middleware/requireRole.js";

const router = Router();

// ============================================
// PUBLIC ROUTES (tidak perlu login)
// ============================================

/**
 * POST /api/auth/register
 * Register mahasiswa baru
 */
router.post("/register", authController.register);

/**
 * POST /api/auth/login
 * Login user (mahasiswa atau admin)
 */
router.post("/login", authController.login);

/**
 * POST /api/auth/google
 * Login dengan Google Identity Services ID token
 */
router.post("/google", authController.googleLogin);

/**
 * POST /api/auth/refresh
 * Refresh access token
 */
router.post("/refresh", authController.refresh);

// ============================================
// PROTECTED ROUTES (perlu login)
// ============================================

/**
 * POST /api/auth/logout
 * Logout user
 */
router.post("/logout", authController.logout);

/**
 * GET /api/auth/me
 * Get current user
 */
router.get("/me", authMiddleware, authController.me);
router.put("/me", authMiddleware, authController.updateMe);
router.put("/profile", authMiddleware, authController.updateMe);

// ============================================
// ADMIN ROUTES (perlu login + role admin)
// ============================================

/**
 * POST /api/auth/admin/create
 * Buat admin baru (admin only)
 */
router.post(
  "/admin/create",
  authMiddleware,
  adminOnly,
  authController.createAdminAccount,
);

/**
 * GET /api/auth/users
 * List semua user (admin only)
 */
router.get("/users", authMiddleware, adminOnly, authController.listUsers);

/**
 * PUT /api/auth/users/:id/role
 * Update role user (admin only)
 */
router.put(
  "/users/:id/role",
  authMiddleware,
  adminOnly,
  authController.updateRole,
);

export default router;
