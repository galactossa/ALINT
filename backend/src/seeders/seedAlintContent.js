import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import mammoth from "mammoth";
import dotenv from "dotenv";

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const seedDataRoot = path.join(backendRoot, "seed-data");
const envPath = path.join(backendRoot, ".env");

dotenv.config({ path: envPath });

const modules = [
  { number: 1, title: "Fondasi", chapters: [1, 2, 3] },
  { number: 2, title: "Matriks", chapters: [4, 5, 6, 7] },
  { number: 3, title: "Vektor & Ruang", chapters: [8, 9, 10, 11] },
  { number: 4, title: "Transformasi", chapters: [12, 13] },
  { number: 5, title: "Eigen", chapters: [14, 15] },
  { number: 6, title: "Aplikasi", chapters: [16] },
];

const stopWords = new Set([
  "adalah", "agar", "akan", "atau", "bagaimana", "bahwa", "berapa", "berikut",
  "dalam", "dari", "dengan", "diberi", "diketahui", "ditentukan", "dan", "ialah",
  "ini", "itu", "jika", "ke", "kita", "manakah", "menjadi", "nilai", "pada",
  "untuk", "yang", "suatu", "sebuah", "serta", "maka", "dapat", "tidak",
]);

const normalizeEmDash = (text) => text.replace(/\u2014/g, "-");
const escapeHtml = (text) => text
  .replace(/&/g, "&amp;")
  .replace(/</g, "&lt;")
  .replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;")
  .replace(/'/g, "&#39;");
const normalizedLine = (line) =>
  normalizeEmDash(line).replace(/\t/g, " ").replace(/\s+/g, " ").trim();
const htmlToText = (html) => html
  .replace(/<br\s*\/?>/gi, " ")
  .replace(/<\/?[^>]+>/g, " ")
  .replace(/&nbsp;/gi, " ")
  .replace(/&amp;/gi, "&")
  .replace(/&lt;/gi, "<")
  .replace(/&gt;/gi, ">")
  .replace(/&quot;/gi, '"')
  .replace(/&#39;/gi, "'")
  .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
  .replace(/\s+/g, " ")
  .trim();

const readDocxText = async (filePath) => {
  const { value, messages } = await mammoth.extractRawText({ path: filePath });
  const lines = value.split(/\r?\n/).map(normalizedLine).filter(Boolean);
  return { lines, messages };
};

const findChapterRoot = async () => {
  const candidates = [
    path.join(seedDataRoot, "ALINT"),
    path.join(seedDataRoot, "ALINT", "ALINT"),
  ];

  for (const root of candidates) {
    try {
      const chapters = new Map();
      for (const module of modules) {
        const directory = path.join(root, `Modul ${module.number}`);
        const entries = await fs.readdir(directory);
        for (const chapterNumber of module.chapters) {
          const fileName = entries.find((entry) => (
            new RegExp(`\\(bab ${chapterNumber}\\)(?: - Copy)?\\.docx$`, "i").test(entry)
          ));
          if (!fileName) break;
          chapters.set(chapterNumber, path.join(directory, fileName));
        }
      }
      if (chapters.size === 16) return chapters;
    } catch (error) {
      if (error.code !== "ENOENT" && error.code !== "ENOTDIR") throw error;
    }
  }

  throw new Error(
    "Tidak ditemukan folder ALINT berisi seluruh 16 dokumen bab pada seed-data/ALINT/ atau seed-data/ALINT/ALINT/.",
  );
};

const findQuestionDocument = async () => {
  const matches = [];
  const visit = async (directory, depth = 0) => {
    if (depth > 3) return;
    let entries;
    try {
      entries = await fs.readdir(directory, { withFileTypes: true });
    } catch (error) {
      if (error.code === "ENOENT" || error.code === "ENOTDIR") return;
      throw error;
    }
    for (const entry of entries) {
      const entryPath = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        await visit(entryPath, depth + 1);
      } else if (
        entry.isFile()
        && /^SOAL DAN KUNCI JAWABAN ALINT(?:_2)?\.docx$/i.test(entry.name)
      ) {
        matches.push(entryPath);
      }
    }
  };

  await visit(seedDataRoot);
  const preferred = matches.find((filePath) => /ALINT_2\.docx$/i.test(filePath));
  const filePath = preferred || matches[0];
  if (!filePath) {
    throw new Error(
      "Dokumen soal tidak ditemukan (SOAL DAN KUNCI JAWABAN ALINT_2.docx atau SOAL DAN KUNCI JAWABAN ALINT.docx).",
    );
  }
  if (!preferred) {
    console.warn(
      `[Seeder] Berkas _2.docx tidak ditemukan; memakai fallback: ${path.relative(backendRoot, filePath)}`,
    );
  }
  return filePath;
};

const extractHtmlBlocks = (html) => {
  const blocks = [];
  const pattern = /<(p|h[1-6])\b[^>]*>([\s\S]*?)<\/\1>/gi;
  for (const match of html.matchAll(pattern)) {
    blocks.push({
      html: match[0],
      text: htmlToText(match[2]),
      index: match.index,
      end: match.index + match[0].length,
    });
  }
  return blocks;
};

const parseChapterDocument = async (chapterNumber, filePath) => {
  const { value, messages } = await mammoth.convertToHtml({ path: filePath });
  const html = normalizeEmDash(value);
  const blocks = extractHtmlBlocks(html);
  const chapterPattern = new RegExp(
    `^BAB\\s+${chapterNumber}(?:\\s|$|[\\u2014\\u2013:-])`,
    "i",
  );
  const titleBlock = blocks.filter((block) => chapterPattern.test(block.text)).at(-1);
  if (!titleBlock) {
    throw new Error(`Judul BAB ${chapterNumber} tidak ditemukan di ${path.basename(filePath)}.`);
  }

  const titleLine = titleBlock.text.match(
    new RegExp(`^BAB\\s+${chapterNumber}\\s*(?:[\\u2014\\u2013:-]\\s*)?(.+)$`, "i"),
  );
  let title = titleLine?.[1]?.trim();
  if (!title) {
    const titleIndex = blocks.indexOf(titleBlock);
    title = blocks.slice(titleIndex + 1).find((block) => block.text)?.text;
  }
  if (!title) throw new Error(`Judul BAB ${chapterNumber} kosong.`);

  const subchapterPattern = new RegExp(`^${chapterNumber}\\.(\\d+)\\s+(.+)$`);
  const allHeadings = blocks.filter((block) => (
    block.index > titleBlock.index && subchapterPattern.test(block.text)
  ));
  if (allHeadings.length === 0) {
    throw new Error(`Sub-bab bernomor tidak ditemukan untuk BAB ${chapterNumber}.`);
  }

  const tableOfContents = blocks.find((block) => (
    block.index > titleBlock.index && /^Daftar Isi\b/i.test(block.text)
  ));
  const headingGroups = new Map();
  for (const heading of allHeadings) {
    const number = Number(heading.text.match(subchapterPattern)[1]);
    headingGroups.set(number, [...(headingGroups.get(number) || []), heading]);
  }
  const repeatedGroups = [...headingGroups.values()].filter((group) => group.length > 1);
  const bodyStart = tableOfContents && repeatedGroups.length
    ? Math.min(...repeatedGroups.map((group) => group[group.length - 1].index))
    : null;

  let headings = allHeadings;
  let overview;
  let introductionSection = null;
  if (bodyStart !== null) {
    headings = [...headingGroups.entries()]
      .map(([, group]) => group[group.length - 1])
      .filter((heading) => heading.index >= bodyStart)
      .sort((left, right) => left.index - right.index);
    const tocSections = allHeadings.filter((heading) => (
      heading.index >= tableOfContents.index && heading.index < bodyStart
    ));
    const lastTocSection = tocSections[tocSections.length - 1];
    const introductionBodyHeading = blocks.find((block) => (
      lastTocSection
      && block.index >= lastTocSection.end
      && block.index < bodyStart
      && new RegExp(`^${chapterNumber}\\.\\s+`, "i").test(block.text)
    ));
    const introductionContent = lastTocSection
      ? html.slice(introductionBodyHeading?.end ?? lastTocSection.end, bodyStart).trim()
      : "";
    const introductionEntry = tocSections.find((heading) => (
      Number(heading.text.match(subchapterPattern)[1]) === 0
    ));
    if (introductionEntry) {
      const match = introductionEntry.text.match(subchapterPattern);
      introductionSection = {
        number: 0,
        title: match[2].replace(/\s+\d{1,3}$/, "").trim(),
        content: introductionContent,
      };
      overview = html.slice(titleBlock.end, tableOfContents.index).trim();
    } else {
      overview = [
        html.slice(titleBlock.end, tableOfContents.index).trim(),
        html.slice(lastTocSection?.end ?? tableOfContents.index, bodyStart).trim(),
      ].filter(Boolean).join("\n");
    }
  } else {
    overview = html.slice(titleBlock.end, headings[0].index).trim();
  }
  if (!htmlToText(overview)) {
    overview = `<p>Bab ini memperkenalkan ${escapeHtml(title)}. Pelajari sub-bab secara berurutan untuk memahami konsep dan penerapannya.</p>`;
  }

  if (headings.length === 0) {
    throw new Error(`Isi Sub-Bab aktual tidak ditemukan untuk BAB ${chapterNumber}.`);
  }
  const subchapters = headings.map((heading, index) => {
    const match = heading.text.match(subchapterPattern);
    const nextHeading = headings[index + 1];
    const content = html.slice(heading.end, nextHeading?.index ?? html.length).trim();
    return {
      number: Number(match[1]),
      title: match[2].replace(/\s+\d{1,3}$/, "").trim(),
      content,
      order_index: index + 1,
    };
  });
  if (introductionSection) subchapters.unshift(introductionSection);
  subchapters.forEach((subchapter, index) => {
    subchapter.order_index = index + 1;
  });
  const summarySection = subchapters.find((subchapter) => (
    /\b(rangkuman|ringkasan)\b/i.test(subchapter.title)
  ));

  return {
    chapterNumber,
    title: title.replace(/\s+\d{1,3}$/, "").trim(),
    overview,
    summary: summarySection?.content || null,
    subchapters,
    warnings: messages,
  };
};

const parseQuestionBlock = (lines, expectedCount, label) => {
  const questions = [];
  let current = null;
  const finish = () => {
    if (!current) return;
    current.question_text = current.question_text.trim();
    for (const option of ["A", "B", "C", "D"]) {
      current[`option_${option.toLowerCase()}`] = (current.options[option] || "").trim();
    }
    delete current.options;
    questions.push(current);
  };

  for (const rawLine of lines) {
    const line = normalizedLine(rawLine);
    const questionMatch = line.match(/^(\d{1,2})\.\s*(.*)$/);
    if (questionMatch) {
      finish();
      current = {
        number: Number(questionMatch[1]),
        question_text: questionMatch[2],
        options: {},
        currentOption: null,
      };
      continue;
    }
    if (!current) continue;

    const optionMatch = line.match(/^([A-D])\.\s*(.*)$/i);
    if (optionMatch) {
      current.currentOption = optionMatch[1].toUpperCase();
      current.options[current.currentOption] = optionMatch[2];
    } else if (current.currentOption) {
      current.options[current.currentOption] += ` ${line}`;
    } else if (line) {
      current.question_text += ` ${line}`;
    }
  }
  finish();

  if (questions.length !== expectedCount) {
    throw new Error(`${label}: ditemukan ${questions.length} soal, seharusnya ${expectedCount}.`);
  }
  questions.forEach((question, index) => {
    if (question.number !== index + 1) {
      throw new Error(`${label}: nomor soal tidak berurutan pada soal ke-${index + 1}.`);
    }
    if (!question.question_text) throw new Error(`${label}: soal ${question.number} kosong.`);
    for (const option of ["A", "B", "C", "D"]) {
      if (!question[`option_${option.toLowerCase()}`]) {
        throw new Error(`${label}: opsi ${option} soal ${question.number} kosong.`);
      }
    }
  });
  return questions;
};

const parseMiniExplanations = (lines, label) => {
  const explanations = new Map();
  let current = null;
  let pendingNumber = null;
  const finish = () => {
    if (current) {
      explanations.set(current.number, {
        correct_option: current.correct_option,
        explanation: current.text.trim(),
      });
    }
  };

  for (const rawLine of lines) {
    const line = normalizedLine(rawLine);
    const answerMatch = line.match(
      /^(\d{1,2})\.\s*(?:Jawaban\s*:\s*)?([A-D])(?:[.)]?\s*)(.*)$/i,
    );
    if (answerMatch) {
      finish();
      current = {
        number: Number(answerMatch[1]),
        correct_option: answerMatch[2].toUpperCase(),
        text: line,
      };
      pendingNumber = null;
      continue;
    }

    const numberOnly = line.match(/^(\d{1,2})\.\s*$/);
    if (numberOnly) {
      finish();
      current = null;
      pendingNumber = Number(numberOnly[1]);
      continue;
    }

    const unnumberedAnswer = line.match(/^Jawaban\s*:\s*([A-D])(?:[.)]?\s*)(.*)$/i);
    if (unnumberedAnswer && pendingNumber !== null) {
      current = {
        number: pendingNumber,
        correct_option: unnumberedAnswer[1].toUpperCase(),
        text: line,
      };
      pendingNumber = null;
      continue;
    }

    if (current && line) current.text += ` ${line}`;
  }
  finish();

  if (explanations.size !== 10) {
    throw new Error(`${label}: ditemukan ${explanations.size} kunci/pembahasan, seharusnya 10.`);
  }
  return explanations;
};

