import { col, fn } from "sequelize";
import {
  Bab,
  ExamSession,
  Module,
  Quiz,
  QuizAttempt,
  QuizQuestion,
  SubBab,
  UserModuleProgress,
  UserProgress,
} from "../models/index.js";
import { getRequestUserId } from "../utils/requestUser.js";
import { success, error } from "../utils/response.js";
import { getPublicQuizQuestions } from "../utils/quizQuestions.js";
import {
  FINAL_EXAM_LOCK_MESSAGE,
  hasCompletedModuleForFinalExam,
} from "../utils/moduleProgress.js";

const questionPreviewFields = [
  "id",
  "quiz_id",
  "question_text",
  "option_a",
  "option_b",
  "option_c",
  "option_d",
  "example_similar",
  "target_chapter_id",
  "target_subchapter_id",
  "order_index",
];

const prepareQuiz = (quiz) => {
  const { quiz_questions: questions, ...quizFields } = quiz;
  return {
    ...quizFields,
    QuizQuestions: getPublicQuizQuestions(questions || [], quiz.type),
  };
};

const getModuleProgress = (module, completedContentKeys, completedQuizIds) => {
  const babs = module.babs || [];
  const quizzes = [
    ...(module.quizzes || []),
    ...babs.flatMap((bab) => bab.quizzes || []),
  ];
  const contentKeys = babs.flatMap((bab) => [
    `overview:${bab.id}`,
    ...(bab.sub_babs || []).map((subBab) => `sub_bab:${subBab.id}`),
    ...(bab.summary?.trim() ? [`summary:${bab.id}`] : []),
  ]);
  const total = contentKeys.length + quizzes.length;
  if (!total) return 0;
  const completed = contentKeys.filter((key) => completedContentKeys.has(key)).length
    + quizzes.filter((quiz) => completedQuizIds.has(quiz.id)).length;
  return Math.round((completed / total) * 100);
};

const getResumeTarget = (
  module,
  completedOverviewBabIds,
  completedSubBabIds,
  completedQuizIds,
  attemptCountByQuizId,
  lastPosition,
) => {
  const babs = [...(module.babs || [])].sort(
    (left, right) => left.order_index - right.order_index,
  );
  const materials = babs.flatMap((bab) =>
    [...(bab.sub_babs || [])]
      .sort((left, right) => left.order_index - right.order_index)
      .map((subBab) => ({ chapter: bab, subBab })),
  );
  const miniQuizzes = babs.flatMap((bab) =>
    (bab.quizzes || [])
      .filter((quiz) => quiz.type === "mini_quiz")
      .map((quiz) => ({ chapter: bab, quiz })),
  );
  const firstChapter = babs[0];
  const hasFinalExamAttempt = (module.quizzes || [])
    .filter((quiz) => quiz.type === "final_exam")
    .some((quiz) => (attemptCountByQuizId.get(Number(quiz.id)) || 0) > 0);
  if (hasFinalExamAttempt) {
    return {
      chapter_id: firstChapter?.id ?? null,
      subchapter_id: null,
      go_to_exam: false,
    };
  }

  const allMaterialsComplete = babs.length > 0
    && babs.every((bab) => completedOverviewBabIds.has(bab.id))
    && materials.every(({ subBab }) => completedSubBabIds.has(subBab.id));
  const allMiniQuizzesComplete = miniQuizzes.every(({ quiz }) =>
    completedQuizIds.has(quiz.id),
  );

  if (allMaterialsComplete && allMiniQuizzesComplete) {
    const savedChapter = babs.find((bab) => bab.id === lastPosition?.last_chapter_id);
    const savedSubchapter = savedChapter?.sub_babs?.find(
      (subBab) => subBab.id === lastPosition?.last_subchapter_id,
    );
    const lastMaterial = materials[materials.length - 1];
    return {
      chapter_id: savedChapter?.id ?? lastMaterial?.chapter.id ?? null,
      subchapter_id: savedSubchapter?.id ?? lastMaterial?.subBab.id ?? null,
      go_to_exam: true,
    };
  }

  const savedChapter = babs.find((bab) => bab.id === lastPosition?.last_chapter_id);
  if (savedChapter) {
    const savedSubchapter = savedChapter.sub_babs?.find(
      (subBab) => subBab.id === lastPosition?.last_subchapter_id,
    );
    return {
      chapter_id: savedChapter.id,
      subchapter_id: savedSubchapter?.id ?? null,
      go_to_exam: false,
    };
  }

  for (const bab of babs) {
    if (!completedOverviewBabIds.has(bab.id)) {
      return {
        chapter_id: bab.id,
        subchapter_id: null,
        go_to_exam: false,
      };
    }
    const subBabs = [...(bab.sub_babs || [])].sort(
      (left, right) => left.order_index - right.order_index,
    );
    const firstIncomplete = subBabs.find(
      (subBab) => !completedSubBabIds.has(subBab.id),
    );
    if (firstIncomplete) {
      return {
        chapter_id: bab.id,
        subchapter_id: firstIncomplete.id,
        go_to_exam: false,
      };
    }

    const incompleteQuiz = (bab.quizzes || []).find(
      (quiz) => quiz.type === "mini_quiz" && !completedQuizIds.has(quiz.id),
    );
    if (incompleteQuiz) {
      return {
        chapter_id: bab.id,
        subchapter_id: subBabs[subBabs.length - 1]?.id ?? null,
        go_to_exam: false,
      };
    }
  }

  return {
    chapter_id: firstChapter?.id ?? null,
    subchapter_id: firstChapter?.sub_babs?.[0]?.id ?? null,
    go_to_exam: false,
  };
};

