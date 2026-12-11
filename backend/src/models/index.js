import { DataTypes } from "sequelize";
import { sequelize } from "../config/database.js";

export const User = sequelize.define(
  "User",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.STRING(120), allowNull: false },
    username: { type: DataTypes.STRING(50), allowNull: false, unique: true },
    email: {
      type: DataTypes.STRING(255),
      allowNull: false,
      unique: true,
      validate: { isEmail: true },
    },
    password: { type: DataTypes.STRING(255), allowNull: false },
    role: {
      type: DataTypes.ENUM("admin", "mahasiswa"),
      allowNull: false,
      defaultValue: "mahasiswa",
    },
  },
  { tableName: "users", timestamps: true },
);

export const Module = sequelize.define(
  "Module",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    module_number: { type: DataTypes.INTEGER, allowNull: false, unique: true },
    title: { type: DataTypes.STRING(255), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true },
    summary: { type: DataTypes.TEXT, allowNull: true },
    image_url: { type: DataTypes.STRING(255), allowNull: true },
    order_index: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  },
  { tableName: "modules", timestamps: true },
);

export const Bab = sequelize.define(
  "Bab",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    module_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "modules", key: "id" },
      onDelete: "CASCADE",
    },
    title: { type: DataTypes.STRING(255), allowNull: false },
    overview: { type: DataTypes.TEXT, allowNull: true },
    summary: { type: DataTypes.TEXT, allowNull: true },
    order_index: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  },
  { tableName: "babs", timestamps: true },
);

export const SubBab = sequelize.define(
  "SubBab",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    bab_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "babs", key: "id" },
      onDelete: "CASCADE",
    },
    title: { type: DataTypes.STRING(255), allowNull: false },
    content: { type: DataTypes.TEXT("long"), allowNull: true },
    order_index: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  },
  { tableName: "sub_babs", timestamps: true },
);

export const Quiz = sequelize.define(
  "Quiz",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    module_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "modules", key: "id" },
      onDelete: "CASCADE",
    },
    bab_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: { model: "babs", key: "id" },
      onDelete: "SET NULL",
    },
    title: { type: DataTypes.STRING(255), allowNull: false },
    type: {
      type: DataTypes.ENUM("mini_quiz", "final_exam"),
      allowNull: false,
    },
    duration_minutes: {
      type: DataTypes.INTEGER,
      allowNull: true,
      defaultValue: 40,
      validate: { min: 1 },
    },
  },
  {
    tableName: "quizzes",
    timestamps: true,
    hooks: {
      beforeValidate: (quiz) => {
        if (quiz.type === "final_exam") {
          if (
            quiz.duration_minutes === undefined ||
            quiz.duration_minutes === null ||
            quiz.duration_minutes === ""
          ) {
            quiz.duration_minutes = 40;
          } else {
            quiz.duration_minutes = Number(quiz.duration_minutes);
          }
        } else if (quiz.type === "mini_quiz") {
          quiz.duration_minutes = null;
        }
      },
    },
  },
);

export const QuizQuestion = sequelize.define(
  "QuizQuestion",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    quiz_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "quizzes", key: "id" },
      onDelete: "CASCADE",
    },
    question_text: { type: DataTypes.TEXT, allowNull: false },
    option_a: { type: DataTypes.TEXT, allowNull: false },
    option_b: { type: DataTypes.TEXT, allowNull: false },
    option_c: { type: DataTypes.TEXT, allowNull: false },
    option_d: { type: DataTypes.TEXT, allowNull: false },
    correct_option: {
      type: DataTypes.ENUM("A", "B", "C", "D"),
      allowNull: false,
    },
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
    explanation: { type: DataTypes.TEXT, allowNull: true },
    example_similar: { type: DataTypes.TEXT, allowNull: true },
    order_index: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  },
  { tableName: "quiz_questions", timestamps: true },
);