const parseMiniQuizPackages = (lines) => {
  const headings = [];
  lines.forEach((line, index) => {
    const match = line.match(/^Mini Kuis Bab\s+(\d+)\s*:\s*(.+)$/i);
    if (match) headings.push({ index, chapterNumber: Number(match[1]), title: match[2].trim() });
  });
  if (headings.length !== 16) {
    throw new Error(`Ditemukan ${headings.length} paket Mini Quiz, seharusnya 16.`);
  }

  return headings.map((heading, packageIndex) => {
    const end = headings[packageIndex + 1]?.index ?? lines.length;
    const nextFinal = lines.findIndex((line, index) => (
      index > heading.index && /^Final Exam Modul\s+\d+\s*:/i.test(line)
    ));
    const packageEnd = nextFinal >= 0 ? Math.min(end, nextFinal) : end;
    const keyIndex = lines.findIndex((line, index) => (
      index > heading.index && index < packageEnd && /^Kunci Jawaban\s*&\s*Cara Pengerjaan/i.test(line)
    ));
    const questionMarker = lines.findIndex((line, index) => (
      index > heading.index && index < keyIndex && /^SOAL$/i.test(line)
    ));
    if (keyIndex < 0 || questionMarker < 0) {
      throw new Error(`Paket Mini Quiz Bab ${heading.chapterNumber} tidak memiliki bagian soal/kunci.`);
    }

    const questions = parseQuestionBlock(
      lines.slice(questionMarker + 1, keyIndex),
      10,
      `Mini Quiz Bab ${heading.chapterNumber}`,
    );
    const explanations = parseMiniExplanations(
      lines.slice(keyIndex + 1, packageEnd),
      `Mini Quiz Bab ${heading.chapterNumber}`,
    );
    for (const question of questions) {
      const answer = explanations.get(question.number);
      if (!answer) throw new Error(`Kunci soal ${question.number} Bab ${heading.chapterNumber} tidak ditemukan.`);
      question.correct_option = answer.correct_option;
      question.explanation = answer.explanation;
    }
    return { ...heading, questions };
  });
};