const getProgressData = async (userId) => {
  const [progress, attempts, modulePositions, miniQuizzes] = await Promise.all([
    UserProgress.findAll({
      where: { user_id: userId },
      attributes: ["bab_id", "sub_bab_id", "content_type", "status"],
    }),
    QuizAttempt.findAll({
      where: { user_id: userId },
      attributes: [
        "quiz_id",
        [fn("COUNT", col("id")), "attempt_count"],
      ],
      group: ["quiz_id"],
      raw: true,
    }),
    UserModuleProgress.findAll({
      where: { user_id: userId },
      attributes: ["module_id", "last_chapter_id", "last_subchapter_id"],
    }),
    Quiz.findAll({
      where: { type: "mini_quiz" },
      attributes: ["id", "bab_id"],
      raw: true,
    }),
  ]);
  const completedContentKeys = new Set(
    progress
      .filter((item) => item.status === "completed")
      .map((item) =>
        item.content_type === "sub_bab"
          ? `sub_bab:${item.sub_bab_id}`
          : `${item.content_type}:${item.bab_id}`,
      ),
  );
  const completedQuizIds = new Set(attempts.map((attempt) => attempt.quiz_id));
  const resetChapterIds = new Set(
    progress
      .filter(
        (item) =>
          item.content_type === "chapter" && item.status !== "completed",
      )
      .map((item) => item.bab_id),
  );
  for (const quiz of miniQuizzes) {
    if (resetChapterIds.has(quiz.bab_id)) completedQuizIds.delete(quiz.id);
  }

  return {
    completedContentKeys,
    completedSubBabIds: new Set(
      progress
        .filter(
          (item) =>
            item.status === "completed"
            && item.content_type === "sub_bab"
            && item.sub_bab_id,
        )
        .map((item) => item.sub_bab_id),
    ),
    completedOverviewBabIds: new Set(
      progress
        .filter(
          (item) => item.status === "completed" && item.content_type === "overview",
        )
        .map((item) => item.bab_id),
    ),
    completedSummaryBabIds: new Set(
      progress
        .filter(
          (item) => item.status === "completed" && item.content_type === "summary",
        )
        .map((item) => item.bab_id),
    ),
    completedQuizIds,
    attemptCountByQuizId: new Map(
      attempts.map((attempt) => [
        Number(attempt.quiz_id),
        Number(attempt.attempt_count),
      ]),
    ),
    modulePositionsByModule: new Map(
      modulePositions.map((position) => [position.module_id, position]),
    ),
  };
};