export const UserProgress = sequelize.define(
  "UserProgress",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "users", key: "id" },
      onDelete: "CASCADE",
    },
    module_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "modules", key: "id" },
      onDelete: "CASCADE",
    },
    bab_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "babs", key: "id" },
      onDelete: "CASCADE",
    },
    sub_bab_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: { model: "sub_babs", key: "id" },
      onDelete: "CASCADE",
    },
    content_type: {
      type: DataTypes.ENUM("overview", "sub_bab", "summary", "chapter"),
      allowNull: false,
      defaultValue: "sub_bab",
    },
    progress_key: { type: DataTypes.STRING(64), allowNull: false },
    status: {
      type: DataTypes.ENUM("in_progress", "completed"),
      allowNull: false,
      defaultValue: "in_progress",
    },
    last_accessed_at: { type: DataTypes.DATE, allowNull: true },
    completed_at: { type: DataTypes.DATE, allowNull: true },
  },
  {
    tableName: "user_progress",
    timestamps: true,
  },
);

export const UserModuleProgress = sequelize.define(
  "UserModuleProgress",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "users", key: "id" },
      onDelete: "CASCADE",
    },
    module_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "modules", key: "id" },
      onDelete: "CASCADE",
    },
    last_chapter_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: { model: "babs", key: "id" },
      onDelete: "SET NULL",
    },
    last_subchapter_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: { model: "sub_babs", key: "id" },
      onDelete: "SET NULL",
    },
  },
  {
    tableName: "user_module_progress",
    timestamps: true,
    indexes: [{ unique: true, fields: ["user_id", "module_id"] }],
  },
);

export const QuizAttempt = sequelize.define(
  "QuizAttempt",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "users", key: "id" },
      onDelete: "CASCADE",
    },
    quiz_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "quizzes", key: "id" },
      onDelete: "CASCADE",
    },
    chapter_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: { model: "babs", key: "id" },
      onDelete: "SET NULL",
    },
    attempt_number: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1,
    },
    score: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    correct_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    wrong_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    duration_seconds: { type: DataTypes.INTEGER, allowNull: true },
    avatar_variant: { type: DataTypes.STRING(50), allowNull: true },
    answers_detail: { type: DataTypes.JSON, allowNull: true },
    answers: { type: DataTypes.JSON, allowNull: true },
    questions_snapshot: { type: DataTypes.JSON, allowNull: true },
    completed_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    submitted_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  { tableName: "quiz_attempts", timestamps: true, updatedAt: false },
);

export const AuthSession = sequelize.define(
  "AuthSession",
  {
    id: { type: DataTypes.UUID, primaryKey: true },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "users", key: "id" },
      onDelete: "CASCADE",
    },
    refresh_token_hash: { type: DataTypes.STRING(64), allowNull: false },
    expires_at: { type: DataTypes.DATE, allowNull: false },
    revoked_at: { type: DataTypes.DATE, allowNull: true },
  },
  {
    tableName: "auth_sessions",
    timestamps: true,
    indexes: [{ fields: ["user_id", "revoked_at"] }],
  },
);

export const ExamSession = sequelize.define(
  "ExamSession",
  {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "users", key: "id" },
      onDelete: "CASCADE",
    },
    quiz_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "quizzes", key: "id" },
      onDelete: "CASCADE",
    },
    attempt_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      unique: true,
      references: { model: "quiz_attempts", key: "id" },
      onDelete: "SET NULL",
    },
    question_ids: { type: DataTypes.JSON, allowNull: false },
    question_snapshot: { type: DataTypes.JSON, allowNull: true },
    duration_minutes: { type: DataTypes.INTEGER, allowNull: true },
    started_at: { type: DataTypes.DATE, allowNull: false },
    expires_at: { type: DataTypes.DATE, allowNull: false },
    submitted_at: { type: DataTypes.DATE, allowNull: true },
    status: {
      type: DataTypes.ENUM("active", "expired", "submitted"),
      allowNull: false,
      defaultValue: "active",
    },
  },
  {
    tableName: "exam_sessions",
    timestamps: true,
    indexes: [{ fields: ["user_id", "quiz_id", "status"] }],
  },
);