const parseFinalExams = (lines) => {
  const headings = [];
  lines.forEach((line, index) => {
    const match = line.match(/^Final Exam Modul\s+(\d+)\s*:/i);
    if (match) headings.push({ index, moduleNumber: Number(match[1]) });
  });
  const exams = [];

  for (const module of modules) {
    const moduleHeadings = headings.filter((heading) => heading.moduleNumber === module.number);
    if (moduleHeadings.length !== 2) {
      throw new Error(
        `Final Exam Modul ${module.number}: ditemukan ${moduleHeadings.length} penanda, seharusnya 2.`,
      );
    }
    const questionStart = moduleHeadings[0].index + 1;
    const answerStart = moduleHeadings[1].index;
    const nextModuleStart = lines.findIndex((line, index) => (
      index > moduleHeadings[1].index && new RegExp(`^Modul\\s+${module.number + 1}:`, "i").test(line)
    ));
    const sectionEnd = nextModuleStart >= 0 ? nextModuleStart : lines.length;
    const questions = parseQuestionBlock(
      lines.slice(questionStart, answerStart),
      20,
      `Final Exam Modul ${module.number}`,
    );
    const summaryStart = lines.findIndex((line, index) => (
      index > answerStart && index < sectionEnd && /^KUNCI JAWABAN RINGKAS/i.test(line)
    ));
    const discussionMarker = lines.findIndex((line, index) => (
      index > summaryStart && index < sectionEnd && /^Pembahasan dan alasan/i.test(line)
    ));
    const finalKeyIndex = lines.findIndex((line, index) => (
      index > summaryStart && index < sectionEnd && /^20\.\s*[A-D]\.?$/i.test(line)
    ));
    if (summaryStart < 0 || (discussionMarker < 0 && finalKeyIndex < 0)) {
      throw new Error(`Final Exam Modul ${module.number} tidak memiliki kunci ringkas/pembahasan.`);
    }
    const explanationStart = discussionMarker >= 0 ? discussionMarker + 1 : finalKeyIndex + 1;

    const answerKey = new Map();
    for (const line of lines.slice(summaryStart + 1, finalKeyIndex + 1)) {
      const match = line.match(/^(\d{1,2})\.\s*([A-D])\.?$/i);
      if (match) answerKey.set(Number(match[1]), match[2].toUpperCase());
    }
    const explanations = new Map();
    let current = null;
    const finish = () => {
      if (current) explanations.set(current.number, current.text.trim());
    };
    for (const line of lines.slice(explanationStart, sectionEnd)) {
      const match = normalizedLine(line).match(/^(\d{1,2})\.\s*([A-D])\.\s*(.*)$/i);
      if (match) {
        finish();
        current = {
          number: Number(match[1]),
          correct_option: match[2].toUpperCase(),
          text: normalizedLine(line),
        };
      } else if (current && line.trim()) {
        current.text += ` ${normalizedLine(line)}`;
      }
    }
    finish();

    if (answerKey.size !== 20 || explanations.size !== 20) {
      throw new Error(
        `Final Exam Modul ${module.number}: kunci ${answerKey.size}/20, pembahasan ${explanations.size}/20.`,
      );
    }
    for (const question of questions) {
      const correctOption = answerKey.get(question.number);
      const explanation = explanations.get(question.number);
      if (!correctOption || !explanation) {
        throw new Error(`Kunci/pembahasan soal ${question.number} Modul ${module.number} tidak ditemukan.`);
      }
      if (!explanation.startsWith(`${question.number}. ${correctOption}.`)) {
        throw new Error(`Kunci ringkas dan pembahasan soal ${question.number} Modul ${module.number} berbeda.`);
      }
      question.correct_option = correctOption;
      question.explanation = explanation;
    }
    exams.push({ moduleNumber: module.number, questions });
  }
  return exams;
};

