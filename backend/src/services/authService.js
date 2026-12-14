import bcrypt from "bcryptjs";
import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import jwt from "jsonwebtoken";
import { sequelize } from "../config/database.js";
import { AuthSession, User } from "../models/index.js";

const configuredJwtSecret = process.env.JWT_SECRET?.trim() || "";
const jwtSecret = configuredJwtSecret || "alint-development-secret-change-me";
const placeholderJwtSecrets = new Set([
  "ganti_dengan_secret_acak_minimal_32_karakter",
  "replace-with-a-long-random-secret",
  "alint-development-secret-change-me",
]);
const accessTokenLifetime =
  process.env.JWT_ACCESS_EXPIRES_IN || process.env.JWT_EXPIRES_IN || "24h";
const refreshTokenLifetime = process.env.JWT_REFRESH_EXPIRES_IN || "7d";
const hashRefreshToken = (token) =>
  createHash("sha256").update(token).digest("hex");

const isRefreshTokenHashValid = (token, tokenHash) => {
  const actualHash = Buffer.from(hashRefreshToken(token), "hex");
  const expectedHash = Buffer.from(tokenHash, "hex");
  return actualHash.length === expectedHash.length
    && timingSafeEqual(actualHash, expectedHash);
};

if (
  process.env.NODE_ENV === "production"
  && (
    configuredJwtSecret.length < 32
    || placeholderJwtSecrets.has(configuredJwtSecret.toLowerCase())
  )
) {
  throw new Error(
    "JWT_SECRET production wajib berupa secret acak minimal 32 karakter dan bukan placeholder.",
  );
}

const publicUser = (user) => {
  const { password, ...userData } = user.get({ plain: true });
  return userData;
};

const createTokenPair = (user, sessionId) => {
  const subject = String(user.id);
  const accessToken = jwt.sign(
    { sub: subject, sid: sessionId, type: "access" },
    jwtSecret,
    { expiresIn: accessTokenLifetime },
  );
  const refreshToken = jwt.sign(
    { sub: subject, sid: sessionId, type: "refresh" },
    jwtSecret,
    { expiresIn: refreshTokenLifetime },
  );

  return {
    access_token: accessToken,
    refresh_token: refreshToken,
    expires_at: jwt.decode(accessToken).exp,
  };
};

const createSession = async (user) => {
  const sessionId = randomUUID();
  const tokens = createTokenPair(user, sessionId);
  const refreshPayload = jwt.decode(tokens.refresh_token);
  await AuthSession.create({
    id: sessionId,
    user_id: user.id,
    refresh_token_hash: hashRefreshToken(tokens.refresh_token),
    expires_at: new Date(refreshPayload.exp * 1000),
  });
  return tokens;
};

const normalizeIdentity = ({ name, full_name, username, email, password }) => {
  const normalizedEmail = email?.trim().toLowerCase();
  const normalizedUsername = (username || normalizedEmail?.split("@")[0])
    ?.trim()
    .toLowerCase();
  return {
    name: (name || full_name || "").trim(),
    username: normalizedUsername,
    email: normalizedEmail,
    password,
  };
};

export const registerMahasiswa = async (data) => {
  const identity = normalizeIdentity(data);
  const user = await User.create({
    ...identity,
    password: await bcrypt.hash(identity.password, 12),
    role: "mahasiswa",
  });

  return { user: publicUser(user), session: await createSession(user) };
};

export const loginUser = async ({ email, username, identifier, password }) => {
  const loginIdentity = (identifier || email || username || "").trim();
  const user = await User.findOne({
    where: loginIdentity.includes("@")
      ? { email: loginIdentity.toLowerCase() }
      : { username: loginIdentity.toLowerCase() },
  });

  if (!user || !(await bcrypt.compare(password, user.password))) {
    throw new Error("Email/username atau password salah.");
  }

  return { user: publicUser(user), session: await createSession(user) };
};

