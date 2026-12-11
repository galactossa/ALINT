import { Op } from "sequelize";
import {
  Bab,
  Quiz,
  QuizAttempt,
  SubBab,
  UserModuleProgress,
  UserProgress,
} from "../models/index.js";

export { getUserProgressKey } from "./progressIdentity.js";

export const FINAL_EXAM_LOCK_MESSAGE =
  "Selesaikan seluruh materi dan Mini Quiz di modul ini untuk membuka Final Exam";

export const updateUserModulePosition = ({
  userId,
  moduleId,
  chapterId,
  subchapterId = null,
  transaction,
}) => UserModuleProgress.upsert(
  {
    user_id: userId,
    module_id: moduleId,
    last_chapter_id: chapterId,
    last_subchapter_id: subchapterId,
  },
  { transaction },
);

export const hasCompletedModuleForFinalExam = async (
  userId,
  moduleId,
  transaction,
) => {
  const [chapters, miniQuizzes] = await Promise.all([
    Bab.findAll({
      where: { module_id: moduleId },
      attributes: ["id"],
      include: [{
        model: SubBab,
        as: "sub_babs",
        attributes: ["id"],
        required: false,
      }],
      transaction,
    }),
    Quiz.findAll({
      where: { module_id: moduleId, type: "mini_quiz" },
      attributes: ["id", "bab_id"],
      raw: true,
      transaction,
    }),
  ]);
  const subchapterIds = chapters.flatMap((chapter) =>
    (chapter.sub_babs || []).map((subchapter) => subchapter.id),
  );
  const chapterIds = chapters.map((chapter) => chapter.id);
  const miniQuizIds = miniQuizzes.map((quiz) => quiz.id);
  if (!chapterIds.length || !subchapterIds.length || !miniQuizIds.length) return false;

  const [
    completedIntroductions,
    completedSubchapters,
    completedQuizzes,
    incompleteChapterProgress,
  ] = await Promise.all([
    UserProgress.findAll({
      where: {
        user_id: userId,
        bab_id: chapterIds,
        content_type: "overview",
        status: "completed",
      },
      attributes: ["bab_id"],
      raw: true,
      transaction,
    }),
    UserProgress.findAll({
      where: {
        user_id: userId,
        sub_bab_id: subchapterIds,
        content_type: "sub_bab",
        status: "completed",
      },
      attributes: ["sub_bab_id"],
      raw: true,
      transaction,
    }),
    QuizAttempt.findAll({
      where: { user_id: userId, quiz_id: miniQuizIds },
      attributes: ["quiz_id"],
      raw: true,
      transaction,
    }),
    UserProgress.findAll({
      where: {
        user_id: userId,
        bab_id: chapterIds,
        content_type: "chapter",
        status: { [Op.ne]: "completed" },
      },
      attributes: ["bab_id"],
      raw: true,
      transaction,
    }),
  ]);
  const completedSubchapterIds = new Set(
    completedSubchapters.map((progress) => progress.sub_bab_id),
  );
  const completedIntroductionChapterIds = new Set(
    completedIntroductions.map((progress) => progress.bab_id),
  );
  const completedQuizIds = new Set(
    completedQuizzes.map((attempt) => attempt.quiz_id),
  );
  const resetChapterIds = new Set(
    incompleteChapterProgress.map((progress) => progress.bab_id),
  );
  for (const quiz of miniQuizzes) {
    if (resetChapterIds.has(quiz.bab_id)) completedQuizIds.delete(quiz.id);
  }
  return chapterIds.every((id) => completedIntroductionChapterIds.has(id))
    && subchapterIds.every((id) => completedSubchapterIds.has(id))
    && miniQuizIds.every((id) => completedQuizIds.has(id));
};
