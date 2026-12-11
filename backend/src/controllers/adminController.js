import { Bab, Feedback, Module, Quiz, QuizQuestion, SubBab, User } from "../models/index.js";
import {
  deleteModuleImage,
  getModuleImageUploads,
  removeModuleUploads,
} from "../middleware/moduleUpload.js";
import { error, success } from "../utils/response.js";

const isDuplicate = (err) =>
  err.name === "SequelizeUniqueConstraintError" || err.parent?.code === "ER_DUP_ENTRY";

const routeId = (req, ...names) => {
  for (const name of names) {
    if (req.params[name] !== undefined) return req.params[name];
  }
  return null;
};

const validOrderIndex = (value) =>
  Number.isInteger(Number(value)) && Number(value) >= 0;

const getQuizDuration = (type, value) => {
  if (type === "mini_quiz") return { duration: null };
  const duration = value === undefined || value === null || value === ""
    ? 40
    : Number(value);
  if (!Number.isInteger(duration) || duration < 1) {
    return { error: "Durasi Final Exam harus berupa bilangan bulat minimal 1 menit." };
  }
  return { duration };
};

const quizInputBabId = (body) => body.bab_id ?? body.chapter_id ?? null;

const validateQuizPlacement = async ({ moduleId, babId, type }) => {
  if (!["mini_quiz", "final_exam"].includes(type)) {
    return "Tipe kuis tidak valid.";
  }
  const module = await Module.findByPk(moduleId);
  if (!module) return "Modul tidak ditemukan.";
  if (type === "final_exam") {
    if (babId !== null && babId !== undefined && babId !== "") {
      return "Final Exam harus terhubung langsung ke modul.";
    }
    return null;
  }
  if (!babId) return "Mini Quiz harus memiliki bab.";
  const bab = await Bab.findByPk(babId);
  if (!bab || Number(bab.module_id) !== Number(module.id)) {
    return "Bab tidak ditemukan di modul yang dipilih.";
  }
  return null;
};

const withLegacyQuizFields = (quiz) => ({
  ...quiz,
  chapter_id: quiz.bab_id,
  QuizQuestions: quiz.quiz_questions || quiz.QuizQuestions || [],
});

export const listModules = async (req, res) => {
  const modules = await Module.findAll({
    include: [
      {
        model: Bab,
        as: "babs",
        include: [
          { model: SubBab, as: "sub_babs" },
          {
            model: Quiz,
            as: "quizzes",
            include: [{ model: QuizQuestion, as: "quiz_questions" }],
          },
        ],
      },
      {
        model: Quiz,
        as: "quizzes",
        where: { bab_id: null },
        required: false,
        include: [{ model: QuizQuestion, as: "quiz_questions" }],
      },
    ],
    order: [
      ["order_index", "ASC"],
      [{ model: Bab, as: "babs" }, "order_index", "ASC"],
      [{ model: Bab, as: "babs" }, { model: SubBab, as: "sub_babs" }, "order_index", "ASC"],
    ],
  });

  const data = modules.map((moduleModel) => {
    const module = moduleModel.toJSON();
    const chapters = (module.babs || []).map((bab) => ({
      ...bab,
      materials: bab.sub_babs || [],
      quizzes: (bab.quizzes || []).map(withLegacyQuizFields),
    }));
    const quizzes = [
      ...(module.quizzes || []),
      ...chapters.flatMap((bab) => bab.quizzes),
    ].map(withLegacyQuizFields);
    return {
      ...module,
      chapters,
      quizzes,
    };
  });
  return success(res, data, "Data manajemen modul berhasil diambil.");
};

