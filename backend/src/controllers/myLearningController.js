import { Bab, Module, Quiz, QuizAttempt, SubBab, UserProgress } from "../models/index.js";
import { getRequestUserId } from "../utils/requestUser.js";
import { success, error } from "../utils/response.js";

const latestDate = (values) => values
  .filter(Boolean)
  .map((value) => new Date(value))
  .sort((left, right) => right.getTime() - left.getTime())[0] || null;

const sortByDate = (items, field) => items.sort(
  (left, right) => new Date(right[field] || 0) - new Date(left[field] || 0),
);

export const getMyLearning = async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return error(res, "Autentikasi diperlukan.", 401);

  const [progressRecords, attempts, modules] = await Promise.all([
    UserProgress.findAll({ where: { user_id: userId } }),
    QuizAttempt.findAll({
      where: { user_id: userId },
      order: [["score", "DESC"], ["completed_at", "DESC"]],
    }),
    Module.findAll({
      include: [
        {
          model: Bab,
          as: "babs",
          include: [
            { model: SubBab, as: "sub_babs" },
            { model: Quiz, as: "quizzes" },
          ],
        },
        {
          model: Quiz,
          as: "quizzes",
          where: { bab_id: null },
          required: false,
        },
      ],
      order: [["order_index", "ASC"]],
    }),
  ]);

  const progressBySubBab = new Map();
  const progressByBab = new Map();
  const progressBySection = new Map();
  const bestAttemptByQuiz = new Map();
  const attemptsByQuiz = new Map();
  for (const progress of progressRecords) {
    if (progress.content_type === "sub_bab" && progress.sub_bab_id) {
      progressBySubBab.set(progress.sub_bab_id, progress);
    } else if (progress.content_type === "chapter") {
      progressByBab.set(progress.bab_id, progress);
    } else if (["overview", "summary"].includes(progress.content_type)) {
      progressBySection.set(
        `${progress.content_type}:${progress.bab_id}`,
        progress,
      );
    }
  }
  for (const attempt of attempts) {
    if (!bestAttemptByQuiz.has(attempt.quiz_id)) {
      bestAttemptByQuiz.set(attempt.quiz_id, attempt);
    }
    if (!attemptsByQuiz.has(attempt.quiz_id)) attemptsByQuiz.set(attempt.quiz_id, []);
    attemptsByQuiz.get(attempt.quiz_id).push(attempt);
  }

  const inProgress = [];
  const completed = [];
  const activity = [];
  const moduleProgress = [];
  const resetChapterIds = new Set(
    [...progressByBab.values()]
      .filter((progress) => progress.status !== "completed")
      .map((progress) => progress.bab_id),
  );
  const isQuizComplete = (quiz) => (
    bestAttemptByQuiz.has(quiz.id)
    && !(quiz.type === "mini_quiz" && resetChapterIds.has(quiz.bab_id))
  );
  const addHistoryItem = (item) => {
    (item.status === "completed" ? completed : inProgress).push(item);
  };

  for (const moduleModel of modules) {
    const module = moduleModel.toJSON();
    const babs = module.babs || [];
    const moduleQuizzes = [
      ...(module.quizzes || []),
      ...babs.flatMap((bab) => bab.quizzes || []),
    ];
    const allSubBabs = babs.flatMap((bab) => bab.sub_babs || []);
    const moduleProgressRecords = progressRecords.filter(
      (record) => record.module_id === module.id,
    );
    const moduleAttempts = moduleQuizzes.flatMap(
      (quiz) => attemptsByQuiz.get(quiz.id) || [],
    );
    const finalExamQuizIds = new Set(
      (module.quizzes || [])
        .filter((quiz) => quiz.type === "final_exam")
        .map((quiz) => quiz.id),
    );
    const finalExamAttempts = moduleAttempts.filter((attempt) =>
      finalExamQuizIds.has(attempt.quiz_id),
    );
    const moduleIsActive = moduleProgressRecords.length > 0 || moduleAttempts.length > 0;
    const moduleUnits = [
      ...babs.flatMap((bab) => [
        progressBySection.get(`overview:${bab.id}`)?.status === "completed",
        ...(bab.summary?.trim()
          ? [progressBySection.get(`summary:${bab.id}`)?.status === "completed"]
          : []),
      ]),
      ...allSubBabs.map((subBab) => progressBySubBab.get(subBab.id)?.status === "completed"),
      ...moduleQuizzes.map(isQuizComplete),
    ];
    const chapterProgress = babs.map((bab) => {
      const chapterQuizzes = bab.quizzes || [];
      const units = [
        progressBySection.get(`overview:${bab.id}`)?.status === "completed",
        ...(bab.sub_babs || []).map(
          (subBab) => progressBySubBab.get(subBab.id)?.status === "completed",
        ),
        ...(bab.summary?.trim()
          ? [progressBySection.get(`summary:${bab.id}`)?.status === "completed"]
          : []),
        ...chapterQuizzes.map(isQuizComplete),
      ];
      return {
        id: bab.id,
        title: bab.title,
        completed: units.length > 0 && units.every(Boolean),
        completed_units: units.filter(Boolean).length,
        total_units: units.length,
      };
    });
    const quizSummaries = moduleQuizzes.map((quiz) => {
      const quizAttempts = attemptsByQuiz.get(quiz.id) || [];
      const latestAttempt = quizAttempts.reduce(
        (latest, attempt) => (
          !latest
          || new Date(attempt.completed_at) > new Date(latest.completed_at)
            ? attempt
            : latest
        ),
        null,
      );
      const bab = babs.find((item) => item.id === quiz.bab_id);
      return {
        id: quiz.id,
        title: quiz.title,
        type: quiz.type,
        module_id: module.id,
        module_title: module.title,
        module_number: module.module_number,
        bab_id: bab?.id ?? null,
        bab_title: bab?.title ?? null,
        attempt_count: quizAttempts.length,
        attempt_id: latestAttempt?.id ?? null,
        score: latestAttempt?.score ?? null,
        completed_at: latestAttempt?.completed_at ?? null,
      };
    });
    moduleProgress.push({
      module_id: module.id,
      module_number: module.module_number,
      title: module.title,
      total_chapters: babs.length,
      completed_chapters: chapterProgress.filter((chapter) => chapter.completed).length,
      final_exam_score: finalExamAttempts.length
        ? Math.max(...finalExamAttempts.map((attempt) => attempt.score))
        : null,
      chapters: chapterProgress,
      quizzes: quizSummaries,
    });

    for (const record of moduleProgressRecords) {
      const bab = babs.find((item) => item.id === record.bab_id);
      if (!bab) continue;

      const subBab = (bab.sub_babs || []).find(
        (item) => item.id === record.sub_bab_id,
      );
      const activityAt = record.last_accessed_at || record.completed_at;
      if (!activityAt) continue;

      activity.push({
        id: `progress-${record.id}`,
        type: "material",
        title: subBab?.title || bab.title,
        module_id: module.id,
        module_title: module.title,
        module_number: module.module_number,
        bab_id: bab.id,
        bab_title: bab.title,
        content_type: record.content_type,
        occurred_at: activityAt,
      });
    }

    for (const quiz of moduleQuizzes) {
      const bab = babs.find((item) => item.id === quiz.bab_id);
      for (const attempt of attemptsByQuiz.get(quiz.id) || []) {
        activity.push({
          id: `attempt-${attempt.id}`,
          type: quiz.type,
          title: quiz.title,
          module_id: module.id,
          module_title: module.title,
          module_number: module.module_number,
          bab_id: bab?.id ?? null,
          bab_title: bab?.title ?? null,
          score: attempt.score,
          attempt_id: attempt.id,
          occurred_at: attempt.completed_at,
        });
      }
    }

    if (moduleIsActive) {
      const moduleCompleted = moduleUnits.length > 0 && moduleUnits.every(Boolean);
      const moduleScores = (module.quizzes || [])
        .filter((quiz) => quiz.type === "final_exam")
        .map((quiz) => bestAttemptByQuiz.get(quiz.id)?.score)
        .filter((score) => score !== undefined);
      const item = {
        type: "module",
        id: module.id,
        title: module.title,
        module_id: module.id,
        module_title: module.title,
        module_number: module.module_number,
        status: moduleCompleted ? "completed" : "in_progress",
        completed_at: moduleCompleted
          ? latestDate([
            ...moduleProgressRecords.map((record) => record.completed_at),
            ...moduleAttempts.map((attempt) => attempt.completed_at),
          ])
          : null,
        last_accessed_at: latestDate(
          moduleProgressRecords.map((record) => record.last_accessed_at),
        ),
        score: moduleScores.length ? Math.max(...moduleScores) : null,
      };
      addHistoryItem(item);
    }

    for (const bab of babs) {
      const subBabs = bab.sub_babs || [];
      const miniQuizzes = (bab.quizzes || []).filter((quiz) => quiz.type === "mini_quiz");
      const babProgress = progressByBab.get(bab.id);
      const overviewProgress = progressBySection.get(`overview:${bab.id}`);
      const summaryProgress = progressBySection.get(`summary:${bab.id}`);
      const babSubProgress = subBabs
        .map((subBab) => progressBySubBab.get(subBab.id))
        .filter(Boolean);
      const babAttempts = miniQuizzes.flatMap(
        (quiz) => attemptsByQuiz.get(quiz.id) || [],
      );
      const babActive = !!babProgress
        || !!overviewProgress
        || !!summaryProgress
        || babSubProgress.length > 0
        || babAttempts.length > 0;
      const babUnits = [
        overviewProgress?.status === "completed",
        ...subBabs.map((subBab) => progressBySubBab.get(subBab.id)?.status === "completed"),
        summaryProgress?.status === "completed",
        ...miniQuizzes.map((quiz) => bestAttemptByQuiz.has(quiz.id)),
      ];
      const babCompleted = (babUnits.length > 0 && babUnits.every(Boolean))
        || (babUnits.length === 0 && babProgress?.status === "completed");

      if (babActive) {
        addHistoryItem({
          type: "bab",
          id: bab.id,
          title: bab.title,
          module_id: module.id,
          module_title: module.title,
          module_number: module.module_number,
          bab_id: bab.id,
          bab_title: bab.title,
          status: babCompleted ? "completed" : "in_progress",
          completed_at: babCompleted
            ? latestDate([
              babProgress?.completed_at,
              overviewProgress?.completed_at,
              ...babSubProgress.map((record) => record.completed_at),
              summaryProgress?.completed_at,
              ...babAttempts.map((attempt) => attempt.completed_at),
            ])
            : null,
          last_accessed_at: latestDate([
            babProgress?.last_accessed_at,
            overviewProgress?.last_accessed_at,
            ...babSubProgress.map((record) => record.last_accessed_at),
            summaryProgress?.last_accessed_at,
          ]),
          score: null,
        });
      }

      for (const subBab of subBabs) {
        const subProgress = progressBySubBab.get(subBab.id);
        if (!subProgress) continue;
        addHistoryItem({
          type: "sub_bab",
          id: subBab.id,
          title: subBab.title,
          module_id: module.id,
          module_title: module.title,
          module_number: module.module_number,
          bab_id: bab.id,
          bab_title: bab.title,
          status: subProgress.status,
          completed_at: subProgress.completed_at,
          last_accessed_at: subProgress.last_accessed_at,
          score: null,
        });
      }

      for (const quiz of miniQuizzes) {
        const bestAttempt = bestAttemptByQuiz.get(quiz.id);
        const quizCompleted = isQuizComplete(quiz);
        if (!bestAttempt && !babActive) continue;
        addHistoryItem({
          type: "mini_quiz",
          id: quiz.id,
          title: quiz.title,
          module_id: module.id,
          module_title: module.title,
          module_number: module.module_number,
          bab_id: bab.id,
          bab_title: bab.title,
          status: quizCompleted ? "completed" : "in_progress",
          completed_at: quizCompleted ? bestAttempt?.completed_at || null : null,
          last_accessed_at: null,
          score: bestAttempt?.score ?? null,
          correct_count: bestAttempt?.correct_count ?? null,
          incorrect_count: bestAttempt?.wrong_count ?? null,
          attempt_id: bestAttempt?.id ?? null,
          avatar_variant: bestAttempt?.avatar_variant ?? null,
        });
      }
    }

    for (const quiz of module.quizzes || []) {
      if (quiz.type !== "final_exam") continue;
      const bestAttempt = bestAttemptByQuiz.get(quiz.id);
      const latestAttempt = (attemptsByQuiz.get(quiz.id) || []).reduce(
        (latest, attempt) => (
          !latest
          || new Date(attempt.completed_at) > new Date(latest.completed_at)
            ? attempt
            : latest
        ),
        null,
      );
      if (!bestAttempt && !moduleIsActive) continue;
      addHistoryItem({
        type: "final_exam",
        id: quiz.id,
        title: quiz.title,
        module_id: module.id,
        module_title: module.title,
        module_number: module.module_number,
        bab_id: null,
        bab_title: null,
        status: bestAttempt ? "completed" : "in_progress",
        completed_at: bestAttempt?.completed_at || null,
        last_accessed_at: null,
        score: bestAttempt?.score ?? null,
        attempt_id: bestAttempt?.id ?? null,
        latest_attempt_id: latestAttempt?.id ?? null,
        latest_score: latestAttempt?.score ?? null,
        latest_completed_at: latestAttempt?.completed_at ?? null,
        avatar_variant: bestAttempt?.avatar_variant ?? null,
      });
    }
  }

  return success(
    res,
    {
      in_progress: sortByDate(inProgress, "last_accessed_at"),
      completed: sortByDate(
        completed.filter((item) => ["module", "mini_quiz", "final_exam"].includes(item.type)),
        "completed_at",
      ),
      activity: sortByDate(activity, "occurred_at"),
      modules: moduleProgress,
    },
    "Riwayat belajar berhasil diambil.",
  );
};