export const listModules = async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return error(res, "Autentikasi diperlukan.", 401);

  const [modules, progressData] = await Promise.all([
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
    getProgressData(userId),
  ]);

  const query = String(req.query.q || "").trim().toLocaleLowerCase();
  const data = modules
    .map((module) => {
      const item = module.toJSON();
      const searchable = [
        item.title,
        item.description,
        ...(item.babs || []).flatMap((bab) => [
          bab.title,
          ...(bab.sub_babs || []).map((subBab) => subBab.title),
          ...(bab.quizzes || []).map((quiz) => quiz.title),
        ]),
        ...(item.quizzes || []).map((quiz) => quiz.title),
      ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase();

      return {
        id: item.id,
        module_number: item.module_number,
        title: item.title,
        description: item.description,
        summary: item.summary,
        image_url: item.image_url,
        order_index: item.order_index,
        chapters: (item.babs || []).map((bab) => ({
          id: bab.id,
          title: bab.title,
          order_index: bab.order_index,
          materials: (bab.sub_babs || []).map((subBab) => ({
            id: subBab.id,
            title: subBab.title,
            order_index: subBab.order_index,
          })),
        })),
        progress: getModuleProgress(
          item,
          progressData.completedContentKeys,
          progressData.completedQuizIds,
        ),
        resume_target: getResumeTarget(
          item,
          progressData.completedOverviewBabIds,
          progressData.completedSubBabIds,
          progressData.completedQuizIds,
          progressData.attemptCountByQuizId,
          progressData.modulePositionsByModule.get(item.id),
        ),
        searchable,
      };
    })
    .filter((item) => !query || item.searchable.includes(query))
    .map(({ searchable, ...item }) => item);

  return success(res, data, "Daftar modul berhasil diambil.");
};