export const createModule = async (req, res) => {
  const {
    module_number: moduleNumber,
    title,
    description = "",
    summary = null,
    order_index: orderIndex = 0,
  } = req.body;
  if (!Number.isInteger(Number(moduleNumber)) || Number(moduleNumber) < 1 || !title?.trim()) {
    await removeModuleUploads(req);
    return error(res, "Nomor modul dan judul wajib diisi dengan benar.", 422);
  }
  if (!validOrderIndex(orderIndex)) {
    await removeModuleUploads(req);
    return error(res, "Urutan modul harus berupa bilangan bulat nol atau lebih.", 422);
  }

  const image = getModuleImageUploads(req)[0];
  try {
    const module = await Module.create({
      module_number: Number(moduleNumber),
      title: title.trim(),
      description: description?.trim() || null,
      summary: summary?.trim() || null,
      image_url: image ? `/uploads/modules/${image.filename}` : null,
      order_index: Number(orderIndex),
    });
    return success(res, module, "Modul berhasil dibuat.", 201);
  } catch (err) {
    await removeModuleUploads(req);
    if (isDuplicate(err)) return error(res, "Nomor modul sudah digunakan.", 409);
    throw err;
  }
};

export const updateModule = async (req, res) => {
  const module = await Module.findByPk(routeId(req, "id", "moduleId"));
  if (!module) {
    await removeModuleUploads(req);
    return error(res, "Modul tidak ditemukan.", 404);
  }
  const { module_number: moduleNumber, title, description, summary, order_index: orderIndex } = req.body;

  if (moduleNumber !== undefined) {
    if (!Number.isInteger(Number(moduleNumber)) || Number(moduleNumber) < 1) {
      await removeModuleUploads(req);
      return error(res, "Nomor modul harus berupa bilangan bulat positif.", 422);
    }
    module.module_number = Number(moduleNumber);
  }
  if (title !== undefined) {
    if (!title.trim()) {
      await removeModuleUploads(req);
      return error(res, "Judul modul wajib diisi.", 422);
    }
    module.title = title.trim();
  }
  if (description !== undefined) module.description = description?.trim() || null;
  if (summary !== undefined) module.summary = summary?.trim() || null;
  if (orderIndex !== undefined) {
    if (!validOrderIndex(orderIndex)) {
      await removeModuleUploads(req);
      return error(res, "Urutan modul tidak valid.", 422);
    }
    module.order_index = Number(orderIndex);
  }

  const image = getModuleImageUploads(req)[0];
  const previousImageUrl = module.image_url;
  if (image) {
    module.image_url = `/uploads/modules/${image.filename}`;
  } else if (req.body.remove_image === "true") {
    module.image_url = null;
  }

  try {
    await module.save();
  } catch (err) {
    await removeModuleUploads(req);
    if (isDuplicate(err)) return error(res, "Nomor modul sudah digunakan.", 409);
    throw err;
  }

  if (previousImageUrl && previousImageUrl !== module.image_url) {
    await deleteModuleImage(previousImageUrl);
  }
  return success(res, module, "Modul berhasil diperbarui.");
};

export const deleteModule = async (req, res) => {
  const module = await Module.findByPk(routeId(req, "id", "moduleId"));
  if (!module) return error(res, "Modul tidak ditemukan.", 404);
  const imageUrl = module.image_url;
  await module.destroy();
  await deleteModuleImage(imageUrl);
  return success(res, null, "Modul dan seluruh konten di dalamnya berhasil dihapus.");
};

export const listBabs = async (req, res) => {
  const babs = await Bab.findAll({
    include: [{ model: SubBab, as: "sub_babs" }, { model: Quiz, as: "quizzes" }],
    order: [["order_index", "ASC"]],
  });
  return success(res, babs, "Daftar bab berhasil diambil.");
};

export const createBab = async (req, res) => {
  const moduleId = req.params.moduleId || req.body.module_id;
  const { title, overview = null, summary = null, order_index: orderIndex = 0 } = req.body;
  if (!(await Module.findByPk(moduleId))) return error(res, "Modul tidak ditemukan.", 404);
  if (!title?.trim() || !validOrderIndex(orderIndex)) {
    return error(res, "Judul bab dan urutan yang valid wajib diisi.", 422);
  }
  const bab = await Bab.create({
    module_id: moduleId,
    title: title.trim(),
    overview: overview?.trim() || null,
    summary: summary?.trim() || null,
    order_index: Number(orderIndex),
  });
  return success(res, bab, "Bab berhasil dibuat.", 201);
};

