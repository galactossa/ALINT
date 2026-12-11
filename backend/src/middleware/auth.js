import { error } from "../utils/response.js";
import logger from "../utils/logger.js";
import { verifyAccessToken } from "../services/authService.js";

const getBearerToken = (req) => {
  const authorization = req.headers.authorization;
  if (!authorization?.startsWith("Bearer ")) return null;
  return authorization.slice("Bearer ".length).trim() || null;
};

const isInvalidToken = (err) =>
  ["JsonWebTokenError", "TokenExpiredError", "NotBeforeError"].includes(err.name) ||
  err.message === "Access token tidak valid." ||
  err.message === "User tidak ditemukan.";

export const authMiddleware = async (req, res, next) => {
  const token = getBearerToken(req);
  if (!token) {
    return error(res, "Token tidak ditemukan. Silakan login.", 401);
  }

  try {
    req.user = await verifyAccessToken(token);
    if (!req.user?.id && !req.user?.userId) {
      return error(res, "Identitas user pada token tidak valid.", 401);
    }
    return next();
  } catch (err) {
    if (isInvalidToken(err)) {
      logger.debug("Token verification failed:", err.message);
      return error(res, "Token tidak valid atau sudah kedaluwarsa.", 401);
    }
    logger.error("Auth middleware error:", err.message);
    return error(res, "Gagal memverifikasi autentikasi.", 500);
  }
};

export const optionalAuth = async (req, res, next) => {
  const token = getBearerToken(req);
  if (!token) return next();

  try {
    req.user = await verifyAccessToken(token);
  } catch (err) {
    if (isInvalidToken(err)) {
      logger.debug("Optional token verification failed:", err.message);
      return next();
    }
    logger.error("Optional auth middleware error:", err.message);
    return error(res, "Gagal memverifikasi autentikasi.", 500);
  }
  return next();
};
