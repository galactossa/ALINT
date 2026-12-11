import { sequelize } from "../config/database.js";
import {
  Bab,
  Module,
  Quiz,
  QuizAttempt,
  SubBab,
  UserModuleProgress,
  UserProgress,
} from "../models/index.js";
import { getRequestUserId } from "../utils/requestUser.js";
import { success, error } from "../utils/response.js";
import {
  getUserProgressKey,
  updateUserModulePosition,
} from "../utils/moduleProgress.js";

const recordProgress = async (req, res, forcedSubBabId = null) => {
  const userId = getRequestUserId(req);
  if (!userId) return error(res, "Autentikasi diperlukan.", 401);

  const body = req.body || {};
  const contentType = forcedSubBabId
    ? "sub_bab"
    : body.content_type || (body.sub_bab_id ? "sub_bab" : null);
  const status = forcedSubBabId ? "completed" : body.status;
  if (!["in_progress", "completed"].includes(status)) {
    return error(res, "Status harus 'in_progress' atau 'completed'.", 422);
  }

  let bab;
  let subBab = null;
  if (contentType === "sub_bab") {
    const subBabId = Number(forcedSubBabId || body.sub_bab_id);
    if (!Number.isInteger(subBabId) || subBabId < 1) {
      return error(res, "sub_bab_id wajib diisi dengan ID yang valid.", 422);
    }
    subBab = await SubBab.findByPk(subBabId, {
      include: [{ model: Bab, as: "bab", attributes: ["id", "module_id"] }],
    });
    if (!subBab) return error(res, "Sub-bab tidak ditemukan.", 404);
    bab = subBab.bab;
    if (!bab) return error(res, "Bab untuk sub-bab ini tidak ditemukan.", 422);
  } else if (["overview", "summary"].includes(contentType)) {
    const babId = Number(body.bab_id);
    if (!Number.isInteger(babId) || babId < 1) {
      return error(res, "bab_id wajib diisi dengan ID yang valid.", 422);
    }
    bab = await Bab.findByPk(babId);
    if (!bab) return error(res, "Bab tidak ditemukan.", 404);
  } else {
    return error(
      res,
      "content_type harus 'overview', 'sub_bab', atau 'summary'.",
      422,
    );
  }

  const accessedAt = new Date();
  const where = {
    user_id: userId,
    bab_id: bab.id,
    sub_bab_id: subBab?.id || null,
    content_type: contentType,
    progress_key: getUserProgressKey(contentType, bab.id, subBab?.id || null),
  };
  const progress = await sequelize.transaction(async (transaction) => {
    const [record, created] = await UserProgress.findOrCreate({
      where: {
        user_id: userId,
        progress_key: where.progress_key,
      },
      defaults: {
        ...where,
        module_id: bab.module_id,
        status,
        last_accessed_at: accessedAt,
        completed_at: status === "completed" ? accessedAt : null,
      },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!created) {
      record.status = record.status === "completed" ? "completed" : status;
      record.module_id = bab.module_id;
      record.last_accessed_at = accessedAt;
      record.completed_at = record.status === "completed"
        ? record.completed_at || accessedAt
        : null;
      await record.save({ transaction });
    }

    await updateUserModulePosition({
      userId,
      moduleId: bab.module_id,
      chapterId: bab.id,
      subchapterId: subBab?.id || null,
      transaction,
    });
    return record;
  });

  return success(
    res,
    progress,
    `Progres ${contentType} ditandai sebagai ${progress.status}.`,
  );
};

export const recordSubBabProgress = (req, res) =>
  recordProgress(req, res, req.params.subBabId || null);

export const recordChapterSectionProgress = (req, res) =>
  recordProgress(req, res);

export const resetModuleProgress = async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return error(res, "Autentikasi diperlukan.", 401);

  const moduleId = Number(req.params.moduleId);
  if (!Number.isInteger(moduleId) || moduleId < 1) {
    return error(res, "moduleId wajib diisi dengan ID yang valid.", 422);
  }
  const module = await Module.findByPk(moduleId, { attributes: ["id"] });
  if (!module) return error(res, "Modul tidak ditemukan.", 404);

  const deleted = await sequelize.transaction(async (transaction) => {
    const miniQuizzes = await Quiz.findAll({
      where: { module_id: moduleId, type: "mini_quiz" },
      attributes: ["id", "bab_id"],
      transaction,
    });
    const readingRecords = await UserProgress.destroy({
      where: { user_id: userId, module_id: moduleId },
      transaction,
    });
    for (const quiz of miniQuizzes) {
      const where = {
        user_id: userId,
        module_id: moduleId,
        bab_id: quiz.bab_id,
        sub_bab_id: null,
        content_type: "chapter",
        progress_key: getUserProgressKey("chapter", quiz.bab_id),
      };
      const [chapterProgress, created] = await UserProgress.findOrCreate({
        where,
        defaults: {
          ...where,
          status: "in_progress",
          last_accessed_at: new Date(),
          completed_at: null,
        },
        transaction,
      });
      if (!created) {
        chapterProgress.status = "in_progress";
        chapterProgress.last_accessed_at = new Date();
        chapterProgress.completed_at = null;
        await chapterProgress.save({ transaction });
      }
    }
    await UserModuleProgress.destroy({
      where: { user_id: userId, module_id: moduleId },
      transaction,
    });

    const quizAttemptsPreserved = miniQuizzes.length
      ? await QuizAttempt.count({
          where: {
            user_id: userId,
            quiz_id: miniQuizzes.map((quiz) => quiz.id),
          },
          transaction,
        })
      : 0;
    return { readingRecords, quizAttemptsPreserved };
  });

  return success(
    res,
    deleted,
    "Progres bacaan dan status Mini Quiz modul berhasil diatur ulang; riwayat percobaan tetap tersimpan.",
  );
};

export const completeSubBab = recordSubBabProgress;
