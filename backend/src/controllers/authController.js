import { OAuth2Client } from "google-auth-library";
import * as authService from "../services/authService.js";
import { success, error } from "../utils/response.js";
import logger from "../utils/logger.js";
import { getRequestUserId } from "../utils/requestUser.js";

const isDuplicate = (err) =>
  err.name === "SequelizeUniqueConstraintError" || err.parent?.code === "ER_DUP_ENTRY";

export const register = async (req, res) => {
  try {
    const { email, username, password } = req.body;
    const name = req.body.name || req.body.full_name;

    if (!name || !email || !password) {
      return error(res, "Nama, email, dan password wajib diisi.", 422);
    }
    if (password.length < 6) {
      return error(res, "Password minimal 6 karakter.", 422);
    }

    const result = await authService.registerMahasiswa({
      name,
      username,
      email,
      password,
    });
    logger.success(`User baru register: ${email}`);
    return success(res, result, "Registrasi berhasil.", 201);
  } catch (err) {
    logger.error("Register error:", err.message);
    return error(
      res,
      isDuplicate(err) ? "Email atau username sudah digunakan." : "Registrasi gagal.",
      isDuplicate(err) ? 409 : 400,
    );
  }
};

export const login = async (req, res) => {
  try {
    const { email, username, identifier, password } = req.body;
    if (!(identifier || email || username) || !password) {
      return error(res, "Email/username dan password wajib diisi.", 422);
    }

    const result = await authService.loginUser({
      email,
      username,
      identifier,
      password,
    });
    logger.success(`User login: ${result.user.email} (${result.user.role})`);
    return success(res, result, "Login berhasil.");
  } catch (err) {
    logger.error("Login error:", err.message);
    return error(res, "Email/username atau password salah.", 401);
  }
};

export const googleLogin = async (req, res) => {
  const credential = req.body?.credential || req.body?.token;
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  if (!clientId) {
    logger.error("Google login error: GOOGLE_CLIENT_ID belum dikonfigurasi.");
    return error(res, "Login Google belum dikonfigurasi.", 500);
  }
  if (typeof credential !== "string" || !credential) {
    return error(res, "Kredensial Google wajib diisi.", 401);
  }

  const client = new OAuth2Client(clientId);
  let ticket;
  try {
    ticket = await client.verifyIdToken({
      idToken: credential,
      audience: clientId,
    });
  } catch (err) {
    logger.warn("Google token tidak valid:", err.message);
    return error(res, err.message, 401);
  }

  let payload;
  try {
    payload = ticket.getPayload();
  } catch (err) {
    logger.error("Google token payload error:", err);
    return error(res, "Gagal memproses data akun Google.", 500);
  }

  if (
    !payload?.email
    || payload.email_verified !== true
    || typeof payload.email !== "string"
  ) {
    return error(res, "Email Google belum terverifikasi.", 401);
  }

  try {
    const result = await authService.loginWithGoogle({
      name: payload.name || payload.email.split("@")[0],
      email: payload.email,
    });
    logger.success(`User login Google: ${result.user.email} (${result.user.role})`);
    return success(res, result, "Login berhasil.");
  } catch (err) {
    logger.error("Google login database/server error:", err);
    return error(res, "Login Google gagal. Silakan coba lagi.", 500);
  }
};

export const logout = async (req, res) => {
  const refreshToken = req.body?.refresh_token;
  if (!refreshToken) {
    return error(res, "Refresh token wajib diisi untuk mengakhiri sesi.", 422);
  }

  try {
    const revoked = await authService.logoutUser(refreshToken);
    if (!revoked) return error(res, "Sesi tidak ditemukan atau sudah berakhir.", 401);
    return success(res, null, "Sesi berhasil diakhiri.");
  } catch (err) {
    logger.error("Logout error:", err.message);
    return error(res, "Sesi tidak dapat dicabut. Silakan login kembali.", 401);
  }
};

export const me = async (req, res) => {
  try {
    const userId = getRequestUserId(req);
    if (!userId) return error(res, "Autentikasi diperlukan.", 401);
    const profile = await authService.getCurrentUser(userId);
    return success(res, profile, "Data user berhasil diambil.");
  } catch (err) {
    logger.error("Me error:", err.message);
    return error(res, "Gagal mengambil data user.", 404);
  }
};

export const updateMe = async (req, res) => {
  try {
    const userId = getRequestUserId(req);
    if (!userId) return error(res, "Autentikasi diperlukan.", 401);
    const { name, username, email, password } = req.body;
    if (![name, username, email, password].some((value) => value !== undefined)) {
      return error(res, "Tidak ada data profil untuk diperbarui.", 422);
    }
    if (password !== undefined && password.length < 6) {
      return error(res, "Password minimal 6 karakter.", 422);
    }

    const profile = await authService.updateProfile(userId, {
      name,
      username,
      email,
      password,
    });
    return success(res, profile, "Profil berhasil diperbarui.");
  } catch (err) {
    logger.error("Update profile error:", err.message);
    return error(
      res,
      isDuplicate(err) ? "Email atau username sudah digunakan." : "Gagal memperbarui profil.",
      isDuplicate(err) ? 409 : 400,
    );
  }
};

export const refresh = async (req, res) => {
  try {
    if (!req.body.refresh_token) {
      return error(res, "Refresh token wajib diisi.", 422);
    }
    const session = await authService.refreshSession(req.body.refresh_token);
    return success(res, session, "Token berhasil di-refresh.");
  } catch (err) {
    logger.error("Refresh error:", err.message);
    return error(res, "Refresh token tidak valid atau sudah kedaluwarsa.", 401);
  }
};

export const createAdminAccount = async (req, res) => {
  try {
    const { email, username, password } = req.body;
    const name = req.body.name || req.body.full_name;
    if (!name || !email || !password) {
      return error(res, "Nama, email, dan password wajib diisi.", 422);
    }
    if (password.length < 6) {
      return error(res, "Password minimal 6 karakter.", 422);
    }

    const user = await authService.createAdmin({ name, username, email, password });
    return success(res, { user }, "Admin berhasil dibuat.", 201);
  } catch (err) {
    logger.error("Create admin error:", err.message);
    return error(
      res,
      isDuplicate(err) ? "Email atau username sudah digunakan." : "Gagal membuat admin.",
      isDuplicate(err) ? 409 : 400,
    );
  }
};

export const listUsers = async (req, res) => {
  try {
    const users = await authService.listAllUsers();
    return success(res, users, "Daftar user berhasil diambil.");
  } catch (err) {
    logger.error("List users error:", err.message);
    return error(res, "Gagal mengambil daftar user.", 500);
  }
};

export const updateRole = async (req, res) => {
  try {
    const { role } = req.body;
    if (!["mahasiswa", "admin"].includes(role)) {
      return error(res, "Role tidak valid. Harus 'mahasiswa' atau 'admin'.", 422);
    }
    const updated = await authService.updateUserRole(req.params.id, role);
    return success(res, updated, "Role berhasil diupdate.");
  } catch (err) {
    logger.error("Update role error:", err.message);
    return error(res, "Gagal update role.", err.message === "User tidak ditemukan." ? 404 : 400);
  }
};