export const updateBab = async (req, res) => {
  const bab = await Bab.findByPk(routeId(req, "id", "babId", "chapterId"));
  if (!bab) return error(res, "Bab tidak ditemukan.", 404);
  const { module_id: moduleId, title, overview, summary, order_index: orderIndex } = req.body;
  if (moduleId !== undefined) {
    if (!(await Module.findByPk(moduleId))) return error(res, "Modul tidak ditemukan.", 404);
    bab.module_id = moduleId;
  }
  if (title !== undefined) {
    if (!title.trim()) return error(res, "Judul bab wajib diisi.", 422);
    bab.title = title.trim();
  }
  if (overview !== undefined) bab.overview = overview?.trim() || null;
  if (summary !== undefined) bab.summary = summary?.trim() || null;
  if (orderIndex !== undefined) {
    if (!validOrderIndex(orderIndex)) return error(res, "Urutan bab tidak valid.", 422);
    bab.order_index = Number(orderIndex);
  }
  await bab.save();
  return success(res, bab, "Bab berhasil diperbarui.");
};

export const deleteBab = async (req, res) => {
  const bab = await Bab.findByPk(routeId(req, "id", "babId", "chapterId"));
  if (!bab) return error(res, "Bab tidak ditemukan.", 404);
  await bab.destroy();
  return success(res, null, "Bab dan seluruh konten di dalamnya berhasil dihapus.");
};

export const listSubBabs = async (req, res) => {
  const subBabs = await SubBab.findAll({ order: [["order_index", "ASC"]] });
  return success(res, subBabs, "Daftar sub-bab berhasil diambil.");
};

export const createSubBab = async (req, res) => {
  const babId = req.params.babId || req.params.chapterId || req.body.bab_id;
  const { title, content = "", order_index: orderIndex = 0 } = req.body;
  if (!(await Bab.findByPk(babId))) return error(res, "Bab tidak ditemukan.", 404);
  if (!title?.trim() || !validOrderIndex(orderIndex)) {
    return error(res, "Judul sub-bab dan urutan yang valid wajib diisi.", 422);
  }
  const subBab = await SubBab.create({
    bab_id: babId,
    title: title.trim(),
    content,
    order_index: Number(orderIndex),
  });
  return success(res, subBab, "Sub-bab berhasil dibuat.", 201);
};

export const updateSubBab = async (req, res) => {
  const subBab = await SubBab.findByPk(routeId(req, "id", "subBabId", "materialId"));
  if (!subBab) return error(res, "Sub-bab tidak ditemukan.", 404);
  const babId = req.body.bab_id ?? req.body.chapter_id;
  const { title, content, order_index: orderIndex } = req.body;
  if (babId !== undefined) {
    if (!(await Bab.findByPk(babId))) return error(res, "Bab tidak ditemukan.", 404);
    subBab.bab_id = babId;
  }
  if (title !== undefined) {
    if (!title.trim()) return error(res, "Judul sub-bab wajib diisi.", 422);
    subBab.title = title.trim();
  }
  if (content !== undefined) subBab.content = content;
  if (orderIndex !== undefined) {
    if (!validOrderIndex(orderIndex)) return error(res, "Urutan sub-bab tidak valid.", 422);
    subBab.order_index = Number(orderIndex);
  }
  await subBab.save();
  return success(res, subBab, "Sub-bab berhasil diperbarui.");
};

export const deleteSubBab = async (req, res) => {
  const subBab = await SubBab.findByPk(routeId(req, "id", "subBabId", "materialId"));
  if (!subBab) return error(res, "Sub-bab tidak ditemukan.", 404);
  await subBab.destroy();
  return success(res, null, "Sub-bab berhasil dihapus.");
};

export const listQuizzes = async (req, res) => {
  const quizzes = await Quiz.findAll({
    include: [{ model: QuizQuestion, as: "quiz_questions" }],
    order: [["createdAt", "ASC"]],
  });
  return success(
    res,
    quizzes.map((quiz) => withLegacyQuizFields(quiz.toJSON())),
    "Daftar kuis berhasil diambil.",
  );
};

