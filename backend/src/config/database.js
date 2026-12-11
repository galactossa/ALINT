import mysql from "mysql2/promise";
import { DataTypes, Sequelize } from "sequelize";
import dotenv from "dotenv";
import { getUserProgressKey } from "../utils/progressIdentity.js";

dotenv.config();

const databaseConfig = {
  host: process.env.DB_HOST || "127.0.0.1",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "alint",
};

export const sequelize = new Sequelize(
  databaseConfig.database,
  databaseConfig.user,
  databaseConfig.password,
  {
    host: databaseConfig.host,
    port: databaseConfig.port,
    dialect: "mysql",
    logging: process.env.NODE_ENV === "development" ? console.log : false,
    define: {
      charset: "utf8mb4",
      collate: "utf8mb4_unicode_ci",
      underscored: true,
    },
  },
);

const timestampColumnsByTable = {
  users: ["created_at", "updated_at"],
  modules: ["created_at", "updated_at"],
  babs: ["created_at", "updated_at"],
  sub_babs: ["created_at", "updated_at"],
  quizzes: ["created_at", "updated_at"],
  quiz_questions: ["created_at", "updated_at"],
  user_progress: ["created_at", "updated_at"],
  quiz_attempts: ["created_at"],
  feedbacks: ["created_at"],
};

const migrateTimestampColumns = async () => {
  const queryInterface = sequelize.getQueryInterface();
  const queryGenerator = queryInterface.queryGenerator;
  const changes = [];

  for (const [tableName, expectedColumns] of Object.entries(timestampColumnsByTable)) {
    const existingColumns = await queryInterface.describeTable(tableName);

    for (const columnName of expectedColumns) {
      let column = existingColumns[columnName];
      if (!column) {
        const legacyColumn = columnName === "created_at" ? "createdAt" : "updatedAt";
        if (existingColumns[legacyColumn]) {
          await queryInterface.renameColumn(tableName, legacyColumn, columnName);
          column = existingColumns[legacyColumn];
          changes.push(`${tableName}.${legacyColumn} → ${tableName}.${columnName}`);
        } else {
          await queryInterface.addColumn(tableName, columnName, {
            type: DataTypes.DATE,
            allowNull: true,
          });
          column = { allowNull: true };
          changes.push(`${tableName}.${columnName} ditambahkan`);
        }
      }

      if (column.allowNull) {
        const quotedTable = queryGenerator.quoteTable(tableName);
        const quotedColumn = queryGenerator.quoteIdentifier(columnName);
        await sequelize.query(
          `UPDATE ${quotedTable} SET ${quotedColumn} = CURRENT_TIMESTAMP WHERE ${quotedColumn} IS NULL`,
        );
        await queryInterface.changeColumn(tableName, columnName, {
          type: DataTypes.DATE,
          allowNull: false,
        });
        changes.push(`${tableName}.${columnName} dibackfill dan diubah NOT NULL`);
      }
    }
  }

  if (changes.length > 0) {
    console.info(`[DB] Migrasi timestamp: ${changes.join(", ")}`);
  }
};

const migrateModuleImageUrl = async () => {
  const queryInterface = sequelize.getQueryInterface();
  const columns = await queryInterface.describeTable("modules");
  if (!columns.image_url) {
    await queryInterface.addColumn("modules", "image_url", {
      type: DataTypes.STRING(255),
      allowNull: true,
    });
  }
};

const migrateUserProgressContentType = async () => {
  const queryInterface = sequelize.getQueryInterface();
  const columns = await queryInterface.describeTable("user_progress");
  const needsColumnChange =
    !columns.content_type
    || columns.content_type.allowNull
    || columns.content_type.defaultValue !== "sub_bab";

  if (!columns.content_type) {
    await queryInterface.addColumn("user_progress", "content_type", {
      type: DataTypes.ENUM("overview", "sub_bab", "summary", "chapter"),
      allowNull: true,
    });
  }

  if (needsColumnChange) {
    await sequelize.query(
      "UPDATE `user_progress` SET `content_type` = "
        + "CASE WHEN `sub_bab_id` IS NULL THEN 'chapter' ELSE 'sub_bab' END "
        + "WHERE `content_type` IS NULL",
    );
    await queryInterface.changeColumn("user_progress", "content_type", {
      type: DataTypes.ENUM("overview", "sub_bab", "summary", "chapter"),
      allowNull: false,
      defaultValue: "sub_bab",
    });
  }
};

