import { sequelize } from "../config/database.js";
import {
  ExamSession,
  Module,
  Quiz,
  QuizQuestion,
  QuizAttempt,
  SubBab,
  UserProgress,
} from "../models/index.js";
import { getRequestUserId } from "../utils/requestUser.js";
import { success, error } from "../utils/response.js";
import { getPublicQuizQuestions, shuffle } from "../utils/quizQuestions.js";
import {
  FINAL_EXAM_LOCK_MESSAGE,
  getUserProgressKey,
  hasCompletedModuleForFinalExam,
  updateUserModulePosition,
} from "../utils/moduleProgress.js";

const MAX_FINAL_EXAM_ATTEMPTS = 2;
const EXAM_SUBMISSION_GRACE_MS = 30_000;
const UNTIMED_EXAM_MAX_AGE_MS = 24 * 60 * 60 * 1000;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const allowedOptions = new Set(["A", "B", "C", "D"]);

const getAvatarVariant = (score) => {
  if (score >= 90) return "mahir_sekali";
  if (score >= 80) return "hebat";
  if (score >= 60) return "bagus";
  return "belajar_lagi";
};

const getQuizId = (req) => req.params.id || req.params.quizId;

export const getQuiz = async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return error(res, "Autentikasi diperlukan.", 401);

  const quiz = await Quiz.findByPk(getQuizId(req), {
    include: [{ model: QuizQuestion, as: "quiz_questions" }],
  });
  if (!quiz) return error(res, "Kuis tidak ditemukan.", 404);
  if (
    quiz.type === "final_exam"
    && !await hasCompletedModuleForFinalExam(userId, quiz.module_id)
  ) {
    return error(res, FINAL_EXAM_LOCK_MESSAGE, 403);
  }

  if (quiz.type === "mini_quiz" && quiz.bab_id) {
    const retake = req.query.retake === "true";
    if (!retake) {
      const [latestAttempt, chapterProgress] = await Promise.all([
        QuizAttempt.findOne({
          where: { user_id: userId, chapter_id: quiz.bab_id },
          order: [["completed_at", "DESC"], ["id", "DESC"]],
        }),
        UserProgress.findOne({
          where: {
            user_id: userId,
            bab_id: quiz.bab_id,
            sub_bab_id: null,
            content_type: "chapter",
          },
          attributes: ["status"],
        }),
      ]);
      if (latestAttempt && chapterProgress?.status !== "in_progress") {
        const questionsSnapshot = latestAttempt.questions_snapshot
          ?? latestAttempt.answers
          ?? latestAttempt.answers_detail
          ?? [];
        return success(
          res,
          {
            id: quiz.id,
            module_id: quiz.module_id,
            bab_id: quiz.bab_id,
            title: quiz.title,
            type: quiz.type,
            duration_minutes: quiz.duration_minutes,
            has_attempt: true,
            latest_attempt: {
              id: latestAttempt.id,
              attempt_number: latestAttempt.attempt_number,
              score: latestAttempt.score,
              correct_count: latestAttempt.correct_count,
              wrong_count: latestAttempt.wrong_count,
              incorrect_count: latestAttempt.wrong_count,
              total_questions: Array.isArray(questionsSnapshot)
                ? questionsSnapshot.length
                : 0,
              completed_at: latestAttempt.completed_at,
              avatar_variant: latestAttempt.avatar_variant,
              questions_snapshot: questionsSnapshot,
              details: questionsSnapshot,
            },
            QuizQuestions: [],
          },
          "Hasil Mini Quiz terakhir berhasil diambil.",
        );
      }
    }

    const item = quiz.toJSON();
    return success(
      res,
      {
        id: item.id,
        module_id: item.module_id,
        bab_id: item.bab_id,
        title: item.title,
        type: item.type,
        duration_minutes: item.duration_minutes,
        has_attempt: false,
        latest_attempt: null,
        QuizQuestions: getPublicQuizQuestions(item.quiz_questions || [], item.type),
      },
      "Soal kuis berhasil diambil.",
    );
  }

  const item = quiz.toJSON();
  const publicQuestions = getPublicQuizQuestions(
    item.quiz_questions || [],
    item.type,
  );
  return success(
    res,
    {
      id: item.id,
      module_id: item.module_id,
      bab_id: item.bab_id,
      title: item.title,
      type: item.type,
      duration_minutes: item.duration_minutes,
      QuizQuestions: item.type === "final_exam"
        ? shuffle(publicQuestions)
        : publicQuestions,
    },
    "Soal kuis berhasil diambil.",
  );
};