export const createQuiz = async (req, res) => {
  const moduleId = req.params.moduleId || req.body.module_id;
  const babId = quizInputBabId(req.body);
  const { title, type, duration_minutes: durationMinutes } = req.body;
  const placementError = await validateQuizPlacement({ moduleId, babId, type });
  if (placementError) return error(res, placementError, 422);
  if (!title?.trim()) return error(res, "Judul kuis wajib diisi.", 422);
  const { duration, error: durationError } = getQuizDuration(type, durationMinutes);
  if (durationError) return error(res, durationError, 422);
  const quiz = await Quiz.create({
    module_id: moduleId,
    bab_id: type === "final_exam" ? null : babId,
    title: title.trim(),
    type,
    duration_minutes: duration,
  });
  return success(res, withLegacyQuizFields(quiz.toJSON()), "Kuis berhasil dibuat.", 201);
};

export const updateQuiz = async (req, res) => {
  const quiz = await Quiz.findByPk(routeId(req, "id", "quizId"));
  if (!quiz) return error(res, "Kuis tidak ditemukan.", 404);
  const moduleId = req.body.module_id ?? quiz.module_id;
  const type = req.body.type ?? quiz.type;
  const submittedBabId = req.body.bab_id !== undefined
    ? req.body.bab_id
    : req.body.chapter_id;
  const babId = submittedBabId === undefined ? quiz.bab_id : submittedBabId;
  const placementError = await validateQuizPlacement({ moduleId, babId, type });
  if (placementError) return error(res, placementError, 422);
  const durationValue = req.body.duration_minutes === undefined && type === quiz.type
    ? quiz.duration_minutes
    : req.body.duration_minutes;
  const { duration, error: durationError } = getQuizDuration(type, durationValue);
  if (durationError) return error(res, durationError, 422);
  if (req.body.title !== undefined) {
    if (!req.body.title.trim()) return error(res, "Judul kuis wajib diisi.", 422);
    quiz.title = req.body.title.trim();
  }
  quiz.module_id = moduleId;
  quiz.type = type;
  quiz.bab_id = type === "final_exam" ? null : babId;
  quiz.duration_minutes = duration;
  await quiz.save();
  return success(res, withLegacyQuizFields(quiz.toJSON()), "Kuis berhasil diperbarui.");
};

export const deleteQuiz = async (req, res) => {
  const quiz = await Quiz.findByPk(routeId(req, "id", "quizId"));
  if (!quiz) return error(res, "Kuis tidak ditemukan.", 404);
  await quiz.destroy();
  return success(res, null, "Kuis dan semua soal berhasil dihapus.");
};

const validateQuestion = (question) => {
  const required = ["question_text", "option_a", "option_b", "option_c", "option_d"];
  if (required.some((field) => typeof question[field] !== "string" || !question[field].trim())) {
    return "Pertanyaan dan keempat pilihan jawaban wajib diisi.";
  }
  if (!["A", "B", "C", "D"].includes(question.correct_option)) {
    return "Jawaban benar harus A, B, C, atau D.";
  }
  if (question.order_index !== undefined && !validOrderIndex(question.order_index)) {
    return "Urutan soal harus berupa bilangan bulat nol atau lebih.";
  }
  for (const field of ["target_chapter_id", "target_subchapter_id"]) {
    const value = question[field];
    if (value !== undefined && value !== null && value !== ""
      && (!Number.isInteger(Number(value)) || Number(value) < 1)) {
      return `${field} harus berupa ID bilangan bulat positif atau kosong.`;
    }
  }
  if (question.target_subchapter_id && !question.target_chapter_id) {
    return "Target bab wajib dipilih jika target sub-bab diisi.";
  }
  return null;
};

const validateQuestionTargets = async (question, quizId) => {
  if (!question.target_chapter_id && !question.target_subchapter_id) return null;
  const quiz = await Quiz.findByPk(quizId, { attributes: ["module_id"] });
  if (!quiz) return "Kuis tidak ditemukan.";
  if (question.target_chapter_id) {
    const targetChapter = await Bab.findByPk(question.target_chapter_id);
    if (!targetChapter || Number(targetChapter.module_id) !== Number(quiz.module_id)) {
      return "Target bab harus berada di modul kuis yang dipilih.";
    }
  }
  if (question.target_subchapter_id) {
    const targetSubchapter = await SubBab.findByPk(question.target_subchapter_id);
    if (
      !targetSubchapter
      || Number(targetSubchapter.bab_id) !== Number(question.target_chapter_id)
    ) {
      return "Target sub-bab harus berada di bab target yang dipilih.";
    }
  }
  return null;
};