const migrateUserProgressIdentity = async () => {
  const queryInterface = sequelize.getQueryInterface();
  const columns = await queryInterface.describeTable("user_progress");

  if (!columns.progress_key) {
    await queryInterface.addColumn("user_progress", "progress_key", {
      type: DataTypes.STRING(64),
      allowNull: true,
    });
  }

  const [unkeyedRows] = await sequelize.query(
    "SELECT `id`, `content_type`, `bab_id`, `sub_bab_id` "
      + "FROM `user_progress` WHERE `progress_key` IS NULL",
  );
  for (let offset = 0; offset < unkeyedRows.length; offset += 500) {
    const batch = unkeyedRows.slice(offset, offset + 500);
    const cases = [];
    const ids = [];
    const replacements = [];

    for (const row of batch) {
      const contentId = row.content_type === "sub_bab"
        ? row.sub_bab_id
        : row.bab_id;
      if (!row.content_type || contentId == null) {
        throw new Error(
          `Migrasi user_progress dihentikan: baris ${row.id} tidak memiliki identitas konten yang valid.`,
        );
      }
      cases.push("WHEN ? THEN ?");
      replacements.push(
        row.id,
        getUserProgressKey(row.content_type, row.bab_id, row.sub_bab_id),
      );
      ids.push(row.id);
    }

    replacements.push(...ids);
    await sequelize.query(
      "UPDATE `user_progress` SET `progress_key` = CASE `id` "
        + `${cases.join(" ")} END WHERE \`id\` IN (${ids.map(() => "?").join(", ")})`,
      { replacements },
    );
  }

  const [unresolvedRows] = await sequelize.query(
    "SELECT `id` FROM `user_progress` WHERE `progress_key` IS NULL LIMIT 1",
  );
  if (unresolvedRows.length > 0) {
    throw new Error(
      "Migrasi user_progress dihentikan: progress_key belum berhasil diisi untuk semua baris.",
    );
  }

  const [duplicates] = await sequelize.query(
    "SELECT `user_id`, `progress_key`, COUNT(*) AS `record_count` "
      + "FROM `user_progress` GROUP BY `user_id`, `progress_key` "
      + "HAVING COUNT(*) > 1 LIMIT 1",
  );
  if (duplicates.length > 0) {
    throw new Error(
      "Migrasi user_progress dihentikan: ditemukan baris progres duplikat. "
        + "Tinjau dan gabungkan data duplikat sebelum menjalankan aplikasi.",
    );
  }

  const updatedColumns = await queryInterface.describeTable("user_progress");
  if (updatedColumns.progress_key.allowNull) {
    await queryInterface.changeColumn("user_progress", "progress_key", {
      type: DataTypes.STRING(64),
      allowNull: false,
    });
  }

  const indexes = await queryInterface.showIndex("user_progress");
  const hasUniqueProgressIndex = indexes.some((index) => (
    index.unique
    && index.fields.map((field) => field.attribute || field.name).join(",")
      === "user_id,progress_key"
  ));
  if (!hasUniqueProgressIndex) {
    await queryInterface.addIndex(
      "user_progress",
      ["user_id", "progress_key"],
      { unique: true, name: "user_progress_user_key_unique" },
    );
  }
};

const migrateQuizColumns = async () => {
  const queryInterface = sequelize.getQueryInterface();
  const questionColumns = await queryInterface.describeTable("quiz_questions");
  const questionTargetColumns = {
    target_chapter_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: { model: "babs", key: "id" },
      onDelete: "SET NULL",
    },
    target_subchapter_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: { model: "sub_babs", key: "id" },
      onDelete: "SET NULL",
    },
  };
  for (const [columnName, definition] of Object.entries(questionTargetColumns)) {
    if (!questionColumns[columnName]) {
      await queryInterface.addColumn("quiz_questions", columnName, definition);
    }
  }

  const attemptColumns = await queryInterface.describeTable("quiz_attempts");
  if (!attemptColumns.chapter_id) {
    await queryInterface.addColumn("quiz_attempts", "chapter_id", {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: { model: "babs", key: "id" },
      onDelete: "SET NULL",
    });
  }
  if (!attemptColumns.questions_snapshot) {
    await queryInterface.addColumn("quiz_attempts", "questions_snapshot", {
      type: DataTypes.JSON,
      allowNull: true,
    });
  }
  if (!attemptColumns.answers) {
    await queryInterface.addColumn("quiz_attempts", "answers", {
      type: DataTypes.JSON,
      allowNull: true,
    });
    await sequelize.query(
      "UPDATE `quiz_attempts` SET `answers` = `answers_detail` "
        + "WHERE `answers` IS NULL AND `answers_detail` IS NOT NULL",
    );
  }
  if (!attemptColumns.submitted_at) {
    await queryInterface.addColumn("quiz_attempts", "submitted_at", {
      type: DataTypes.DATE,
      allowNull: true,
    });
  }
  const updatedAttemptColumns = await queryInterface.describeTable("quiz_attempts");
  if (updatedAttemptColumns.submitted_at.allowNull) {
    await sequelize.query(
      "UPDATE `quiz_attempts` SET `submitted_at` = "
        + "COALESCE(`completed_at`, `created_at`, CURRENT_TIMESTAMP) "
        + "WHERE `submitted_at` IS NULL",
    );
    await queryInterface.changeColumn("quiz_attempts", "submitted_at", {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    });
  }
  await sequelize.query(
    "UPDATE `quiz_attempts` AS attempt "
      + "INNER JOIN `quizzes` AS quiz ON quiz.`id` = attempt.`quiz_id` "
      + "SET attempt.`chapter_id` = quiz.`bab_id` "
      + "WHERE attempt.`chapter_id` IS NULL AND quiz.`type` = 'mini_quiz' "
      + "AND quiz.`bab_id` IS NOT NULL",
  );
};

const migrateExamSessionSnapshot = async () => {
  const queryInterface = sequelize.getQueryInterface();
  const columns = await queryInterface.describeTable("exam_sessions");
  if (!columns.question_snapshot) {
    await queryInterface.addColumn("exam_sessions", "question_snapshot", {
      type: DataTypes.JSON,
      allowNull: true,
    });
  }
};

export const initializeDatabase = async () => {
  const connection = await mysql.createConnection({
    host: databaseConfig.host,
    port: databaseConfig.port,
    user: databaseConfig.user,
    password: databaseConfig.password,
  });

  try {
    const databaseName = databaseConfig.database.replace(/`/g, "``");
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${databaseName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );
  } finally {
    await connection.end();
  }

  await sequelize.authenticate();
  await sequelize.sync();
  await migrateModuleImageUrl();
  await migrateTimestampColumns();
  await migrateUserProgressContentType();
  await migrateUserProgressIdentity();
  await migrateQuizColumns();
  await migrateExamSessionSnapshot();
};

export default sequelize;
