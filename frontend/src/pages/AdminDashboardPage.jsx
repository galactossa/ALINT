import { useCallback, useEffect, useRef, useState } from "react";
import {
  BookOpenText,
  Boxes,
  FileText,
  ListChecks,
  LogOut,
  MessageSquareText,
  Moon,
  Pencil,
  Plus,
  Save,
  Star,
  Sun,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import RichContent from "../components/RichContent.jsx";
import { AlintLogoPlaceholder } from "../components/Placeholders.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { API_BASE_URL, api } from "../lib/api.js";

const sections = [
  { id: "modules", label: "Manajemen Modul & Bab", icon: Boxes },
  { id: "materials", label: "Manajemen Materi", icon: BookOpenText },
  { id: "quizzes", label: "Manajemen Kuis & Soal", icon: ListChecks },
  { id: "users", label: "Daftar User", icon: Users },
  { id: "feedback", label: "Feedback Mahasiswa", icon: MessageSquareText },
];

const blankModule = (orderIndex = 1) => ({ module_number: "", title: "", description: "", summary: "", order_index: orderIndex });
const getModuleImageUrl = (imageUrl) => {
  if (!imageUrl) return "";
  return imageUrl.startsWith("/uploads/")
    ? `${API_BASE_URL}${imageUrl}`
    : imageUrl;
};
const blankChapter = (orderIndex = 1) => ({ title: "", overview: "", summary: "", order_index: orderIndex });
const blankMaterial = (orderIndex = 1) => ({ title: "", order_index: orderIndex, content: "" });
const blankQuiz = () => ({
  title: "",
  type: "mini_quiz",
  module_id: "",
  chapter_id: "",
  duration_minutes: 40,
});

function Panel({ title, description, action, children, className = "" }) {
  return (
    <section className={`rounded-xl border border-blue-100 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900 ${className}`}>
      {(title || action) && (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-blue-50 px-5 py-4 dark:border-slate-700">
          <div>
            {title && <h2 className="font-bold text-slate-900 dark:text-slate-100">{title}</h2>}
            {description && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{description}</p>}
          </div>
          {action}
        </div>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}

function Field({ label, className = "", children }) {
  return (
    <label className={`block text-xs font-semibold text-slate-700 dark:text-slate-300 ${className}`}>
      {label}
      {children}
    </label>
  );
}

const inputClass =
  "mt-2 h-10 w-full rounded-lg border border-blue-200 bg-white px-3 text-sm font-normal text-slate-800 outline-none transition focus:border-royal focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100";

const textareaClass =
  "mt-2 w-full rounded-lg border border-blue-200 bg-white p-3 text-sm font-normal leading-6 text-slate-800 outline-none transition focus:border-royal focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100";

function PrimaryButton({ children, className = "", ...props }) {
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 rounded-lg bg-royal px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-royal-dark disabled:cursor-wait disabled:opacity-60 ${className}`}
    >
      {children}
    </button>
  );
}

function IconAction({ label, danger = false, ...props }) {
  const Icon = danger ? Trash2 : Pencil;
  return (
    <button
      {...props}
      type="button"
      title={label}
      aria-label={label}
      className={`grid h-9 w-9 place-items-center rounded-lg border transition ${
        danger
          ? "border-red-100 text-red-600 hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950/30"
          : "border-blue-100 text-royal hover:bg-sky-soft dark:border-slate-700 dark:hover:bg-slate-800"
      }`}
    >
      <Icon size={16} />
    </button>
  );
}

function Dialog({ title, onClose, children, wide = false }) {
  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  return (
    <div
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/40 p-3 backdrop-blur-sm sm:p-6"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`my-auto max-h-[92vh] w-full overflow-y-auto rounded-2xl border border-blue-100 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900 ${
          wide ? "max-w-6xl" : "max-w-2xl"
        }`}
      >
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-blue-50 bg-white px-5 py-4 dark:border-slate-700 dark:bg-slate-900">
          <h2 className="font-bold text-royal">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup form"
            className="grid h-8 w-8 place-items-center rounded-lg text-slate-500 hover:bg-sky-soft hover:text-royal dark:hover:bg-slate-800"
          >
            <X size={18} />
          </button>
        </header>
        <div className="p-5 sm:p-6">{children}</div>
      </section>
    </div>
  );
}

function QuestionEditor({
  question,
  nextOrderIndex,
  chapters,
  onClose,
  onSave,
  saving,
}) {
  const [form, setForm] = useState(() => ({
    question_text: question?.question_text || "",
    option_a: question?.option_a || "",
    option_b: question?.option_b || "",
    option_c: question?.option_c || "",
    option_d: question?.option_d || "",
    correct_option: question?.correct_option || "A",
    explanation: question?.explanation || "",
    example_similar: question?.example_similar || "",
    order_index: question?.order_index ?? nextOrderIndex,
    target_chapter_id: question?.target_chapter_id
      ? String(question.target_chapter_id)
      : "",
    target_subchapter_id: question?.target_subchapter_id
      ? String(question.target_subchapter_id)
      : "",
  }));
  const update = (event) =>
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  const targetChapter = chapters.find(
    (chapter) => String(chapter.id) === String(form.target_chapter_id),
  );

  return (
    <Dialog
      title={question ? "Edit Soal" : "Tambah Soal"}
      onClose={onClose}
      wide
    >
      <form onSubmit={(event) => { event.preventDefault(); onSave(form); }} className="space-y-5">
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-4">
            <Field label="Teks Pertanyaan (mendukung LaTeX)">
              <textarea
                autoFocus
                required
                name="question_text"
                rows={4}
                value={form.question_text}
                onChange={update}
                placeholder={"Contoh: Tentukan hasil $$A + B$$"}
                className={textareaClass}
              />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              {["a", "b", "c", "d"].map((letter) => (
                <Field key={letter} label={`Pilihan ${letter.toUpperCase()} (LaTeX didukung)`}>
                  <textarea
                    required
                    name={`option_${letter}`}
                    rows={2}
                    value={form[`option_${letter}`]}
                    onChange={update}
                    placeholder={`Isi pilihan ${letter.toUpperCase()}`}
                    className={textareaClass}
                  />
                </Field>
              ))}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Jawaban Benar">
                <select
                  name="correct_option"
                  value={form.correct_option}
                  onChange={update}
                  className={inputClass}
                >
                  {["A", "B", "C", "D"].map((letter) => <option key={letter}>{letter}</option>)}
                </select>
              </Field>
              <Field label="Pembahasan / Explanation">
                <textarea
                  name="explanation"
                  rows={3}
                  value={form.explanation}
                  onChange={update}
                  placeholder="Uraikan langkah penyelesaian; rumus LaTeX didukung"
                  className={textareaClass}
                />
              </Field>
              <Field label="Urutan Soal">
                <input
                  type="number"
                  min="0"
                  name="order_index"
                  value={form.order_index}
                  onChange={update}
                  className={inputClass}
                />
              </Field>
            </div>
            <Field label="Contoh Soal Serupa (Learn with an Example)">
              <textarea
                name="example_similar"
                rows={4}
                value={form.example_similar}
                onChange={update}
                placeholder="Tulis contoh soal berbeda dengan konsep yang sama, tanpa jawaban soal ini."
                className={textareaClass}
              />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Target Bab Materi">
                <select
                  name="target_chapter_id"
                  value={form.target_chapter_id}
                  onChange={(event) => setForm((current) => ({
                    ...current,
                    target_chapter_id: event.target.value,
                    target_subchapter_id: "",
                  }))}
                  className={inputClass}
                >
                  <option value="">Gunakan bab kuis / bab aktif</option>
                  {chapters.map((chapter) => (
                    <option key={chapter.id} value={chapter.id}>{chapter.title}</option>
                  ))}
                </select>
              </Field>
              <Field label="Target Sub-Bab Materi">
                <select
                  name="target_subchapter_id"
                  value={form.target_subchapter_id}
                  onChange={update}
                  disabled={!targetChapter?.materials?.length}
                  className={inputClass}
                >
                  <option value="">Kembali ke ikhtisar bab</option>
                  {(targetChapter?.materials || []).map((material) => (
                    <option key={material.id} value={material.id}>{material.title}</option>
                  ))}
                </select>
              </Field>
            </div>
          </div>
          <div className="space-y-4">
            <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-4 dark:border-slate-700 dark:bg-slate-800">
              <h3 className="text-xs font-bold uppercase tracking-wide text-royal">Live Preview Pertanyaan</h3>
              <div className="mt-3 min-h-16 rounded-lg bg-white p-3 dark:bg-slate-900">
                {form.question_text ? (
                  <RichContent content={form.question_text} />
                ) : <p className="text-xs text-slate-500">Teks soal dan rumus akan tampil di sini.</p>}
              </div>
            </div>
            <div className="rounded-xl border border-blue-100 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
              <h3 className="text-xs font-bold uppercase tracking-wide text-royal">Preview Pilihan Jawaban</h3>
              <div className="mt-3 space-y-2">
                {["A", "B", "C", "D"].map((letter) => (
                  <div key={letter} className="flex gap-2 rounded-lg bg-slate-50 p-2.5 dark:bg-slate-800">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded bg-sky-soft text-xs font-bold text-royal dark:bg-blue-950">
                      {letter}
                    </span>
                    <RichContent content={form[`option_${letter.toLowerCase()}`] || "Pilihan belum diisi"} className="min-w-0" />
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-xl border border-blue-100 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
              <h3 className="text-xs font-bold uppercase tracking-wide text-royal">Preview Contoh Serupa</h3>
              <div className="mt-3 min-h-20 rounded-lg bg-slate-50 p-3 dark:bg-slate-800">
                {form.example_similar ? (
                  <RichContent content={form.example_similar} />
                ) : <p className="text-xs text-slate-500">Contoh serupa akan tampil di sini.</p>}
              </div>
            </div>
          </div>
        </div>
        <div className="flex justify-end gap-3 border-t border-blue-50 pt-4 dark:border-slate-700">
          <button type="button" onClick={onClose} className="rounded-lg border border-blue-200 px-4 py-2.5 text-sm font-semibold text-royal hover:bg-sky-soft dark:border-slate-700 dark:hover:bg-slate-800">
            Batal
          </button>
          <PrimaryButton type="submit" disabled={saving}>
            <Save size={16} /> {saving ? "Menyimpan..." : "Simpan Soal"}
          </PrimaryButton>
        </div>
      </form>
    </Dialog>
  );
}

export default function AdminDashboardPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [section, setSection] = useState("modules");
  const [modules, setModules] = useState([]);
  const [feedbacks, setFeedbacks] = useState([]);
  const [users, setUsers] = useState([]);
  const [loadingModules, setLoadingModules] = useState(true);
  const [loadingFeedback, setLoadingFeedback] = useState(false);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [working, setWorking] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");

  const [moduleId, setModuleId] = useState("");
  const [chapterId, setChapterId] = useState("");
  const [quizId, setQuizId] = useState("");

  const [moduleEditor, setModuleEditor] = useState(null);
  const [moduleForm, setModuleForm] = useState(blankModule);
  const [moduleImageFile, setModuleImageFile] = useState(null);
  const [moduleImageRemoved, setModuleImageRemoved] = useState(false);
  const [moduleImagePreview, setModuleImagePreview] = useState("");
  const moduleImageInputRef = useRef(null);
  const [chapterEditor, setChapterEditor] = useState(null);
  const [chapterForm, setChapterForm] = useState(blankChapter);

  const [materialEditor, setMaterialEditor] = useState(null);
  const [materialForm, setMaterialForm] = useState(blankMaterial);
  const [quizEditor, setQuizEditor] = useState(null);
  const [quizForm, setQuizForm] = useState(blankQuiz);
  const [questionEditor, setQuestionEditor] = useState(null);
  const [questionSaving, setQuestionSaving] = useState(false);
  const [darkMode, setDarkMode] = useState(
    () => localStorage.getItem("alint.dark") === "true",
  );

  useEffect(() => {
    if (!moduleImageFile) {
      setModuleImagePreview("");
      return undefined;
    }

    const previewUrl = URL.createObjectURL(moduleImageFile);
    setModuleImagePreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [moduleImageFile]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
    localStorage.setItem("alint.dark", String(darkMode));
  }, [darkMode]);

  const refreshModules = useCallback(async () => {
    const data = await api("/admin/modules");
    setModules(data);
    setModuleId((current) => {
      if (data.some((module) => String(module.id) === String(current))) return current;
      return data[0] ? String(data[0].id) : "";
    });
    return data;
  }, []);

  useEffect(() => {
    let active = true;
    api("/admin/modules")
      .then((data) => {
        if (!active) return;
        setModules(data);
        if (data.length) setModuleId(String(data[0].id));
      })
      .catch((err) => setErrorMessage(err.message))
      .finally(() => { if (active) setLoadingModules(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (section !== "feedback" && section !== "users") return;
    let active = true;
    if (section === "feedback") {
      setLoadingFeedback(true);
      api("/admin/feedback")
        .then((data) => { if (active) setFeedbacks(data); })
        .catch((err) => { if (active) setErrorMessage(err.message); })
        .finally(() => { if (active) setLoadingFeedback(false); });
    } else {
      setLoadingUsers(true);
      api("/admin/users")
        .then((data) => { if (active) setUsers(data); })
        .catch((err) => { if (active) setErrorMessage(err.message); })
        .finally(() => { if (active) setLoadingUsers(false); });
    }
    return () => { active = false; };
  }, [section]);

  const selectedModule = modules.find((module) => String(module.id) === String(moduleId));
  const chapters = selectedModule?.chapters || [];
  const selectedChapter = chapters.find((chapter) => String(chapter.id) === String(chapterId));
  const materials = selectedChapter?.materials || [];
  const quizzes = selectedModule?.quizzes || [];
  const selectedQuiz = quizzes.find((quiz) => String(quiz.id) === String(quizId));
  const questions = selectedQuiz?.QuizQuestions || [];

  useEffect(() => {
    if (!moduleEditor) setModuleForm(blankModule(modules.length + 1));
  }, [modules.length, moduleEditor]);

  useEffect(() => {
    if (!chapterEditor) setChapterForm(blankChapter(chapters.length + 1));
  }, [chapterId, chapters.length, chapterEditor]);

  useEffect(() => {
    if (!materialEditor) setMaterialForm(blankMaterial(materials.length + 1));
  }, [chapterId, materials.length, materialEditor]);

  useEffect(() => {
    if (!chapters.length) {
      setChapterId("");
      return;
    }
    if (!chapters.some((chapter) => String(chapter.id) === String(chapterId))) {
      setChapterId(String(chapters[0].id));
    }
  }, [moduleId, modules]);

  useEffect(() => {
    if (!quizzes.some((quiz) => String(quiz.id) === String(quizId))) {
      setQuizId(quizzes[0] ? String(quizzes[0].id) : "");
    }
  }, [moduleId, modules]);

  const mutate = async (operation, successMessage, refresh = true) => {
    setErrorMessage("");
    setNotice("");
    setWorking(true);
    try {
      const result = await operation();
      if (refresh) await refreshModules();
      setNotice(successMessage);
      return result;
    } catch (err) {
      setErrorMessage(err.message);
      return null;
    } finally {
      setWorking(false);
    }
  };

  const resetModuleImage = () => {
    setModuleImageFile(null);
    setModuleImageRemoved(false);
    if (moduleImageInputRef.current) moduleImageInputRef.current.value = "";
  };

  const createOrUpdateModule = async (event) => {
    event.preventDefault();
    const body = new FormData();
    Object.entries(moduleForm)
      .filter(([key]) => key !== "image_url")
      .forEach(([key, value]) => {
        body.append(key, String(value ?? ""));
      });
    if (moduleImageFile) body.append("cover_image", moduleImageFile);
    if (moduleEditor && moduleImageRemoved) body.append("remove_image", "true");
    const editing = moduleEditor;
    const saved = await mutate(
      () => api(editing ? `/admin/modules/${editing}` : "/admin/modules", {
        method: editing ? "PUT" : "POST",
        body,
      }),
      editing ? "Modul berhasil diperbarui." : "Modul berhasil dibuat.",
    );
    if (saved) {
      setModuleEditor(null);
      setModuleForm(blankModule());
      resetModuleImage();
      if (!editing) setModuleId(String(saved.id));
    }
  };

  const editModule = (module) => {
    resetModuleImage();
    setModuleEditor(module.id);
    setModuleId(String(module.id));
    setModuleForm({
      module_number: module.module_number,
      title: module.title,
      description: module.description || "",
      summary: module.summary || "",
      order_index: module.order_index,
      image_url: module.image_url || "",
    });
  };

  const moduleImageUrl = moduleImageFile
    ? moduleImagePreview
    : (!moduleImageRemoved ? getModuleImageUrl(moduleForm.image_url) : "");

  const handleModuleImageChange = (event) => {
    const [file] = event.target.files || [];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setErrorMessage("Ukuran gambar sampul maksimal 5 MB.");
      event.target.value = "";
      return;
    }
    setErrorMessage("");
    setModuleImageFile(file);
    setModuleImageRemoved(false);
  };

  const removeModule = async (module) => {
    if (!window.confirm(`Hapus Modul ${module.module_number} beserta semua bab, materi, dan kuisnya?`)) return;
    await mutate(
      () => api(`/admin/modules/${module.id}`, { method: "DELETE" }),
      "Modul dan seluruh kontennya berhasil dihapus.",
    );
  };

  const saveChapter = async (event) => {
    event.preventDefault();
    if (!selectedModule) return;
    const editing = chapterEditor;
    const path = editing
      ? `/admin/chapters/${editing}`
      : `/admin/modules/${selectedModule.id}/chapters`;
    const saved = await mutate(
      () => api(path, {
        method: editing ? "PUT" : "POST",
        body: { ...chapterForm, order_index: Number(chapterForm.order_index) },
      }),
      editing ? "Bab berhasil diperbarui." : "Bab berhasil ditambahkan.",
    );
    if (saved) {
      setChapterEditor(null);
      setChapterForm(blankChapter());
      if (!editing) setChapterId(String(saved.id));
    }
  };

  const editChapter = (chapter) => {
    setChapterEditor(chapter.id);
    setChapterId(String(chapter.id));
    setChapterForm({
      title: chapter.title,
      overview: chapter.overview || "",
      summary: chapter.summary || "",
      order_index: chapter.order_index,
    });
  };

  const removeChapter = async (chapter) => {
    if (!window.confirm(`Hapus bab “${chapter.title}” beserta materi dan kuisnya?`)) return;
    await mutate(
      () => api(`/admin/chapters/${chapter.id}`, { method: "DELETE" }),
      "Bab dan seluruh kontennya berhasil dihapus.",
    );
    if (String(chapter.id) === String(chapterId)) setChapterId("");
  };

  const saveMaterial = async (event) => {
    event.preventDefault();
    if (!selectedChapter) return;
    const editing = materialEditor;
    const path = editing
      ? `/admin/materials/${editing}`
      : `/admin/chapters/${selectedChapter.id}/materials`;
    const saved = await mutate(
      () => api(path, {
        method: editing ? "PUT" : "POST",
        body: { ...materialForm, order_index: Number(materialForm.order_index) },
      }),
      editing ? "Materi berhasil diperbarui." : "Materi berhasil ditambahkan.",
    );
    if (saved) {
      setMaterialEditor(null);
      setMaterialForm(blankMaterial());
    }
  };

  const editMaterial = (material) => {
    setMaterialEditor(material.id);
    setMaterialForm({
      title: material.title,
      order_index: material.order_index,
      content: material.content || "",
    });
  };

  const removeMaterial = async (material) => {
    if (!window.confirm(`Hapus materi “${material.title}”?`)) return;
    await mutate(
      () => api(`/admin/materials/${material.id}`, { method: "DELETE" }),
      "Materi berhasil dihapus.",
    );
    if (String(material.id) === String(materialEditor)) setMaterialEditor(null);
  };

  const saveQuiz = async (event) => {
    event.preventDefault();
    const editing = quizEditor;
    const body = {
      ...quizForm,
      module_id: Number(quizForm.module_id),
      chapter_id: quizForm.type === "final_exam" ? null : Number(quizForm.chapter_id),
      duration_minutes: quizForm.type === "final_exam"
        ? Number(quizForm.duration_minutes || 40)
        : null,
    };
    const saved = await mutate(
      () => api(editing ? `/admin/quizzes/${editing}` : `/admin/modules/${body.module_id}/quizzes`, {
        method: editing ? "PUT" : "POST",
        body,
      }),
      editing ? "Kuis berhasil diperbarui." : "Kuis berhasil dibuat.",
    );
    if (saved) {
      setQuizEditor(null);
      setQuizForm(blankQuiz());
      setModuleId(String(saved.module_id));
      setQuizId(String(saved.id));
    }
  };

  const editQuiz = (quiz) => {
    setQuizEditor(quiz.id);
    setModuleId(String(quiz.module_id));
    setQuizForm({
      title: quiz.title,
      type: quiz.type,
      module_id: String(quiz.module_id),
      chapter_id: quiz.chapter_id ? String(quiz.chapter_id) : "",
      duration_minutes: quiz.duration_minutes || 40,
    });
  };

  const removeQuiz = async (quiz) => {
    if (!window.confirm(`Hapus kuis “${quiz.title}” dan semua soalnya?`)) return;
    await mutate(
      () => api(`/admin/quizzes/${quiz.id}`, { method: "DELETE" }),
      "Kuis dan semua soalnya berhasil dihapus.",
    );
    if (String(quiz.id) === String(quizId)) setQuizId("");
  };

  const saveQuestion = async (form) => {
    if (!selectedQuiz) return;
    const editing = questionEditor?.id;
    setQuestionSaving(true);
    setErrorMessage("");
    try {
      await api(
        editing
          ? `/admin/questions/${editing}`
          : `/admin/quizzes/${selectedQuiz.id}/questions`,
        { method: editing ? "PUT" : "POST", body: form },
      );
      await refreshModules();
      setNotice(editing ? "Soal berhasil diperbarui." : "Soal berhasil ditambahkan.");
      setQuestionEditor(null);
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setQuestionSaving(false);
    }
  };

  const removeQuestion = async (question) => {
    if (!window.confirm("Hapus soal ini dari bank soal?")) return;
    await mutate(
      () => api(`/admin/questions/${question.id}`, { method: "DELETE" }),
      "Soal berhasil dihapus.",
    );
  };

  const logoutAdmin = async () => {
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch {
      navigate("/login", {
        replace: true,
        state: {
          notice: "Sesi lokal dihapus, tetapi server tidak dapat dihubungi untuk mencabut sesi.",
        },
      });
    }
  };

  const moduleSelect = (
    <select
      value={moduleId}
      onChange={(event) => setModuleId(event.target.value)}
      className={inputClass}
    >
      <option value="">Pilih Modul</option>
      {modules.map((module) => (
        <option key={module.id} value={module.id}>Modul {module.module_number} - {module.title}</option>
      ))}
    </select>
  );

  const renderModules = () => (
    <div className="space-y-6">
      <Panel title={moduleEditor ? "Edit Modul" : "Tambah Modul"} description="Atur identitas dan urutan modul pembelajaran.">
        <form onSubmit={createOrUpdateModule} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
            <Field label="Nomor Modul" className="md:col-span-3">
              <input
                type="number"
                min="1"
                required
                value={moduleForm.module_number}
                onChange={(event) => setModuleForm((form) => ({ ...form, module_number: event.target.value }))}
                className={inputClass}
                placeholder="Contoh: 1"
              />
            </Field>
            <Field label="Judul Modul" className="md:col-span-6">
              <input
                required
                value={moduleForm.title}
                onChange={(event) => setModuleForm((form) => ({ ...form, title: event.target.value }))}
                className={inputClass}
                placeholder="Contoh: Fondasi"
              />
            </Field>
            <Field label="Urutan Tampil" className="md:col-span-3">
              <input
                type="number"
                min="0"
                required
                value={moduleForm.order_index}
                onChange={(event) => setModuleForm((form) => ({ ...form, order_index: event.target.value }))}
                className={inputClass}
              />
            </Field>
          </div>
          <Field label="Gambar Sampul Modul">
            <div className="space-y-3">
              <div className="flex h-48 items-center justify-center overflow-hidden rounded-xl border border-dashed border-blue-200 bg-sky-soft dark:border-slate-700 dark:bg-slate-800">
                {moduleImageUrl ? (
                  <img
                    src={moduleImageUrl}
                    alt="Preview gambar sampul modul"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-2 p-6 text-sm text-slate-500 dark:text-slate-400">
                    <BookOpenText size={28} />
                    Belum ada gambar sampul
                  </div>
                )}
              </div>
              <input
                ref={moduleImageInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.webp,.jfif,image/jpeg,image/png,image/webp"
                onChange={handleModuleImageChange}
                className={inputClass}
              />
              {moduleImageUrl && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => moduleImageInputRef.current?.click()}
                    className="rounded-lg border border-blue-200 px-3 py-2 text-sm font-semibold text-royal hover:bg-sky-soft dark:border-slate-700 dark:text-blue-300 dark:hover:bg-slate-800"
                  >
                    Ganti Gambar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setModuleImageFile(null);
                      setModuleImageRemoved(true);
                      if (moduleImageInputRef.current) {
                        moduleImageInputRef.current.value = "";
                      }
                    }}
                    className="rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/30"
                  >
                    Hapus Gambar
                  </button>
                </div>
              )}
            </div>
          </Field>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label="Deskripsi Modul">
              <textarea
                rows={3}
                value={moduleForm.description}
                onChange={(event) => setModuleForm((form) => ({ ...form, description: event.target.value }))}
                className={textareaClass}
                placeholder="Ringkasan isi modul"
              />
            </Field>
            <Field label="Ringkasan Modul">
              <textarea
                rows={3}
                value={moduleForm.summary}
                onChange={(event) => setModuleForm((form) => ({ ...form, summary: event.target.value }))}
                className={textareaClass}
                placeholder="Ringkasan modul untuk mahasiswa"
              />
            </Field>
          </div>
          <div className="flex items-center gap-2">
            <PrimaryButton type="submit" disabled={working}>
              {moduleEditor ? <Save size={16} /> : <Plus size={16} />}
              {moduleEditor ? "Simpan Perubahan" : "Tambah Modul"}
            </PrimaryButton>
            {moduleEditor && (
              <button
                type="button"
                onClick={() => {
                  setModuleEditor(null);
                  setModuleForm(blankModule());
                  resetModuleImage();
                }}
                className="rounded-lg border border-blue-200 px-4 py-2.5 text-sm font-semibold text-royal hover:bg-sky-soft dark:border-slate-700 dark:hover:bg-slate-800"
              >
                Batal
              </button>
            )}
          </div>
        </form>
      </Panel>

      <Panel title="Daftar Modul" description="Pilih modul untuk mengelola bab di dalamnya.">
        {modules.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
                <tr className="border-b border-blue-100 dark:border-slate-700">
                  <th className="px-3 py-3">Nomor</th><th className="px-3 py-3">Modul</th>
                  <th className="px-3 py-3">Deskripsi</th><th className="px-3 py-3">Bab</th>
                  <th className="px-3 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {modules.map((module) => (
                  <tr
                    key={module.id}
                    onClick={() => {
                      setModuleId(String(module.id));
                      setModuleEditor(null);
                      resetModuleImage();
                    }}
                    className={`cursor-pointer border-b border-l-4 border-blue-50 last:border-b-0 hover:bg-blue-50/60 dark:border-slate-800 dark:hover:bg-slate-800/60 ${
                      String(module.id) === String(moduleId)
                        ? "border-l-[#1C53E2] bg-blue-50/80 dark:border-l-[#1C53E2] dark:bg-blue-950/40"
                        : "border-l-transparent"
                    }`}
                  >
                    <td className="px-3 py-3 font-semibold text-royal">{module.module_number}</td>
                    <td className="px-3 py-3 font-semibold text-slate-800 dark:text-slate-100">
                      <div className="flex flex-wrap items-center gap-2">
                        <span>{module.title}</span>
                        {String(module.id) === String(moduleId) && (
                          <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-royal dark:bg-blue-900/70 dark:text-blue-200">
                            Sedang Dikelola
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="max-w-xs truncate px-3 py-3 text-slate-500">{module.description || "-"}</td>
                    <td className="px-3 py-3 text-slate-600 dark:text-slate-300">{module.chapters.length}</td>
                    <td className="px-3 py-3" onClick={(event) => event.stopPropagation()}>
                      <div className="flex justify-end gap-2">
                        <IconAction label={`Edit ${module.title}`} onClick={() => editModule(module)} />
                        <IconAction label={`Hapus ${module.title}`} danger onClick={() => removeModule(module)} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState text="Belum ada modul. Tambahkan modul pertama melalui form di atas." />
        )}
      </Panel>

      {selectedModule && (
        <Panel
          title={`Bab - Modul ${selectedModule.module_number}: ${selectedModule.title}`}
          description="Kelola bab yang menjadi bagian dari modul terpilih."
        >
          <form onSubmit={saveChapter} className="mb-5 space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
              <Field label="Nama Bab" className="md:col-span-9">
                <input
                  required
                  value={chapterForm.title}
                  onChange={(event) => setChapterForm((form) => ({ ...form, title: event.target.value }))}
                  className={inputClass}
                  placeholder="Contoh: Pengantar Aljabar"
                />
              </Field>
              <Field label="Urutan Tampil" className="md:col-span-3">
                <input
                  type="number"
                  min="0"
                  required
                  value={chapterForm.order_index}
                  onChange={(event) => setChapterForm((form) => ({ ...form, order_index: event.target.value }))}
                  className={inputClass}
                />
              </Field>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field label="Overview / Pengantar Bab">
                <textarea
                  rows={3}
                  value={chapterForm.overview}
                  onChange={(event) => setChapterForm((form) => ({ ...form, overview: event.target.value }))}
                  className={textareaClass}
                  placeholder="Pengantar dan gambaran materi bab"
                />
              </Field>
              <Field label="Ringkasan Bab">
                <textarea
                  rows={3}
                  value={chapterForm.summary}
                  onChange={(event) => setChapterForm((form) => ({ ...form, summary: event.target.value }))}
                  className={textareaClass}
                  placeholder="Poin penting yang perlu diingat mahasiswa"
                />
              </Field>
            </div>
            <div className="flex items-center gap-2">
              <PrimaryButton type="submit" disabled={working}>
                {chapterEditor ? <Save size={16} /> : <Plus size={16} />}
                {chapterEditor ? "Simpan" : "Tambah Bab"}
              </PrimaryButton>
              {chapterEditor && (
                <button type="button" onClick={() => { setChapterEditor(null); setChapterForm(blankChapter()); }} className="rounded-lg border border-blue-200 px-4 py-2.5 text-sm font-semibold text-royal dark:border-slate-700">
                  Batal
                </button>
              )}
            </div>
          </form>
          {chapters.length ? (
            <div className="divide-y divide-blue-50 dark:divide-slate-800">
              {chapters.map((chapter) => (
                <div key={chapter.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <button
                    type="button"
                    onClick={() => setChapterId(String(chapter.id))}
                    className="min-w-0 text-left"
                  >
                    <span className="block truncate font-semibold text-slate-800 dark:text-slate-100">{chapter.title}</span>
                    <span className="mt-1 block text-xs text-slate-500">
                      Urutan {chapter.order_index} · {chapter.materials.length} materi · {chapter.quizzes.length} kuis
                    </span>
                  </button>
                  <div className="flex gap-2">
                    <IconAction label={`Edit ${chapter.title}`} onClick={() => editChapter(chapter)} />
                    <IconAction label={`Hapus ${chapter.title}`} danger onClick={() => removeChapter(chapter)} />
                  </div>
                </div>
              ))}
            </div>
          ) : <EmptyState text="Bab belum ditambahkan ke modul ini." />}
        </Panel>
      )}
    </div>
  );

  const renderMaterials = () => (
    <div className="space-y-6">
      <Panel title="Pilih Lokasi Materi" description="Materi berada di dalam satu bab pada modul.">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Modul">
            {moduleSelect}
          </Field>
          <Field label="Bab">
            <select
              value={chapterId}
              disabled={!chapters.length}
              onChange={(event) => setChapterId(event.target.value)}
              className={inputClass}
            >
              <option value="">Pilih Bab</option>
              {chapters.map((chapter) => <option key={chapter.id} value={chapter.id}>{chapter.title}</option>)}
            </select>
          </Field>
        </div>
      </Panel>
      {selectedChapter ? (
        <>
          <Panel
            title={materialEditor ? "Edit Materi" : "Tambah Materi"}
            description="Konten mendukung Markdown, HTML tersanitasi, dan rumus LaTeX."
          >
            <form onSubmit={saveMaterial} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <Field label="Judul Materi">
                  <input
                    required
                    value={materialForm.title}
                    onChange={(event) => setMaterialForm((form) => ({ ...form, title: event.target.value }))}
                    className={inputClass}
                    placeholder="Contoh: Pengenalan Materi"
                  />
                </Field>
                <Field label="Urutan Tampil">
                  <input
                    type="number"
                    min="0"
                    required
                    value={materialForm.order_index}
                    onChange={(event) => setMaterialForm((form) => ({ ...form, order_index: event.target.value }))}
                    className={inputClass}
                  />
                </Field>
              </div>
              <div className="grid gap-4 xl:grid-cols-2">
                <Field label="Konten (Markdown / HTML / LaTeX)">
                  <textarea
                    rows={14}
                    value={materialForm.content}
                    onChange={(event) => setMaterialForm((form) => ({ ...form, content: event.target.value }))}
                    className={`${textareaClass} font-mono text-xs`}
                    placeholder={"Tulis materi di sini. Contoh rumus:\\n\\n$$A = \\\\begin{bmatrix} 2 & 3 \\\\\\\\ 4 & 5 \\\\end{bmatrix}$$"}
                  />
                </Field>
                <div>
                  <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">Live Preview KaTeX</h3>
                  <div className="mt-2 min-h-[22rem] overflow-auto rounded-lg border border-blue-100 bg-white p-4 dark:border-slate-700 dark:bg-slate-950">
                    {materialForm.content ? (
                      <RichContent content={materialForm.content} />
                    ) : (
                      <p className="text-sm text-slate-500">Preview materi dan rumus akan muncul saat kamu mengetik.</p>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 border-t border-blue-50 pt-4 dark:border-slate-700">
                <PrimaryButton type="submit" disabled={working}>
                  {materialEditor ? <Save size={16} /> : <Plus size={16} />}
                  {materialEditor ? "Simpan Perubahan" : "Tambah Materi"}
                </PrimaryButton>
                {materialEditor && (
                  <button type="button" onClick={() => { setMaterialEditor(null); setMaterialForm(blankMaterial()); }} className="rounded-lg border border-blue-200 px-4 py-2.5 text-sm font-semibold text-royal dark:border-slate-700">
                    Batal Edit
                  </button>
                )}
              </div>
            </form>
          </Panel>
          <Panel title={`Materi dalam “${selectedChapter.title}”`}>
            {materials.length ? (
              <div className="space-y-3">
                {materials.map((material) => (
                  <div key={material.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-50 p-4 dark:border-slate-700">
                    <button
                      type="button"
                      onClick={() => { setMaterialEditor(material.id); editMaterial(material); }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <span className="block truncate font-semibold text-slate-800 dark:text-slate-100">{material.title}</span>
                      <span className="mt-1 block text-xs text-slate-500">Urutan {material.order_index}</span>
                    </button>
                    <div className="flex gap-2">
                      <IconAction label={`Edit ${material.title}`} onClick={() => editMaterial(material)} />
                      <IconAction label={`Hapus ${material.title}`} danger onClick={() => removeMaterial(material)} />
                    </div>
                  </div>
                ))}
              </div>
            ) : <EmptyState text="Belum ada materi pada bab ini." />}
          </Panel>
        </>
      ) : (
        <EmptyState text={modules.length ? "Pilih atau buat bab terlebih dahulu untuk menambahkan materi." : "Tambahkan modul dan bab terlebih dahulu."} />
      )}
    </div>
  );

  const renderQuizzes = () => {
    const quizChapters = modules.find((module) => String(module.id) === String(quizForm.module_id))?.chapters || [];
    const expectedQuestionCount = selectedQuiz?.type === "final_exam" ? 20 : 10;
    return (
      <div className="space-y-6">
        <Panel title={quizEditor ? "Edit Kuis" : "Buat Kuis"} description="Pilih bab untuk Mini Quiz, atau Final Exam untuk ujian akhir modul.">
          <form onSubmit={saveQuiz} className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label="Modul">
              <select
                required
                value={quizForm.module_id}
                onChange={(event) => setQuizForm((form) => ({ ...form, module_id: event.target.value, chapter_id: "" }))}
                className={inputClass}
              >
                <option value="">Pilih Modul</option>
                {modules.map((module) => <option key={module.id} value={module.id}>Modul {module.module_number} - {module.title}</option>)}
              </select>
            </Field>
            <Field label="Judul Kuis">
              <input
                required
                value={quizForm.title}
                onChange={(event) => setQuizForm((form) => ({ ...form, title: event.target.value }))}
                className={inputClass}
                placeholder="Contoh: Mini Quiz Pengantar"
              />
            </Field>
            <Field label="Bab">
              <select
                value={quizForm.type === "final_exam" ? "" : quizForm.chapter_id}
                disabled={quizForm.type === "final_exam" || !quizChapters.length}
                required={quizForm.type === "mini_quiz"}
                onChange={(event) => setQuizForm((form) => ({ ...form, chapter_id: event.target.value }))}
                className={inputClass}
              >
                <option value="">Pilih Bab</option>
                {quizChapters.map((chapter) => <option key={chapter.id} value={chapter.id}>{chapter.title}</option>)}
              </select>
            </Field>
            <Field label="Tipe Kuis">
              <select
                value={quizForm.type}
                onChange={(event) => setQuizForm((form) => ({
                  ...form,
                  type: event.target.value,
                  chapter_id: event.target.value === "final_exam" ? "" : form.chapter_id,
                  duration_minutes: event.target.value === "final_exam"
                  ? (form.duration_minutes || 40)
                    : null,
                }))}
                className={inputClass}
              >
                <option value="mini_quiz">Mini Quiz</option>
                <option value="final_exam">Final Exam</option>
              </select>
            </Field>
            <label className="flex items-center gap-3 rounded-lg border border-blue-100 bg-blue-50/50 px-3 py-3 text-sm font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 md:col-span-2">
              <input
                type="checkbox"
                checked={quizForm.type === "final_exam"}
                onChange={(event) => setQuizForm((form) => ({
                  ...form,
                  type: event.target.checked ? "final_exam" : "mini_quiz",
                  chapter_id: event.target.checked ? "" : form.chapter_id,
                  duration_minutes: event.target.checked
                    ? (form.duration_minutes || 40)
                    : null,
                }))}
                className="h-4 w-4 accent-royal"
              />
              Final Exam Modul (tidak terikat ke bab tertentu)
            </label>
            {quizForm.type === "final_exam" && (
              <Field label="Durasi (Menit)">
                <input
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={quizForm.duration_minutes || 40}
                  onChange={(event) => setQuizForm((form) => ({
                    ...form,
                    duration_minutes: event.target.value,
                  }))}
                  className={inputClass}
                  placeholder="Contoh: 40"
                />
              </Field>
            )}
            <div className="flex gap-2 md:col-span-2">
              <PrimaryButton type="submit" disabled={working || !modules.length}>
                {quizEditor ? <Save size={16} /> : <Plus size={16} />}
                {quizEditor ? "Simpan Kuis" : "Tambah Kuis"}
              </PrimaryButton>
              {quizEditor && (
                <button type="button" onClick={() => { setQuizEditor(null); setQuizForm(blankQuiz()); }} className="rounded-lg border border-blue-200 px-4 py-2.5 text-sm font-semibold text-royal dark:border-slate-700">
                  Batal
                </button>
              )}
            </div>
          </form>
        </Panel>

        <Panel
          title="Bank Kuis"
          description="Pilih kuis untuk mengelola bank soalnya."
          action={<div className="min-w-56">{moduleSelect}</div>}
        >
          {quizzes.length ? (
            <div className="space-y-2">
              {quizzes.map((quiz) => (
                <div
                  key={quiz.id}
                  className={`flex flex-wrap items-center gap-3 rounded-xl border p-3 ${
                    String(quiz.id) === String(quizId)
                      ? "border-blue-300 bg-blue-50/70 dark:border-blue-800 dark:bg-blue-950/30"
                      : "border-blue-50 dark:border-slate-700"
                  }`}
                >
                  <button type="button" onClick={() => setQuizId(String(quiz.id))} className="min-w-0 flex-1 text-left">
                    <span className="block truncate font-semibold text-slate-800 dark:text-slate-100">{quiz.title}</span>
                    <span className="mt-1 block text-xs text-slate-500">
                      {quiz.type === "final_exam" ? "Final Exam Modul" : "Mini Quiz"}
                      {quiz.type === "final_exam" ? ` · ${quiz.duration_minutes || 40} menit` : ""}
                      {quiz.chapter_id ? ` · ${chapters.find((chapter) => chapter.id === quiz.chapter_id)?.title || "Bab"}` : ""}
                      {` · ${quiz.QuizQuestions?.length || 0}/${quiz.type === "final_exam" ? 20 : 10} soal`}
                    </span>
                  </button>
                  <div className="flex gap-2">
                    <IconAction label={`Edit ${quiz.title}`} onClick={() => editQuiz(quiz)} />
                    <IconAction label={`Hapus ${quiz.title}`} danger onClick={() => removeQuiz(quiz)} />
                  </div>
                </div>
              ))}
            </div>
          ) : <EmptyState text={modules.length ? "Belum ada kuis pada modul terpilih." : "Buat modul terlebih dahulu untuk menambahkan kuis."} />}
        </Panel>

        {selectedQuiz && (
          <Panel
            title={`Bank Soal - ${selectedQuiz.title}`}
            description={`Soal, pilihan, kunci, pembahasan, dan contoh serupa. Target: ${expectedQuestionCount} soal.`}
            action={<PrimaryButton type="button" onClick={() => setQuestionEditor({ id: null })}><Plus size={16} /> Tambah Soal</PrimaryButton>}
          >
            {questions.length ? (
              <div className="space-y-3">
                {questions.map((question, index) => (
                  <article key={question.id} className="rounded-xl border border-blue-50 p-4 dark:border-slate-700">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-royal">Soal {index + 1}</p>
                        <RichContent content={question.question_text} className="text-slate-800 dark:text-slate-100" />
                        <div className="mt-3 grid gap-2 sm:grid-cols-2">
                          {["A", "B", "C", "D"].map((letter) => (
                            <div key={letter} className={`flex gap-2 rounded-lg p-2 text-xs ${question.correct_option === letter ? "bg-blue-50 text-royal dark:bg-blue-950/50" : "bg-slate-50 text-slate-600 dark:bg-slate-800 dark:text-slate-300"}`}>
                              <b>{letter}.</b><RichContent content={question[`option_${letter.toLowerCase()}`]} />
                            </div>
                          ))}
                        </div>
                        <p className="mt-2 text-xs font-semibold text-emerald-700">Kunci jawaban: {question.correct_option}</p>
                        {(question.target_chapter_id || question.target_subchapter_id) && (
                          <p className="mt-2 text-xs text-slate-500">
                            Target materi: {
                              selectedModule?.chapters?.find(
                                (chapter) => chapter.id === question.target_chapter_id,
                              )?.title || "Bab"
                            }{
                              question.target_subchapter_id
                                ? ` / ${selectedModule?.chapters?.flatMap((chapter) => chapter.materials || []).find((material) => material.id === question.target_subchapter_id)?.title || "Sub-bab"}`
                                : ""
                            }
                          </p>
                        )}
                        {question.explanation && <RichContent content={question.explanation} className="mt-2 text-xs" />}
                        {question.example_similar && (
                          <div className="mt-3 rounded-lg bg-amber-50 p-3 dark:bg-amber-950/20">
                            <p className="mb-1 text-xs font-semibold text-amber-900 dark:text-amber-200">Contoh soal serupa</p>
                            <RichContent content={question.example_similar} className="text-xs" />
                          </div>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <IconAction label={`Edit soal ${index + 1}`} onClick={() => setQuestionEditor(question)} />
                        <IconAction label={`Hapus soal ${index + 1}`} danger onClick={() => removeQuestion(question)} />
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : <EmptyState text="Belum ada soal. Tambahkan soal pertama untuk kuis ini." />}
          </Panel>
        )}
      </div>
    );
  };

  const renderUsers = () => (
    <Panel title="Daftar User" description="Akun yang terdaftar pada ALINT.">
      {loadingUsers ? (
        <div className="space-y-3">
          {[1, 2, 3].map((item) => <div key={item} className="h-14 animate-pulse rounded-lg bg-sky-soft dark:bg-slate-800" />)}
        </div>
      ) : users.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
              <tr className="border-b border-blue-100 dark:border-slate-700">
                <th className="px-3 py-3">Nama</th>
                <th className="px-3 py-3">Username</th>
                <th className="px-3 py-3">Email</th>
                <th className="px-3 py-3">Role</th>
                <th className="px-3 py-3">Terdaftar</th>
              </tr>
            </thead>
            <tbody>
              {users.map((listedUser) => (
                <tr key={listedUser.id} className="border-b border-blue-50 last:border-0 dark:border-slate-800">
                  <td className="px-3 py-3 font-semibold text-slate-800 dark:text-slate-100">{listedUser.name}</td>
                  <td className="px-3 py-3 text-slate-600 dark:text-slate-300">{listedUser.username}</td>
                  <td className="px-3 py-3 text-slate-600 dark:text-slate-300">{listedUser.email}</td>
                  <td className="px-3 py-3">
                    <span className="rounded-full bg-sky-soft px-2.5 py-1 text-xs font-semibold capitalize text-royal dark:bg-blue-950 dark:text-blue-300">
                      {listedUser.role}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-xs text-slate-500">
                    {listedUser.createdAt
                      ? new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(new Date(listedUser.createdAt))
                      : "-"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <EmptyState text="Belum ada user yang terdaftar." />}
    </Panel>
  );

  const renderFeedback = () => (
    <Panel title="Feedback Mahasiswa" description="Masukan dan rating yang dikirim dari halaman Feedback.">
      {loadingFeedback ? (
        <div className="space-y-3">{[1, 2, 3].map((item) => <div key={item} className="h-20 animate-pulse rounded-xl bg-sky-soft dark:bg-slate-800" />)}</div>
      ) : feedbacks.length ? (
        <div className="space-y-3">
          {feedbacks.map((feedback) => (
            <article key={feedback.id} className="rounded-xl border border-blue-50 p-4 dark:border-slate-700">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-slate-800 dark:text-slate-100">{feedback.user?.name || "Mahasiswa"}</h3>
                  <p className="mt-0.5 text-xs text-slate-500">{feedback.user?.email}</p>
                  <div className="mt-2 flex items-center gap-1" aria-label={`Rating ${feedback.rating} dari 5`}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star key={star} size={15} className={star <= feedback.rating ? "fill-amber-400 text-amber-400" : "text-slate-200"} />
                    ))}
                    <span className="ml-1 text-xs font-semibold text-slate-600 dark:text-slate-300">{feedback.rating}/5</span>
                  </div>
                </div>
                <time className="text-xs text-slate-500">
                  {new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(new Date(feedback.createdAt))}
                </time>
              </div>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-600 dark:text-slate-300">
                {feedback.comment || "Tidak ada komentar."}
              </p>
            </article>
          ))}
        </div>
      ) : <EmptyState text="Belum ada feedback yang dikirim mahasiswa." />}
    </Panel>
  );

  const currentSection = sections.find((item) => item.id === section);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <header className="sticky top-0 z-30 border-b border-blue-100 bg-white/95 backdrop-blur dark:border-slate-700 dark:bg-slate-950/95">
        <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <AlintLogoPlaceholder compact />
            <span className="hidden h-8 border-l border-blue-100 sm:block dark:border-slate-700" />
            <span className="text-sm font-bold text-royal sm:text-base">Admin</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-slate-500 sm:block dark:text-slate-400">{user?.name}</span>
            <button
              type="button"
              onClick={() => setDarkMode((current) => !current)}
              aria-label={darkMode ? "Matikan dark mode" : "Aktifkan dark mode"}
              className="grid h-9 w-9 place-items-center rounded-lg border border-blue-100 text-royal transition hover:bg-sky-soft dark:border-slate-700 dark:text-amber-300 dark:hover:bg-slate-800"
            >
              {darkMode ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            <button
              type="button"
              onClick={logoutAdmin}
              className="inline-flex items-center gap-2 rounded-lg border border-blue-100 px-3 py-2 text-sm font-semibold text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-red-950/30"
            >
              <LogOut size={16} /> Logout
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1600px] gap-5 px-4 py-6 sm:px-6 lg:grid-cols-[250px_minmax(0,1fr)] lg:px-8">
        <aside className="h-fit rounded-xl border border-blue-100 bg-white p-3 shadow-sm dark:border-slate-700 dark:bg-slate-900 lg:sticky lg:top-20">
          <p className="px-3 pb-3 pt-2 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">Admin Workspace</p>
          <nav aria-label="Navigasi admin" className="grid gap-1 sm:grid-cols-2 lg:grid-cols-1">
            {sections.map(({ id, label, icon: Icon }) => (
              <button
                type="button"
                key={id}
                onClick={() => { setSection(id); setErrorMessage(""); setNotice(""); }}
                aria-current={section === id ? "page" : undefined}
                className={`flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition ${
                  section === id
                    ? "bg-sky-soft text-royal dark:bg-blue-950/70 dark:text-blue-200"
                    : "text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"
                }`}
              >
                <Icon size={17} className="shrink-0" />
                <span>{label}</span>
              </button>
            ))}
          </nav>
          <div className="mt-4 hidden rounded-lg bg-blue-50/70 p-3 text-xs leading-5 text-slate-500 dark:bg-slate-800 dark:text-slate-400 lg:block">
            Kelola kurikulum, bank soal, dan masukan dari mahasiswa ALINT.
          </div>
        </aside>

        <main className="min-w-0">
          <div className="mb-5">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-royal">ALINT Administration</p>
            <h1 className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-slate-100">{currentSection?.label}</h1>
          </div>

          {errorMessage && (
            <div role="alert" className="mb-4 flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
              <span>{errorMessage}</span>
              <button type="button" onClick={() => setErrorMessage("")} aria-label="Tutup pesan error"><X size={16} /></button>
            </div>
          )}
          {notice && (
            <div role="status" className="mb-4 flex items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300">
              <span>{notice}</span>
              <button type="button" onClick={() => setNotice("")} aria-label="Tutup pesan"><X size={16} /></button>
            </div>
          )}

          {loadingModules ? (
            <div className="space-y-4">{[1, 2].map((item) => <div key={item} className="h-48 animate-pulse rounded-xl bg-sky-soft dark:bg-slate-800" />)}</div>
          ) : (
            <>
              {section === "modules" && renderModules()}
              {section === "materials" && renderMaterials()}
              {section === "quizzes" && renderQuizzes()}
              {section === "users" && renderUsers()}
              {section === "feedback" && renderFeedback()}
            </>
          )}
        </main>
      </div>

      {questionEditor && (
        <QuestionEditor
          key={questionEditor.id || "new"}
          question={questionEditor.id ? questionEditor : null}
          nextOrderIndex={questions.length + 1}
          chapters={modules.find(
            (module) => String(module.id) === String(selectedQuiz?.module_id),
          )?.chapters || []}
          onClose={() => setQuestionEditor(null)}
          onSave={saveQuestion}
          saving={questionSaving}
        />
      )}
    </div>
  );
}

function EmptyState({ text }) {
  return (
    <div className="rounded-xl border border-dashed border-blue-200 bg-blue-50/40 px-4 py-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-400">
      {text}
    </div>
  );
}