export const startFinalExam = async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return error(res, "Autentikasi diperlukan.", 401);
  if (typeof req.body?.use_timer !== "boolean") {
    return error(res, "use_timer harus bernilai true atau false.", 422);
  }

  const quiz = await Quiz.findByPk(getQuizId(req), {
    include: [{ model: QuizQuestion, as: "quiz_questions" }],
  });
  if (!quiz) return error(res, "Kuis tidak ditemukan.", 404);
  if (quiz.type !== "final_exam") {
    return error(res, "Sesi hanya dapat dimulai untuk Final Exam.", 422);
  }
  if (!await hasCompletedModuleForFinalExam(userId, quiz.module_id)) {
    return error(res, FINAL_EXAM_LOCK_MESSAGE, 403);
  }

  const result = await sequelize.transaction(async (transaction) => {
    await Module.findByPk(quiz.module_id, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    const finalQuizzes = await Quiz.findAll({
      where: { module_id: quiz.module_id, type: "final_exam" },
      attributes: ["id"],
      raw: true,
      transaction,
    });
    const finalQuizIds = finalQuizzes.map((item) => item.id);
    const now = new Date();
    const sessions = await ExamSession.findAll({
      where: {
        user_id: userId,
        quiz_id: finalQuizIds,
        attempt_id: null,
      },
      order: [["started_at", "DESC"]],
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    for (const session of sessions) {
      if (session.status === "active" && new Date(session.expires_at) <= now) {
        session.status = "expired";
        await session.save({ transaction });
      }
    }

    const activeSession = sessions.find(
      (session) => session.status === "active",
    );
    if (activeSession) {
      if (Number(activeSession.quiz_id) !== Number(quiz.id)) {
        return {
          failure: {
            message: "Selesaikan sesi Final Exam yang sedang berlangsung terlebih dahulu.",
            status: 409,
          },
        };
      }
      return {
        session: activeSession,
        remainingAttempts: Math.max(
          0,
          MAX_FINAL_EXAM_ATTEMPTS
            - await QuizAttempt.count({
              where: { user_id: userId, quiz_id: finalQuizIds },
              transaction,
            })
            - sessions.filter((item) => item.status === "expired").length,
        ),
      };
    }

    const [submittedAttemptCount, reservedAttemptCount] = await Promise.all([
      QuizAttempt.count({
        where: { user_id: userId, quiz_id: finalQuizIds },
        transaction,
      }),
      ExamSession.count({
        where: {
          user_id: userId,
          quiz_id: finalQuizIds,
          attempt_id: null,
        },
        transaction,
      }),
    ]);
    if (submittedAttemptCount + reservedAttemptCount >= MAX_FINAL_EXAM_ATTEMPTS) {
      return {
        failure: {
          message: "Kesempatan pengerjaan Final Exam maksimal 2 kali telah habis.",
          status: 403,
        },
      };
    }

    const questionSnapshot = (quiz.quiz_questions || [])
      .slice()
      .sort((left, right) => left.order_index - right.order_index)
      .map((question) => question.toJSON());
    const questionIds = questionSnapshot.map((question) => question.id);
    if (!questionIds.length) {
      return {
        failure: { message: "Final Exam ini belum memiliki soal.", status: 422 },
      };
    }

    const startedAt = new Date();
    const durationMinutes = req.body.use_timer
      ? Math.max(1, Number(quiz.duration_minutes) || 40)
      : null;
    const expiryWindow = durationMinutes
      ? durationMinutes * 60_000 + EXAM_SUBMISSION_GRACE_MS
      : UNTIMED_EXAM_MAX_AGE_MS;
    const session = await ExamSession.create(
      {
        user_id: userId,
        quiz_id: quiz.id,
        question_ids: questionIds,
        question_snapshot: questionSnapshot,
        duration_minutes: durationMinutes,
        started_at: startedAt,
        expires_at: new Date(startedAt.getTime() + expiryWindow),
      },
      { transaction },
    );

    return {
      session,
      remainingAttempts: Math.max(
        0,
        MAX_FINAL_EXAM_ATTEMPTS
          - submittedAttemptCount
          - reservedAttemptCount
          - 1,
      ),
    };
  });

  if (result.failure) {
    return error(res, result.failure.message, result.failure.status);
  }

  const sessionQuestionSnapshot = Array.isArray(result.session.question_snapshot)
    ? result.session.question_snapshot
    : quiz.quiz_questions || [];
  const publicQuestions = getPublicQuizQuestions(sessionQuestionSnapshot, quiz.type);
  const publicQuestionsById = new Map(
    publicQuestions.map((question) => [Number(question.id), question]),
  );
  const sessionQuestions = (result.session.question_ids || [])
    .map((questionId) => publicQuestionsById.get(Number(questionId)));
  if (
    sessionQuestions.length !== result.session.question_ids.length
    || sessionQuestions.some((question) => !question)
  ) {
    return error(res, "Daftar soal sesi tidak lagi sesuai dengan bank soal.", 409);
  }

  return success(
    res,
    {
      id: quiz.id,
      module_id: quiz.module_id,
      bab_id: quiz.bab_id,
      title: quiz.title,
      type: quiz.type,
      duration_minutes: result.session.duration_minutes,
      remaining_attempts: result.remainingAttempts,
      exam_session_id: result.session.id,
      started_at: result.session.started_at,
      expires_at: result.session.expires_at,
      QuizQuestions: sessionQuestions,
    },
    "Sesi Final Exam berhasil dimulai.",
  );
};

const validateAnswers = (answers, questions) => {
  if (!Array.isArray(answers)) return "Jawaban harus dikirim sebagai array.";

  const questionIds = new Set(questions.map((question) => question.id));
  const answerById = new Map();
  for (const answer of answers) {
    const questionId = Number(answer?.question_id);
    if (
      !Number.isInteger(questionId)
      || !questionIds.has(questionId)
      || !allowedOptions.has(answer?.selected_option)
      || answerById.has(questionId)
    ) {
      return "Format jawaban tidak valid.";
    }
    answerById.set(questionId, answer.selected_option);
  }
  return answerById;
};

export const submitQuiz = async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return error(res, "Autentikasi diperlukan.", 401);

  const body = req.body || {};
  const requestedDurationSeconds = body.duration_seconds;

  const result = await sequelize.transaction(async (transaction) => {
    const quiz = await Quiz.findByPk(getQuizId(req), {
      include: [{ model: QuizQuestion, as: "quiz_questions" }],
      transaction,
      lock: transaction.LOCK.UPDATE,
      order: [[{ model: QuizQuestion, as: "quiz_questions" }, "order_index", "ASC"]],
    });
    if (!quiz) return { failure: { message: "Kuis tidak ditemukan.", status: 404 } };
    if (
      quiz.type === "mini_quiz"
      && requestedDurationSeconds != null
      && (
        !Number.isInteger(Number(requestedDurationSeconds))
        || Number(requestedDurationSeconds) < 0
      )
    ) {
      return {
        failure: {
          message: "duration_seconds harus berupa bilangan bulat nol atau lebih.",
          status: 422,
        },
      };
    }

    let attemptQuizIds = [quiz.id];
    let examSession = null;
    if (quiz.type === "final_exam") {
      await Module.findByPk(quiz.module_id, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!await hasCompletedModuleForFinalExam(userId, quiz.module_id, transaction)) {
        return {
          failure: {
            message: FINAL_EXAM_LOCK_MESSAGE,
            status: 403,
          },
        };
      }
      attemptQuizIds = (await Quiz.findAll({
        where: { module_id: quiz.module_id, type: "final_exam" },
        attributes: ["id"],
        raw: true,
        transaction,
      })).map((item) => item.id);
    }
    const priorAttempts = await QuizAttempt.findAll({
      where: { user_id: userId, quiz_id: attemptQuizIds },
      order: [["attempt_number", "ASC"]],
      transaction,
    });
    if (quiz.type === "final_exam" && priorAttempts.length >= MAX_FINAL_EXAM_ATTEMPTS) {
      return {
        failure: {
          message: "Kesempatan pengerjaan Final Exam maksimal 2 kali telah habis",
          status: 403,
        },
      };
    }

    let allQuestions = quiz.quiz_questions || [];
    if (
      quiz.type === "mini_quiz"
      && (
        !Array.isArray(body.question_ids)
        || body.question_ids.length !== Math.min(5, allQuestions.length)
      )
    ) {
      return { failure: { message: "Jumlah soal Mini Quiz terpilih tidak valid.", status: 422 } };
    }
    let submittedQuestionIds;
    if (quiz.type === "final_exam") {
      if (
        typeof body.exam_session_id !== "string"
        || !UUID_PATTERN.test(body.exam_session_id)
        || !Array.isArray(body.question_ids)
      ) {
        return {
          failure: {
            message: "Sesi dan daftar soal Final Exam wajib dikirim.",
            status: 422,
          },
        };
      }

      examSession = await ExamSession.findOne({
        where: {
          id: body.exam_session_id,
          user_id: userId,
          quiz_id: quiz.id,
        },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!examSession) {
        return {
          failure: { message: "Sesi Final Exam tidak ditemukan.", status: 404 },
        };
      }
      if (Array.isArray(examSession.question_snapshot)) {
        allQuestions = examSession.question_snapshot;
      }
      if (examSession.status !== "active" || examSession.attempt_id !== null) {
        return {
          failure: {
            message: "Sesi Final Exam sudah berakhir atau telah dikirim.",
            status: 409,
          },
        };
      }
      if (new Date(examSession.expires_at).getTime() <= Date.now()) {
        examSession.status = "expired";
        await examSession.save({ transaction });
        return {
          failure: {
            message: "Waktu sesi Final Exam telah habis. Mulai percobaan berikutnya.",
            status: 410,
          },
        };
      }

      const expectedIds = (examSession.question_ids || []).map(Number);
      submittedQuestionIds = body.question_ids.map(Number);
      const expectedSet = new Set(expectedIds);
      const submittedSet = new Set(submittedQuestionIds);
      if (
        expectedSet.size !== expectedIds.length
        || submittedSet.size !== submittedQuestionIds.length
        || submittedQuestionIds.length !== expectedIds.length
        || submittedQuestionIds.some(
          (questionId) => !Number.isInteger(questionId) || !expectedSet.has(questionId),
        )
      ) {
        return {
          failure: {
            message: "Daftar soal harus sama dengan seluruh soal sesi Final Exam.",
            status: 422,
          },
        };
      }
    } else {
      submittedQuestionIds = Array.isArray(body.question_ids)
        ? body.question_ids.map(Number)
        : (Array.isArray(body.answers)
          ? body.answers.map((answer) => Number(answer?.question_id))
          : []);
    }

    const selectedQuestionIds = new Set(submittedQuestionIds);
    if (
      submittedQuestionIds.some((id) => !Number.isInteger(id))
      || selectedQuestionIds.size !== submittedQuestionIds.length
      || (quiz.type === "mini_quiz" && submittedQuestionIds.length > 5)
    ) {
      return { failure: { message: "Daftar soal kuis tidak valid.", status: 422 } };
    }
    const questionsById = new Map(
      allQuestions.map((question) => [question.id, question]),
    );
    const questions = quiz.type === "final_exam"
      ? examSession.question_ids.map(
          (questionId) => questionsById.get(Number(questionId)),
        )
      : submittedQuestionIds.length
        ? submittedQuestionIds.map((questionId) => questionsById.get(questionId))
        : allQuestions;
    if (
      questions.length !== submittedQuestionIds.length
      || questions.some((question) => !question)
    ) {
      return { failure: { message: "Soal tidak ditemukan pada kuis ini.", status: 422 } };
    }
    if (!questions.length) {
      return { failure: { message: "Kuis ini belum memiliki soal.", status: 422 } };
    }

    const answerById = validateAnswers(body.answers, questions);
    if (!(answerById instanceof Map)) {
      return { failure: { message: answerById, status: 422 } };
    }

    const details = questions.map((question) => {
      const selectedOption = answerById.get(question.id) || null;
      return {
        question_id: question.id,
        question_text: question.question_text,
        option_a: question.option_a,
        option_b: question.option_b,
        option_c: question.option_c,
        option_d: question.option_d,
        selected_option: selectedOption,
        correct_option: question.correct_option,
        explanation: question.explanation,
        example_similar: question.example_similar,
        target_chapter_id: question.target_chapter_id,
        target_subchapter_id: question.target_subchapter_id,
        is_correct: selectedOption === question.correct_option,
      };
    });
    const correctCount = details.filter((item) => item.is_correct).length;
    const wrongCount = details.length - correctCount;
    const score = Math.round((correctCount / details.length) * 100);
    const completedAt = new Date();
    let attemptNumber = priorAttempts.reduce(
      (highest, attempt) => Math.max(highest, attempt.attempt_number),
      0,
    ) + 1;
    if (examSession) {
      const reservedAttemptCount = await ExamSession.count({
        where: {
          user_id: userId,
          quiz_id: attemptQuizIds,
          attempt_id: null,
        },
        transaction,
      });
      attemptNumber = priorAttempts.length + reservedAttemptCount;
    }
    const serverDurationSeconds = examSession
      ? Math.max(
          0,
          Math.floor(
            (completedAt.getTime() - new Date(examSession.started_at).getTime()) / 1000,
          ),
        )
      : null;
    const attempt = await QuizAttempt.create(
      {
        user_id: userId,
        quiz_id: quiz.id,
        chapter_id: quiz.type === "mini_quiz" ? quiz.bab_id : null,
        attempt_number: attemptNumber,
        score,
        correct_count: correctCount,
        wrong_count: wrongCount,
        duration_seconds: examSession
          ? serverDurationSeconds
          : requestedDurationSeconds == null
            ? null
            : Number(requestedDurationSeconds),
        avatar_variant: getAvatarVariant(score),
        answers_detail: details,
        answers: details,
        questions_snapshot: details,
        completed_at: completedAt,
        submitted_at: completedAt,
      },
      { transaction },
    );

    if (examSession) {
      examSession.status = "submitted";
      examSession.attempt_id = attempt.id;
      examSession.submitted_at = completedAt;
      await examSession.save({ transaction });
    }

    if (quiz.type === "mini_quiz" && quiz.bab_id) {
      const [babProgress, created] = await UserProgress.findOrCreate({
        where: {
          user_id: userId,
          bab_id: quiz.bab_id,
          sub_bab_id: null,
          content_type: "chapter",
          progress_key: getUserProgressKey("chapter", quiz.bab_id),
        },
        defaults: {
          user_id: userId,
          module_id: quiz.module_id,
          bab_id: quiz.bab_id,
          content_type: "chapter",
          progress_key: getUserProgressKey("chapter", quiz.bab_id),
          status: "completed",
          last_accessed_at: completedAt,
          completed_at: completedAt,
        },
        transaction,
      });
      if (!created) {
        babProgress.module_id = quiz.module_id;
        babProgress.status = "completed";
        babProgress.last_accessed_at = completedAt;
        babProgress.completed_at = completedAt;
        await babProgress.save({ transaction });
      }
      const lastQuestion = questions[questions.length - 1];
      let lastSubchapterId = lastQuestion?.target_chapter_id === quiz.bab_id
        ? lastQuestion.target_subchapter_id
        : null;
      if (!lastSubchapterId) {
        const lastSubchapter = await SubBab.findOne({
          where: { bab_id: quiz.bab_id },
          attributes: ["id"],
          order: [["order_index", "DESC"], ["id", "DESC"]],
          transaction,
        });
        lastSubchapterId = lastSubchapter?.id || null;
      }
      await updateUserModulePosition({
        userId,
        moduleId: quiz.module_id,
        chapterId: quiz.bab_id,
        subchapterId: lastSubchapterId,
        transaction,
      });
    }

    const bestScore = Math.max(score, ...priorAttempts.map((attempt) => attempt.score));
    return {
      data: {
        attempt_id: attempt.id,
        quiz_id: quiz.id,
        attempt_number: attemptNumber,
        total_questions: questions.length,
        correct_count: correctCount,
        incorrect_count: wrongCount,
        score,
        best_score: bestScore,
        avatar_variant: getAvatarVariant(score),
        started_at: examSession?.started_at || null,
        duration_seconds: examSession
          ? serverDurationSeconds
          : attempt.duration_seconds,
        details,
      },
    };
  });

  if (result.failure) {
    return error(res, result.failure.message, result.failure.status);
  }
  return success(res, result.data, "Hasil kuis berhasil disimpan.");
};

export const getQuizAttemptReview = async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return error(res, "Autentikasi diperlukan.", 401);

  const attempt = await QuizAttempt.findOne({
    where: { id: req.params.attemptId, user_id: userId },
    include: [{ model: Quiz }],
  });
  if (!attempt) return error(res, "Percobaan kuis tidak ditemukan.", 404);

  const quiz = attempt.Quiz;
  const savedDetails = attempt.questions_snapshot
    ?? attempt.answers
    ?? attempt.answers_detail;
  const details = Array.isArray(savedDetails)
    ? savedDetails
    : [];
  const legacyAnswers = !Array.isArray(savedDetails) && savedDetails
    ? savedDetails
    : {};

  return success(
    res,
    {
      attempt_id: attempt.id,
      quiz_id: quiz.id,
      quiz_title: quiz.title,
      quiz_type: quiz.type,
      score: attempt.score,
      correct_count: attempt.correct_count,
      wrong_count: attempt.wrong_count,
      avatar_variant: attempt.avatar_variant,
      duration_seconds: attempt.duration_seconds,
      completed_at: attempt.completed_at,
      details: details.length
        ? details
        : Object.entries(legacyAnswers).map(([questionId, selectedOption]) => ({
          question_id: Number(questionId),
          selected_option: selectedOption,
        })),
    },
    "Detail ulasan kuis berhasil diambil.",
  );
};