export const getModule = async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return error(res, "Autentikasi diperlukan.", 401);

  const module = await Module.findByPk(req.params.id, {
    include: [
      {
        model: Bab,
        as: "babs",
        include: [
          { model: SubBab, as: "sub_babs" },
          {
            model: Quiz,
            as: "quizzes",
            include: [
              {
                model: QuizQuestion,
                as: "quiz_questions",
                attributes: questionPreviewFields,
              },
            ],
          },
        ],
      },
      {
        model: Quiz,
        as: "quizzes",
        where: { bab_id: null },
        required: false,
        include: [
          {
            model: QuizQuestion,
            as: "quiz_questions",
            attributes: questionPreviewFields,
          },
        ],
      },
    ],
    order: [
      [{ model: Bab, as: "babs" }, "order_index", "ASC"],
      [{ model: Bab, as: "babs" }, { model: SubBab, as: "sub_babs" }, "order_index", "ASC"],
    ],
  });
  if (!module) return error(res, "Modul tidak ditemukan.", 404);

  const item = module.toJSON();
  const hasFinalExam = (item.quizzes || []).some(
    (quiz) => quiz.type === "final_exam",
  );
  const finalExamUnlocked = hasFinalExam
    ? await hasCompletedModuleForFinalExam(userId, item.id)
    : false;
  const quizIds = [
    ...(item.quizzes || []).map((quiz) => quiz.id),
    ...(item.babs || []).flatMap((bab) =>
      (bab.quizzes || []).map((quiz) => quiz.id),
    ),
  ];
  const finalQuizIds = (item.quizzes || [])
    .filter((quiz) => quiz.type === "final_exam")
    .map((quiz) => quiz.id);
  const [progress, attempts, reservedExamSessions] = await Promise.all([
    UserProgress.findAll({
      where: { user_id: userId },
      attributes: ["bab_id", "sub_bab_id", "content_type", "status"],
    }),
    QuizAttempt.findAll({
      where: { user_id: userId, quiz_id: quizIds },
      attributes: [
        "id",
        "quiz_id",
        "attempt_number",
        "score",
        "correct_count",
        "wrong_count",
        "completed_at",
        "submitted_at",
      ],
      order: [["attempt_number", "ASC"]],
    }),
    ExamSession.findAll({
      where: {
        user_id: userId,
        quiz_id: finalQuizIds,
        attempt_id: null,
        status: "expired",
      },
      attributes: ["id"],
    }),
  ]);
  const completedContentKeys = new Set(
    progress
      .filter((item) => item.status === "completed")
      .map((item) =>
        item.content_type === "sub_bab"
          ? `sub_bab:${item.sub_bab_id}`
          : `${item.content_type}:${item.bab_id}`,
      ),
  );
  const completedSubBabIds = new Set(
    progress
      .filter(
        (item) =>
          item.status === "completed"
          && item.content_type === "sub_bab"
          && item.sub_bab_id,
      )
      .map((item) => item.sub_bab_id),
  );
  const completedOverviewBabIds = new Set(
    progress
      .filter((item) => item.status === "completed" && item.content_type === "overview")
      .map((item) => item.bab_id),
  );
  const completedSummaryBabIds = new Set(
    progress
      .filter((item) => item.status === "completed" && item.content_type === "summary")
      .map((item) => item.bab_id),
  );
  const completedQuizIds = new Set(attempts.map((attempt) => attempt.quiz_id));
  const resetChapterIds = new Set(
    progress
      .filter(
        (item) =>
          item.content_type === "chapter" && item.status !== "completed",
      )
      .map((item) => item.bab_id),
  );
  for (const bab of item.babs || []) {
    if (!resetChapterIds.has(bab.id)) continue;
    for (const quiz of bab.quizzes || []) {
      if (quiz.type === "mini_quiz") completedQuizIds.delete(quiz.id);
    }
  }
  const babs = item.babs || [];
  const moduleProgress = getModuleProgress(
    item,
    completedContentKeys,
    completedQuizIds,
  );
  const allFinalQuizIds = new Set(finalQuizIds);
  const allFinalAttempts = attempts.filter((attempt) =>
    allFinalQuizIds.has(attempt.quiz_id),
  );
  const remainingFinalAttempts = Math.max(
    0,
    2 - allFinalAttempts.length - reservedExamSessions.length,
  );
  const quizzesWithAttempts = (item.quizzes || []).map((quiz) => {
    const preparedQuiz = prepareQuiz(quiz);
    if (quiz.type !== "final_exam") return preparedQuiz;
    const quizAttempts = allFinalAttempts;
    const locked = !finalExamUnlocked;
    return {
      ...preparedQuiz,
      QuizQuestions: locked ? [] : preparedQuiz.QuizQuestions,
      locked,
      lock_message: locked ? FINAL_EXAM_LOCK_MESSAGE : null,
      attempts: quizAttempts.map((attempt) => ({
        id: attempt.id,
        attempt_number: attempt.attempt_number,
        score: attempt.score,
        correct_count: attempt.correct_count,
        wrong_count: attempt.wrong_count,
        submitted_at: attempt.submitted_at || attempt.completed_at,
      })),
      remaining_attempts: remainingFinalAttempts,
    };
  });
  const finalExamAttempts = allFinalAttempts;

  return success(
    res,
    {
      ...item,
      progress: moduleProgress,
      quizzes: quizzesWithAttempts,
      final_exam_score: finalExamAttempts.length
        ? Math.max(...finalExamAttempts.map((attempt) => attempt.score))
        : null,
      chapters: babs.map((bab) => {
        const subBabs = bab.sub_babs || [];
        const quizzes = bab.quizzes || [];
        const hasSummary = Boolean(bab.summary?.trim());
        const total = subBabs.length + quizzes.length + 1 + Number(hasSummary);
        const completed = subBabs.filter((subBab) =>
          completedSubBabIds.has(subBab.id),
        ).length
          + quizzes.filter((quiz) => completedQuizIds.has(quiz.id)).length
          + Number(completedOverviewBabIds.has(bab.id))
          + Number(hasSummary && completedSummaryBabIds.has(bab.id));
        return {
          ...bab,
          progress: total ? Math.round((completed / total) * 100) : 0,
          materials: subBabs,
          quizzes: quizzes.map(prepareQuiz),
        };
      }),
      finalQuizzes: quizzesWithAttempts.filter((quiz) => quiz.bab_id === null),
      completedSubBabs: [...completedSubBabIds],
      completedOverviewBabIds: [...completedOverviewBabIds],
      completedSummaryBabIds: [...completedSummaryBabIds],
      completedQuizIds: [...completedQuizIds],
      completedMaterials: [...completedSubBabIds],
      completedQuizzes: [...completedQuizIds],
    },
    "Detail modul berhasil diambil.",
  );
};