export const loginWithGoogle = async ({ name, email }) => {
  const normalizedEmail = email.trim().toLowerCase();
  let user = await User.findOne({ where: { email: normalizedEmail } });

  if (!user) {
    const usernameBase = normalizedEmail.split("@")[0]
      .replace(/[^a-z0-9._-]/g, "")
      .slice(0, 36) || "google-user";

    for (let attempt = 0; attempt < 3 && !user; attempt += 1) {
      try {
        user = await User.create({
          name: (typeof name === "string" ? name.trim() : "").slice(0, 120)
            || usernameBase,
          username: `${usernameBase}-${randomBytes(6).toString("hex")}`,
          email: normalizedEmail,
          password: await bcrypt.hash(randomBytes(32).toString("hex"), 12),
          role: "mahasiswa",
        });
      } catch (err) {
        if (
          err.name !== "SequelizeUniqueConstraintError"
          && err.parent?.code !== "ER_DUP_ENTRY"
        ) {
          throw err;
        }
        user = await User.findOne({ where: { email: normalizedEmail } });
        if (user) break;
        if (attempt === 2) throw err;
      }
    }
  }

  return { user: publicUser(user), session: await createSession(user) };
};

export const logoutUser = async (refreshToken) => {
  const payload = jwt.verify(refreshToken, jwtSecret);
  if (payload.type !== "refresh" || !payload.sid || !payload.sub) {
    throw new Error("Refresh token tidak valid.");
  }

  return sequelize.transaction(async (transaction) => {
    const session = await AuthSession.findByPk(payload.sid, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (
      !session
      || Number(session.user_id) !== Number(payload.sub)
      || session.revoked_at
      || new Date(session.expires_at).getTime() <= Date.now()
      || !isRefreshTokenHashValid(refreshToken, session.refresh_token_hash)
    ) {
      return false;
    }
    session.revoked_at = new Date();
    await session.save({ transaction });
    return true;
  });
};

export const getCurrentUser = async (userId) => {
  const user = await User.findByPk(userId);
  if (!user) throw new Error("User tidak ditemukan.");
  return publicUser(user);
};

export const refreshSession = async (refreshToken) => {
  const payload = jwt.verify(refreshToken, jwtSecret);
  if (payload.type !== "refresh" || !payload.sid) {
    throw new Error("Refresh token tidak valid.");
  }

  return sequelize.transaction(async (transaction) => {
    const session = await AuthSession.findByPk(payload.sid, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (
      !session
      || Number(session.user_id) !== Number(payload.sub)
      || session.revoked_at
      || new Date(session.expires_at).getTime() <= Date.now()
      || !isRefreshTokenHashValid(refreshToken, session.refresh_token_hash)
    ) {
      throw new Error("Refresh token tidak valid atau sudah digunakan.");
    }

    const user = await User.findByPk(payload.sub, { transaction });
    if (!user) throw new Error("User tidak ditemukan.");

    const tokens = createTokenPair(user, session.id);
    const refreshPayload = jwt.decode(tokens.refresh_token);
    session.refresh_token_hash = hashRefreshToken(tokens.refresh_token);
    session.expires_at = new Date(refreshPayload.exp * 1000);
    await session.save({ transaction });
    return tokens;
  });
};

export const createAdmin = async (data) => {
  const identity = normalizeIdentity(data);
  const user = await User.create({
    ...identity,
    password: await bcrypt.hash(identity.password, 12),
    role: "admin",
  });
  return publicUser(user);
};

export const listAllUsers = async () => {
  const users = await User.findAll({ order: [["createdAt", "DESC"]] });
  return users.map(publicUser);
};

export const updateUserRole = async (userId, role) => {
  const user = await User.findByPk(userId);
  if (!user) throw new Error("User tidak ditemukan.");
  user.role = role;
  await user.save();
  return publicUser(user);
};

export const updateProfile = async (userId, changes) => {
  const user = await User.findByPk(userId);
  if (!user) throw new Error("User tidak ditemukan.");

  if (changes.name !== undefined) user.name = changes.name.trim();
  if (changes.username !== undefined) {
    user.username = changes.username.trim().toLowerCase();
  }
  if (changes.email !== undefined) {
    user.email = changes.email.trim().toLowerCase();
  }
  if (changes.password) {
    user.password = await bcrypt.hash(changes.password, 12);
  }

  await user.save();
  return publicUser(user);
};

export const verifyAccessToken = async (token) => {
  const payload = jwt.verify(token, jwtSecret);
  if (payload.type !== "access" || !payload.sid) {
    throw new Error("Access token tidak valid.");
  }

  const session = await AuthSession.findByPk(payload.sid);
  if (
    !session
    || Number(session.user_id) !== Number(payload.sub)
    || session.revoked_at
    || new Date(session.expires_at).getTime() <= Date.now()
  ) {
    throw new Error("Access token tidak valid.");
  }

  const user = await User.findByPk(payload.sub);
  if (!user) throw new Error("User tidak ditemukan.");
  return { ...publicUser(user), sessionId: session.id };
};
