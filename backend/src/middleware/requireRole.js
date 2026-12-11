import { error } from "../utils/response.js";

export const requireRole = (allowedRoles = []) => (req, res, next) => {
  if (!req.user) {
    return error(res, "Autentikasi diperlukan.", 401);
  }
  if (!allowedRoles.includes(req.user.role)) {
    return error(
      res,
      `Akses ditolak. Role '${req.user.role}' tidak diizinkan.`,
      403,
    );
  }
  req.userRole = req.user.role;
  return next();
};

export const adminOnly = requireRole(["admin"]);
export const mahasiswaOnly = requireRole(["mahasiswa"]);