export const listQuestions = async (req, res) => {
  const questions = await QuizQuestion.findAll({ order: [["order_index", "ASC"]] });
  return success(res, questions, "Daftar soal berhasil diambil.");
};

export const createQuestion = async (req, res) => {
  const quizId = req.params.quizId || req.body.quiz_id;
  if (!(await Quiz.findByPk(quizId))) return error(res, "Kuis tidak ditemukan.", 404);
  const validationError = validateQuestion(req.body);
  if (validationError) return error(res, validationError, 422);
  const targetError = await validateQuestionTargets(req.body, quizId);
  if (targetError) return error(res, targetError, 422);
  const question = await QuizQuestion.create({
    quiz_id: quizId,
    question_text: req.body.question_text.trim(),
    option_a: req.body.option_a.trim(),
    option_b: req.body.option_b.trim(),
    option_c: req.body.option_c.trim(),
    option_d: req.body.option_d.trim(),
    correct_option: req.body.correct_option,
    target_chapter_id: req.body.target_chapter_id || null,
    target_subchapter_id: req.body.target_subchapter_id || null,
    explanation: req.body.explanation?.trim() || null,
    example_similar: req.body.example_similar ?? null,
    order_index: Number(req.body.order_index || 0),
  });
  return success(res, question, "Soal berhasil dibuat.", 201);
};

export const updateQuestion = async (req, res) => {
  const question = await QuizQuestion.findByPk(routeId(req, "id", "questionId"));
  if (!question) return error(res, "Soal tidak ditemukan.", 404);
  const nextQuestion = { ...question.toJSON(), ...req.body };
  const validationError = validateQuestion(nextQuestion);
  if (validationError) return error(res, validationError, 422);
  const targetError = await validateQuestionTargets(nextQuestion, nextQuestion.quiz_id);
  if (targetError) return error(res, targetError, 422);
  if (nextQuestion.quiz_id !== question.quiz_id) {
    if (!(await Quiz.findByPk(nextQuestion.quiz_id))) {
      return error(res, "Kuis tidak ditemukan.", 404);
    }
    question.quiz_id = nextQuestion.quiz_id;
  }
  for (const field of ["question_text", "option_a", "option_b", "option_c", "option_d"]) {
    question[field] = nextQuestion[field].trim();
  }
  question.correct_option = nextQuestion.correct_option;
  question.target_chapter_id = nextQuestion.target_chapter_id || null;
  question.target_subchapter_id = nextQuestion.target_subchapter_id || null;
  question.explanation = nextQuestion.explanation?.trim() || null;
  question.example_similar = nextQuestion.example_similar ?? null;
  question.order_index = Number(nextQuestion.order_index);
  await question.save();
  return success(res, question, "Soal berhasil diperbarui.");
};

export const deleteQuestion = async (req, res) => {
  const question = await QuizQuestion.findByPk(routeId(req, "id", "questionId"));
  if (!question) return error(res, "Soal tidak ditemukan.", 404);
  await question.destroy();
  return success(res, null, "Soal berhasil dihapus.");
};

export const listUsers = async (req, res) => {
  const users = await User.findAll({
    attributes: ["id", "name", "username", "email", "role", "createdAt"],
    order: [["createdAt", "DESC"]],
  });
  return success(res, users, "Daftar user berhasil diambil.");
};

export const listFeedback = async (req, res) => {
  const feedbacks = await Feedback.findAll({
    include: [{ model: User, attributes: ["id", "name", "email"] }],
    order: [["createdAt", "DESC"]],
  });
  const data = feedbacks.map((feedback) => {
    const item = feedback.toJSON();
    return { ...item, user: item.User, User: undefined };
  });
  return success(res, data, "Feedback mahasiswa berhasil diambil.");
};

export const createChapter = createBab;
export const updateChapter = updateBab;
export const deleteChapter = deleteBab;
export const createMaterial = createSubBab;
export const updateMaterial = updateSubBab;
export const deleteMaterial = deleteSubBab;