export const Feedback = sequelize.define(
  "Feedback",
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "users", key: "id" },
      onDelete: "CASCADE",
    },
    rating: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: { min: 1, max: 5 },
    },
    comment: { type: DataTypes.TEXT, allowNull: true },
  },
  { tableName: "feedbacks", timestamps: true, updatedAt: false },
);

// Relationships
Module.hasMany(Bab, { foreignKey: "module_id", as: "babs" });
Bab.belongsTo(Module, { foreignKey: "module_id", as: "module" });

Bab.hasMany(SubBab, { foreignKey: "bab_id", as: "sub_babs" });
SubBab.belongsTo(Bab, { foreignKey: "bab_id", as: "bab" });

Module.hasMany(Quiz, { foreignKey: "module_id", as: "quizzes" });
Quiz.belongsTo(Module, { foreignKey: "module_id", as: "module" });

Bab.hasMany(Quiz, { foreignKey: "bab_id", as: "quizzes" });
Quiz.belongsTo(Bab, { foreignKey: "bab_id", as: "bab" });

Quiz.hasMany(QuizQuestion, { foreignKey: "quiz_id", as: "quiz_questions" });
QuizQuestion.belongsTo(Quiz, { foreignKey: "quiz_id", as: "quiz" });

User.hasMany(UserProgress, { foreignKey: "user_id" });
UserProgress.belongsTo(User, { foreignKey: "user_id" });
User.hasMany(UserModuleProgress, { foreignKey: "user_id", as: "module_progress" });
UserModuleProgress.belongsTo(User, { foreignKey: "user_id", as: "user" });
Module.hasMany(UserProgress, { foreignKey: "module_id" });
UserProgress.belongsTo(Module, { foreignKey: "module_id", as: "module" });
Module.hasMany(UserModuleProgress, { foreignKey: "module_id", as: "user_progress" });
UserModuleProgress.belongsTo(Module, { foreignKey: "module_id", as: "module" });
Bab.hasMany(UserProgress, { foreignKey: "bab_id" });
UserProgress.belongsTo(Bab, { foreignKey: "bab_id", as: "bab" });
SubBab.hasMany(UserProgress, { foreignKey: "sub_bab_id" });
UserProgress.belongsTo(SubBab, { foreignKey: "sub_bab_id", as: "sub_bab" });

User.hasMany(QuizAttempt, { foreignKey: "user_id" });
QuizAttempt.belongsTo(User, { foreignKey: "user_id" });
Quiz.hasMany(QuizAttempt, { foreignKey: "quiz_id" });
QuizAttempt.belongsTo(Quiz, { foreignKey: "quiz_id" });
Bab.hasMany(QuizAttempt, { foreignKey: "chapter_id", as: "quiz_attempts" });
QuizAttempt.belongsTo(Bab, { foreignKey: "chapter_id", as: "chapter" });

User.hasMany(AuthSession, { foreignKey: "user_id", as: "auth_sessions" });
AuthSession.belongsTo(User, { foreignKey: "user_id", as: "user" });
User.hasMany(ExamSession, { foreignKey: "user_id", as: "exam_sessions" });
ExamSession.belongsTo(User, { foreignKey: "user_id", as: "user" });
Quiz.hasMany(ExamSession, { foreignKey: "quiz_id", as: "exam_sessions" });
ExamSession.belongsTo(Quiz, { foreignKey: "quiz_id", as: "quiz" });
QuizAttempt.hasOne(ExamSession, { foreignKey: "attempt_id", as: "exam_session" });
ExamSession.belongsTo(QuizAttempt, { foreignKey: "attempt_id", as: "attempt" });

User.hasMany(Feedback, { foreignKey: "user_id" });
Feedback.belongsTo(User, { foreignKey: "user_id" });
