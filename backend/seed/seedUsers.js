import bcrypt from "bcryptjs";
import { Op } from "sequelize";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { initializeDatabase, sequelize } from "../src/config/database.js";
import { User } from "../src/models/index.js";
import logger from "../src/utils/logger.js";

const getConfiguredAccount = (role, prefix, defaultName, required) => {
  const username = process.env[`${prefix}_USERNAME`]?.trim();
  const email = process.env[`${prefix}_EMAIL`]?.trim().toLowerCase();
  const password = process.env[`${prefix}_PASSWORD`];
  const configured = [username, email, password].some(Boolean);

  if (!configured && !required) return null;
  if (!username || !email || !password) {
    throw new Error(`${prefix}_USERNAME, ${prefix}_EMAIL, dan ${prefix}_PASSWORD wajib diatur bersama.`);
  }
  if (password.length < 16) {
    throw new Error(`${prefix}_PASSWORD harus memiliki minimal 16 karakter.`);
  }

  return {
    name: process.env[`${prefix}_NAME`]?.trim() || defaultName,
    username,
    email,
    password,
    role,
  };
};

export const seedDefaultAccounts = async () => {
  if (process.env.SEED_DEFAULT_ACCOUNTS !== "true") {
    throw new Error("Set SEED_DEFAULT_ACCOUNTS=true untuk menjalankan seeder akun secara eksplisit.");
  }

  const defaultAccounts = [
    getConfiguredAccount("admin", "BOOTSTRAP_ADMIN", "Super Admin", true),
    getConfiguredAccount("mahasiswa", "BOOTSTRAP_STUDENT", "Mahasiswa", false),
  ].filter(Boolean);

  for (const account of defaultAccounts) {
    const existing = await User.findOne({
      where: {
        [Op.or]: [
          { email: account.email },
          { username: account.username },
        ],
      },
    });
    if (existing) continue;

    const password = await bcrypt.hash(account.password, 12);
    await User.create({ ...account, password });
    logger.success(`Akun default ${account.role} berhasil dibuat.`);
  }
};

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  try {
    await initializeDatabase();
    await seedDefaultAccounts();
  } catch (err) {
    logger.error("Seeder akun gagal:", err.message);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}