const wordsForMatching = (text) => new Set(
  text.toLocaleLowerCase("id")
    .match(/[\p{L}\p{N}]+/gu)
    ?.filter((word) => word.length >= 3 && !stopWords.has(word)) || [],
);

const chooseTargetSubchapter = (question, subchapters) => {
  const searchText = `${question.question_text} ${question.explanation || ""}`;
  const tokens = wordsForMatching(searchText);
  if (/\bT\s*\(/i.test(searchText)) tokens.add("transformasi");
  if (/\b(solusi|substitus\w*|persamaan)\b/i.test(searchText)) tokens.add("persamaan");
  let best = null;
  let bestScore = 0;
  for (const subchapter of subchapters) {
    const titleTokens = wordsForMatching(subchapter.title);
    let score = 0;
    for (const token of titleTokens) {
      if (tokens.has(token)) score += token.length > 5 ? 2 : 1;
    }
    if (score > bestScore) {
      best = subchapter;
      bestScore = score;
    }
  }
  return best;
};

const validateData = (chapters, miniQuizzes, finalExams) => {
  if (chapters.length !== 16) throw new Error(`Bab ditemukan ${chapters.length}, seharusnya 16.`);
  if (miniQuizzes.length !== 16) throw new Error(`Paket Mini Quiz ditemukan ${miniQuizzes.length}, seharusnya 16.`);
  if (miniQuizzes.reduce((sum, pack) => sum + pack.questions.length, 0) !== 160) {
    throw new Error("Jumlah soal Mini Quiz bukan 160.");
  }
  if (finalExams.length !== 6) throw new Error(`Paket Final Exam ditemukan ${finalExams.length}, seharusnya 6.`);
  if (finalExams.reduce((sum, exam) => sum + exam.questions.length, 0) !== 120) {
    throw new Error("Jumlah soal Final Exam bukan 120.");
  }
  for (const chapter of chapters) {
    if (!htmlToText(chapter.overview || "")) {
      throw new Error(`Konten Pengantar Bab ${chapter.chapterNumber} kosong.`);
    }
    if (!chapter.subchapters.length) throw new Error(`BAB ${chapter.chapterNumber} tidak memiliki Sub-Bab.`);
    for (const subchapter of chapter.subchapters) {
      if (!htmlToText(subchapter.content || "")) {
        throw new Error(
          `Konten Sub-Bab "${subchapter.title}" di BAB ${chapter.chapterNumber} kosong.`,
        );
      }
    }
  }
  for (const pack of miniQuizzes) {
    const chapter = chapters.find((item) => item.chapterNumber === pack.chapterNumber);
    for (const question of pack.questions) {
      if (!chooseTargetSubchapter(question, chapter.subchapters)) {
        throw new Error(
          `Sub-Bab target tidak dapat ditentukan untuk soal ${question.number} Bab ${pack.chapterNumber}.`,
        );
      }
    }
  }
};

const ensureUtf8mb4 = async (sequelize) => {
  const tables = ["modules", "babs", "sub_babs", "quizzes", "quiz_questions"];
  const [rows] = await sequelize.query(
    "SELECT TABLE_NAME AS table_name, TABLE_COLLATION AS table_collation "
      + "FROM information_schema.TABLES "
      + "WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN (:tables)",
    { replacements: { tables } },
  );
  for (const row of rows) {
    if (!String(row.table_collation || "").toLowerCase().startsWith("utf8mb4")) {
      const quotedTable = `\`${String(row.table_name).replace(/`/g, "``")}\``;
      await sequelize.query(
        `ALTER TABLE ${quotedTable} CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
      );
      console.info(`[Seeder] Charset ${row.table_name} diubah ke utf8mb4.`);
    }
  }
};

const updateOrCreate = async (Model, where, values, transaction) => {
  const [record, created] = await Model.findOrCreate({
    where,
    defaults: values,
    transaction,
  });
  if (!created) await record.update(values, { transaction });
  return record;
};

const findOrCreateQuiz = async (Quiz, QuizAttempt, where, values, transaction) => {
  const candidates = await Quiz.findAll({
    where,
    order: [["id", "ASC"]],
    transaction,
  });
  const quiz = candidates[0]
    ? await candidates[0].update(values, { transaction })
    : await Quiz.create({ ...where, ...values }, { transaction });

  for (const duplicate of candidates.slice(1)) {
    await QuizAttempt.update(
      { quiz_id: quiz.id },
      { where: { quiz_id: duplicate.id }, transaction },
    );
    await duplicate.destroy({ transaction });
  }
  return quiz;
};

const replaceQuestions = async (QuizQuestion, quiz, questions, chapter, transaction) => {
  const existing = await QuizQuestion.findAll({
    where: { quiz_id: quiz.id },
    order: [["order_index", "ASC"], ["id", "ASC"]],
    transaction,
  });

  for (let index = 0; index < questions.length; index += 1) {
    const source = questions[index];
    const targetSubchapter = chapter
      ? chooseTargetSubchapter(source, chapter.subchapters)
      : null;
    const values = {
      quiz_id: quiz.id,
      question_text: source.question_text,
      option_a: source.option_a,
      option_b: source.option_b,
      option_c: source.option_c,
      option_d: source.option_d,
      correct_option: source.correct_option,
      explanation: source.explanation,
      target_chapter_id: chapter?.id ?? null,
      target_subchapter_id: targetSubchapter?.id ?? null,
      order_index: index + 1,
    };
    if (existing[index]) {
      await existing[index].update(values, { transaction });
    } else {
      await QuizQuestion.create(values, { transaction });
    }
  }

  const staleQuestions = existing.slice(questions.length);
  if (staleQuestions.length) {
    await QuizQuestion.destroy({
      where: { id: staleQuestions.map((question) => question.id) },
      transaction,
    });
  }
};

const persistData = async (chapters, miniQuizzes, finalExams) => {
  const { sequelize, initializeDatabase } = await import("../config/database.js");
  const {
    Module,
    Bab,
    SubBab,
    Quiz,
    QuizQuestion,
    QuizAttempt,
    UserProgress,
  } = await import("../models/index.js");
  sequelize.options.logging = false;
  await initializeDatabase();
  await ensureUtf8mb4(sequelize);

  await sequelize.transaction(async (transaction) => {
    const moduleRecords = new Map();
    const chapterRecords = new Map();

    for (const module of modules) {
      const moduleRecord = await updateOrCreate(
        Module,
        { module_number: module.number },
        {
          title: module.title,
          description: `Modul ${module.number} mencakup Bab ${module.chapters[0]}–${module.chapters.at(-1)}.`,
          order_index: module.number,
        },
        transaction,
      );
      moduleRecords.set(module.number, moduleRecord);

      const sourceChapters = module.chapters.map((chapterNumber) => (
        chapters.find((chapter) => chapter.chapterNumber === chapterNumber)
      ));
      const existingChapters = await Bab.findAll({
        where: { module_id: moduleRecord.id },
        order: [["order_index", "ASC"], ["id", "ASC"]],
        transaction,
      });

      for (let index = 0; index < sourceChapters.length; index += 1) {
        const source = sourceChapters[index];
        const values = {
          module_id: moduleRecord.id,
          title: source.title,
          overview: source.overview || null,
          summary: source.summary,
          order_index: index + 1,
        };
        const chapterRecord = existingChapters[index]
          ? await existingChapters[index].update(values, { transaction })
          : await Bab.create(values, { transaction });
        chapterRecords.set(source.chapterNumber, {
          id: chapterRecord.id,
          subchapters: source.subchapters,
        });

        const existingSubchapters = await SubBab.findAll({
          where: { bab_id: chapterRecord.id },
          order: [["order_index", "ASC"], ["id", "ASC"]],
          transaction,
        });
        for (let subIndex = 0; subIndex < source.subchapters.length; subIndex += 1) {
          const subchapter = source.subchapters[subIndex];
          const subValues = {
            bab_id: chapterRecord.id,
            title: subchapter.title,
            content: subchapter.content || null,
            order_index: subIndex + 1,
          };
          if (existingSubchapters[subIndex]) {
            subchapter.id = existingSubchapters[subIndex].id;
            await existingSubchapters[subIndex].update(subValues, { transaction });
          } else {
            const created = await SubBab.create(subValues, { transaction });
            subchapter.id = created.id;
          }
        }

        const staleSubchapters = existingSubchapters.slice(source.subchapters.length);
        if (staleSubchapters.length) {
          const progressCount = await UserProgress.count({
            where: { sub_bab_id: staleSubchapters.map((subchapter) => subchapter.id) },
            transaction,
          });
          if (progressCount > 0) {
            throw new Error(
              `Tidak aman menghapus ${staleSubchapters.length} Sub-Bab BAB ${source.chapterNumber}: `
                + `${progressCount} progres mahasiswa masih merujuk ke sana.`,
            );
          }
          await SubBab.destroy({
            where: { id: staleSubchapters.map((subchapter) => subchapter.id) },
            transaction,
          });
        }
      }

      const staleChapters = existingChapters.slice(sourceChapters.length);
      if (staleChapters.length) {
        const staleChapterIds = staleChapters.map((chapter) => chapter.id);
        const progressCount = await UserProgress.count({
          where: { bab_id: staleChapterIds },
          transaction,
        });
        if (progressCount > 0) {
          throw new Error(
            `Tidak aman menghapus ${staleChapters.length} Bab Modul ${module.number}: `
              + `${progressCount} progres mahasiswa masih merujuk ke sana.`,
          );
        }
        const quizzesWithAttempts = await Quiz.findAll({
          where: { bab_id: staleChapterIds },
          attributes: ["id"],
          transaction,
        });
        for (const quiz of quizzesWithAttempts) {
          const attemptCount = await QuizAttempt.count({
            where: { quiz_id: quiz.id },
            transaction,
          });
          if (attemptCount > 0) {
            throw new Error(
              `Tidak aman menghapus Bab Modul ${module.number}: kuis ${quiz.id} memiliki `
                + `${attemptCount} riwayat percobaan.`,
            );
          }
        }
        await Bab.destroy({
          where: { id: staleChapterIds },
          transaction,
        });
      }
    }

    for (const pack of miniQuizzes) {
      const chapter = chapterRecords.get(pack.chapterNumber);
      const module = modules.find((item) => item.chapters.includes(pack.chapterNumber));
      const quiz = await findOrCreateQuiz(
        Quiz,
        QuizAttempt,
        { type: "mini_quiz", module_id: moduleRecords.get(module.number).id, bab_id: chapter.id },
        {
          title: `Mini Quiz Bab ${pack.chapterNumber}: ${pack.title}`,
          duration_minutes: null,
        },
        transaction,
      );
      await replaceQuestions(QuizQuestion, quiz, pack.questions, chapter, transaction);
    }

    for (const exam of finalExams) {
      const moduleRecord = moduleRecords.get(exam.moduleNumber);
      const quiz = await findOrCreateQuiz(
        Quiz,
        QuizAttempt,
        { type: "final_exam", module_id: moduleRecord.id, bab_id: null },
        {
          title: `Final Exam Modul ${exam.moduleNumber}: ${modules[exam.moduleNumber - 1].title}`,
          duration_minutes: 40,
        },
        transaction,
      );
      await replaceQuestions(QuizQuestion, quiz, exam.questions, null, transaction);
    }

    const targetModuleIds = [...moduleRecords.values()].map((record) => record.id);
    const quizzes = await Quiz.findAll({
      where: { module_id: targetModuleIds },
      transaction,
    });
    for (const module of modules) {
      const moduleRecord = moduleRecords.get(module.number);
      const moduleQuizzes = quizzes.filter((quiz) => quiz.module_id === moduleRecord.id);
      for (const quiz of moduleQuizzes) {
        const isExpectedMini = quiz.type === "mini_quiz" && chapterRecordsHasId(
          chapterRecords,
          quiz.bab_id,
        );
        const isExpectedFinal = quiz.type === "final_exam" && quiz.bab_id === null;
        if (!isExpectedMini && !isExpectedFinal) {
          const attempts = await QuizAttempt.count({
            where: { quiz_id: quiz.id },
            transaction,
          });
          if (attempts > 0) {
            throw new Error(
              `Tidak aman menghapus kuis lama ${quiz.id}: masih memiliki ${attempts} riwayat percobaan.`,
            );
          }
          await QuizQuestion.destroy({ where: { quiz_id: quiz.id }, transaction });
          await quiz.destroy({ transaction });
        }
      }
    }

    for (const pack of miniQuizzes) {
      const chapterId = chapterRecords.get(pack.chapterNumber).id;
      const quiz = await Quiz.findOne({
        where: { type: "mini_quiz", bab_id: chapterId },
        transaction,
      });
      pack.quizId = quiz.id;
    }
    for (const exam of finalExams) {
      const quiz = await Quiz.findOne({
        where: { type: "final_exam", module_id: moduleRecords.get(exam.moduleNumber).id, bab_id: null },
        transaction,
      });
      exam.quizId = quiz.id;
    }

  });

  return { sequelize, Module, Bab, SubBab, Quiz, QuizQuestion };
};

const chapterRecordsHasId = (chapterRecords, chapterId) => (
  [...chapterRecords.values()].some((chapter) => chapter.id === chapterId)
);

const main = async () => {
  const chapterFiles = await findChapterRoot();
  const questionFile = await findQuestionDocument();
  const chapters = [];
  for (const [chapterNumber, filePath] of chapterFiles) {
    chapters.push(await parseChapterDocument(chapterNumber, filePath));
  }
  const { lines: questionLines, messages } = await readDocxText(questionFile);
  const miniQuizzes = parseMiniQuizPackages(questionLines);
  const finalExams = parseFinalExams(questionLines);
  validateData(chapters, miniQuizzes, finalExams);

  const subchapterCount = chapters.reduce((sum, chapter) => sum + chapter.subchapters.length, 0);
  const docWarnings = chapters.flatMap((chapter) => chapter.warnings).concat(messages);
  console.info(
    `[Seeder] Validasi DOCX: Modul 6, Bab ${chapters.length}, Sub-Bab ${subchapterCount}, `
      + `Mini Quiz ${miniQuizzes.reduce((sum, pack) => sum + pack.questions.length, 0)}, `
      + `Final Exam ${finalExams.reduce((sum, exam) => sum + exam.questions.length, 0)}.`,
  );
  if (docWarnings.length > 0) {
    const warningCounts = new Map();
    for (const warning of docWarnings) {
      warningCounts.set(warning.message, (warningCounts.get(warning.message) || 0) + 1);
    }
    for (const [message, count] of warningCounts) {
      console.warn(`[Seeder] Peringatan Mammoth (${count}x): ${message}`);
    }
  }

  if (process.argv.includes("--dry-run")) {
    console.info("[Seeder] Dry-run selesai; database tidak diubah.");
    return;
  }

  const models = await persistData(chapters, miniQuizzes, finalExams);
  try {
    const moduleRecords = await models.Module.findAll({
      where: { module_number: modules.map((module) => module.number) },
      attributes: ["id"],
    });
    const moduleIds = moduleRecords.map((record) => record.id);
    const chapterRecords = await models.Bab.findAll({
      where: { module_id: moduleIds },
      attributes: ["id"],
    });
    const chapterIds = chapterRecords.map((record) => record.id);
    const [moduleCount, chapterCount, subchapterCountInserted, miniQuizzesInDb, finalExamsInDb] = await Promise.all([
      models.Module.count({ where: { id: moduleIds } }),
      models.Bab.count({ where: { id: chapterIds } }),
      models.SubBab.count({ where: { bab_id: chapterIds } }),
      models.Quiz.findAll({ where: { module_id: moduleIds, type: "mini_quiz" }, attributes: ["id"] }),
      models.Quiz.findAll({ where: { module_id: moduleIds, type: "final_exam" }, attributes: ["id"] }),
    ]);
    const [miniQuestionCount, finalQuestionCount] = await Promise.all([
      models.QuizQuestion.count({ where: { quiz_id: miniQuizzesInDb.map((quiz) => quiz.id) } }),
      models.QuizQuestion.count({ where: { quiz_id: finalExamsInDb.map((quiz) => quiz.id) } }),
    ]);
    console.info(
      `[Seeder] Berhasil: Modul ${moduleCount}, Bab ${chapterCount || chapters.length}, `
        + `Sub-Bab ${subchapterCountInserted}, Soal Mini Quiz ${miniQuestionCount}, `
        + `Soal Final Exam ${finalQuestionCount}.`,
    );
  } finally {
    await models.sequelize.close();
  }
};

main().catch(async (error) => {
  console.error("[Seeder] Gagal:", error);
  try {
    const { sequelize } = await import("../config/database.js");
    await sequelize.close();
  } catch (closeError) {
    console.error("[Seeder] Gagal menutup koneksi setelah kegagalan:", closeError);
  }
  process.exitCode = 1;
});
