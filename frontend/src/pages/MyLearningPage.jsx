import { useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  BookOpenCheck,
  ChevronRight,
  Clock3,
  Trophy,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import TopNavbar from "../components/TopNavbar.jsx";
import MascotAvatar from "../components/MascotAvatar.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { api } from "../lib/api.js";

function formatDateTime(dateValue) {
  if (!dateValue) return "Belum ada data waktu";
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return "Tanggal tidak tersedia";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function getScore(item) {
  return item.latest_score ?? item.score ?? null;
}

function getActivityLabel(item) {
  if (item.type === "final_exam") return "Final Exam";
  if (item.type === "mini_quiz") return "Mini Quiz";
  return "Bab materi";
}

function answerLabel(detail, option) {
  if (!option) return "Tidak dijawab";
  const optionText = detail?.[`option_${option.toLowerCase()}`];
  return optionText ? `${option}. ${optionText}` : option;
}

function ResultCard({ item, review, reviewLoading, reviewError, onReview }) {
  const score = item ? getScore(item) : null;
  const reviewQuestion = review?.details?.find((detail) => !detail.is_correct)
    || review?.details?.[0];

  return (
    <section className="rounded-2xl border border-blue-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Hasil Final Exam
          </p>
          <h2 className="mt-1 text-lg font-extrabold text-slate-900 dark:text-slate-100">
            {item?.title || "Belum ada hasil Final Exam"}
          </h2>
        </div>
        <p className="shrink-0 text-right text-[11px] leading-5 text-slate-500 dark:text-slate-400">
          {formatDateTime(item?.latest_completed_at || item?.completed_at)}
        </p>
      </div>

      <div className="mt-4 flex items-end gap-2">
        <span className="text-5xl font-extrabold leading-none text-[#1D4ED8] dark:text-blue-400">
          {score ?? "-"}
        </span>
        <span className="pb-1 text-sm font-semibold text-slate-500 dark:text-slate-400">
          /100
        </span>
        {item?.module_number && (
          <span className="mb-1 ml-auto rounded-full bg-[#EEF4FF] px-3 py-1 text-xs font-bold text-[#0A2472] dark:bg-blue-950 dark:text-blue-200">
            Modul {item.module_number}
          </span>
        )}
      </div>

      {reviewQuestion && (
        <p className="mt-4 line-clamp-2 text-sm leading-5 text-slate-600 dark:text-slate-300">
          {reviewQuestion.question_text}
        </p>
      )}

      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="min-w-0 rounded-xl border border-red-200 bg-rose-50 p-3 dark:border-red-900/70 dark:bg-red-950/30">
          <p className="text-[11px] font-bold text-red-700 dark:text-red-300">
            Jawaban Kamu
          </p>
          <p className="mt-1 line-clamp-3 break-words text-xs leading-5 text-slate-700 dark:text-slate-200">
            {reviewQuestion
              ? answerLabel(reviewQuestion, reviewQuestion.selected_option)
              : reviewLoading
                ? "Memuat jawaban..."
                : "Belum ada jawaban"}
          </p>
        </div>
        <div className="min-w-0 rounded-xl border border-green-200 bg-green-50 p-3 dark:border-green-900/70 dark:bg-green-950/30">
          <p className="text-[11px] font-bold text-green-700 dark:text-green-300">
            Jawaban Benar
          </p>
          <p className="mt-1 line-clamp-3 break-words text-xs leading-5 text-slate-700 dark:text-slate-200">
            {reviewQuestion
              ? answerLabel(reviewQuestion, reviewQuestion.correct_option)
              : reviewLoading
                ? "Memuat jawaban..."
                : "Belum ada jawaban"}
          </p>
        </div>
      </div>

      {reviewError && (
        <p role="alert" className="mt-3 text-xs text-red-600 dark:text-red-400">
          Gagal memuat pembahasan: {reviewError}
        </p>
      )}

      <button
        type="button"
        disabled={!item?.latest_attempt_id && !item?.attempt_id}
        onClick={onReview}
        className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#FACC15] px-4 text-sm font-bold text-[#0A2472] transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"
      >
        Lihat Pembahasan <ChevronRight size={17} />
      </button>
    </section>
  );
}

function ActivityCard({ activities }) {
  return (
    <section className="rounded-2xl border border-blue-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
          Riwayat Aktivitas Belajar
        </h2>
        <Clock3 size={19} className="shrink-0 text-royal dark:text-blue-400" />
      </div>
      {activities.length ? (
        <ol className="mt-5 max-h-[27rem] space-y-4 overflow-y-auto pr-1">
          {activities.map((item) => (
            <li
              key={item.id}
              className="relative flex gap-3 border-l-2 border-blue-100 pb-1 pl-4 last:border-transparent dark:border-slate-700"
            >
              <span className="absolute -left-[5px] top-1 h-2 w-2 rounded-full bg-[#1D4ED8] ring-4 ring-white dark:ring-slate-900" />
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold uppercase tracking-wide text-royal dark:text-blue-400">
                  {getActivityLabel(item)}
                </p>
                <p className="mt-0.5 truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
                  {item.title}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {formatDateTime(item.occurred_at)}
                </p>
              </div>
              {item.score !== null && item.score !== undefined && (
                <span className="shrink-0 self-center text-sm font-extrabold text-[#1D4ED8] dark:text-blue-400">
                  {item.score}
                </span>
              )}
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-5 rounded-xl bg-[#EEF4FF] px-4 py-6 text-center text-sm text-slate-500 dark:bg-slate-800 dark:text-slate-400">
          Aktivitas belajar akan muncul setelah kamu mulai mengerjakan materi.
        </p>
      )}
    </section>
  );
}

function ScoreChart({ modules, scoreByModule }) {
  return (
    <div
      className="mt-4 rounded-2xl bg-[#0A2472] p-4 text-white sm:p-5"
      aria-label="Grafik batang nilai Final Exam per modul"
    >
      <div
        className="grid h-48 items-end gap-2 sm:gap-4"
        style={{
          gridTemplateColumns: `repeat(${Math.max(modules.length, 1)}, minmax(0, 1fr))`,
        }}
      >
        {modules.map((module, index) => {
          const score = scoreByModule.get(module.module_id);
          const hasScore = score !== undefined && score !== null;
          return (
            <div
              key={module.module_id || `module-${index + 1}`}
              className="flex h-full min-w-0 flex-col items-center justify-end gap-2"
            >
              <span className="text-[10px] font-bold text-white sm:text-xs">
                {hasScore ? score : "-"}
              </span>
              <div className="flex h-32 w-full items-end rounded-t-lg bg-white/10">
                <div
                  title={`${module.title}: ${hasScore ? `${score}/100` : "belum ada nilai"}`}
                  aria-label={`${module.title}: ${hasScore ? `${score} dari 100` : "belum ada nilai"}`}
                  className={`w-full rounded-t-lg bg-[#FACC15] transition-all ${
                    hasScore ? "hover:brightness-110" : "opacity-20"
                  }`}
                  style={{ height: `${hasScore ? Math.max(score, 3) : 3}%` }}
                />
              </div>
              <span className="max-w-full truncate text-[9px] text-blue-100 sm:text-[11px]">
                Modul {module.module_number || index + 1}
              </span>
            </div>
          );
        })}
      </div>
      <div className="mt-4 flex justify-between border-t border-white/20 pt-3 text-[10px] text-blue-100">
        <span>0</span>
        <span>Nilai (maks. 100)</span>
        <span>100</span>
      </div>
    </div>
  );
}

function ProgressCard({ module }) {
  const total = module.total_chapters || 0;
  const completed = module.completed_chapters || 0;
  return (
    <article className="rounded-xl border border-blue-100 bg-[#EEF4FF] p-3 dark:border-slate-700 dark:bg-slate-800">
      <p className="truncate text-xs font-bold text-[#0A2472] dark:text-blue-200">
        {module.title}
      </p>
      <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
        {total ? `${completed}/${total} Bab Selesai` : "Belum ada data bab"}
      </p>
      {total > 0 && (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-blue-200 dark:bg-slate-700">
          <div
            className="h-full rounded-full bg-[#1D4ED8] dark:bg-blue-400"
            style={{ width: `${Math.round((completed / total) * 100)}%` }}
          />
        </div>
      )}
    </article>
  );
}

export default function MyLearningPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState({
    in_progress: [],
    completed: [],
    activity: [],
    modules: [],
  });
  const [review, setReview] = useState(null);
  const [reviewError, setReviewError] = useState("");
  const [reviewLoading, setReviewLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    api("/my-learning")
      .then((result) => {
        if (active) {
          setData({
            in_progress: result.in_progress || [],
            completed: result.completed || [],
            activity: result.activity || [],
            modules: result.modules || [],
          });
        }
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const latestFinalExam = useMemo(
    () =>
      [...data.completed, ...data.in_progress]
        .filter(
          (item) =>
            item.type === "final_exam"
            && (item.latest_attempt_id || item.attempt_id),
        )
        .sort(
          (left, right) =>
            new Date(
              right.latest_completed_at || right.completed_at || 0,
            ).getTime()
            - new Date(
              left.latest_completed_at || left.completed_at || 0,
            ).getTime(),
        )[0] || null,
    [data.completed, data.in_progress],
  );
  const reviewAttemptId =
    latestFinalExam?.latest_attempt_id || latestFinalExam?.attempt_id;

  useEffect(() => {
    if (!reviewAttemptId) {
      setReview(null);
      setReviewError("");
      return undefined;
    }

    let active = true;
    setReviewLoading(true);
    setReviewError("");
    api(`/quizzes/attempts/${reviewAttemptId}/review`)
      .then((result) => {
        if (active) setReview(result);
      })
      .catch((err) => {
        if (active) {
          setReview(null);
          setReviewError(err.message);
        }
      })
      .finally(() => {
        if (active) setReviewLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reviewAttemptId]);

  const moduleSlots = data.modules;

  const scoreByModule = useMemo(() => {
    const scores = new Map();
    moduleSlots.forEach((module) => {
      if (module.final_exam_score !== null && module.final_exam_score !== undefined) {
        scores.set(module.module_id, module.final_exam_score);
      }
    });
    return scores;
  }, [moduleSlots]);

  const quizRows = useMemo(
    () =>
      data.modules
        .flatMap((module) => module.quizzes || [])
        .sort((left, right) => {
          const dateDifference =
            new Date(right.completed_at || 0).getTime()
            - new Date(left.completed_at || 0).getTime();
          return dateDifference || left.module_number - right.module_number;
        }),
    [data.modules],
  );

  const openReview = () => {
    if (!latestFinalExam || !reviewAttemptId) return;
    navigate(`/modul/${latestFinalExam.module_id}?review=${reviewAttemptId}`);
  };

  const startQuiz = (quiz) => {
    navigate(`/modul/${quiz.module_id}?quiz_id=${quiz.id}`);
  };

  const activities = useMemo(
    () =>
      [...data.activity].sort(
        (left, right) =>
          new Date(right.occurred_at || 0).getTime()
          - new Date(left.occurred_at || 0).getTime(),
      ),
    [data.activity],
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-white dark:bg-slate-950">
        <TopNavbar focus title="Dashboard My Learning" />
        <main className="mx-auto max-w-7xl space-y-4 px-4 py-5 sm:px-6">
          <div className="h-40 animate-pulse rounded-2xl bg-sky-soft dark:bg-slate-900" />
          <div className="grid gap-4 lg:grid-cols-12">
            <div className="h-[30rem] animate-pulse rounded-2xl bg-sky-soft dark:bg-slate-900 lg:col-span-4" />
            <div className="h-[30rem] animate-pulse rounded-2xl bg-sky-soft dark:bg-slate-900 lg:col-span-8" />
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950">
      <TopNavbar focus title="Dashboard My Learning" />
      <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6">
        <section className="mb-5 flex items-center justify-between gap-4 overflow-hidden rounded-2xl bg-gradient-to-r from-[#0A2472] to-[#1D4ED8] px-6 py-3 text-white shadow-card sm:px-8 sm:py-3.5">
          <div className="relative z-10 max-w-2xl">
            <p className="text-sm font-semibold text-blue-100">
              {user?.name ? `Hai, ${user.name}` : "Perjalanan belajarmu"}
            </p>
            <h1 className="mt-1 text-xl font-bold tracking-tight sm:text-2xl">
              Papan Hasil Belajar ALINT
            </h1>
            <p className="mt-2 text-sm text-blue-100">
              Pantau nilai ujian, progres bab, dan aktivitas belajarmu.
            </p>
          </div>
          <MascotAvatar
            src="/assets/cheer.png"
            alt="Maskot ALINT"
            variant="banner-compact"
          />
        </section>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
          >
            Gagal memuat papan hasil belajar: {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-4">
            <ResultCard
              item={latestFinalExam}
              review={review}
              reviewLoading={reviewLoading}
              reviewError={reviewError}
              onReview={openReview}
            />
            <ActivityCard activities={activities} />
          </div>

          <div className="space-y-4 lg:col-span-8">
            <section className="rounded-2xl border border-blue-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
              <div className="flex items-start gap-3">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#EEF4FF] text-royal dark:bg-blue-950 dark:text-blue-300">
                  <Trophy size={20} />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                    Grafik Nilai Final Exam per Modul
                  </h2>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    Perkembangan nilai ujianmu di setiap modul.
                  </p>
                </div>
              </div>
              <ScoreChart modules={moduleSlots} scoreByModule={scoreByModule} />
              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {moduleSlots.map((module) => (
                  <ProgressCard key={module.module_id} module={module} />
                ))}
              </div>
            </section>

            <section className="rounded-2xl border border-blue-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-3 border-b border-blue-100 pb-4 dark:border-slate-700">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                    Nilai Setiap Mini Quiz
                  </h2>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    Hasil kuis dan ujian yang tersedia di modulmu.
                  </p>
                </div>
                <BookOpenCheck
                  size={20}
                  className="shrink-0 text-royal dark:text-blue-400"
                />
              </div>
              {quizRows.length ? (
                <div className="mt-4 space-y-3">
                  {quizRows.map((quiz) => {
                    const attempted = quiz.attempt_count > 0;
                    return (
                      <article
                        key={quiz.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-950"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            {quiz.type === "final_exam" ? (
                              <Trophy
                                size={16}
                                className="shrink-0 text-royal dark:text-blue-400"
                              />
                            ) : (
                              <BookOpen
                                size={16}
                                className="shrink-0 text-royal dark:text-blue-400"
                              />
                            )}
                            <h3 className="truncate text-sm font-bold text-slate-800 dark:text-slate-100">
                              {quiz.title}
                            </h3>
                          </div>
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            {quiz.type === "final_exam" ? "Final Exam" : "Mini Quiz"}
                            {quiz.module_number
                              ? ` · Modul ${quiz.module_number}`
                              : ""}
                            {quiz.bab_title ? ` · ${quiz.bab_title}` : ""}
                          </p>
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            {attempted
                              ? formatDateTime(quiz.completed_at)
                              : "Belum pernah dikerjakan"}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-3">
                          <span className="min-w-12 text-right text-sm font-extrabold text-[#1D4ED8] dark:text-blue-400">
                            {attempted ? `${quiz.score}/100` : "-"}
                          </span>
                          <button
                            type="button"
                            onClick={() => startQuiz(quiz)}
                            className="inline-flex h-9 items-center justify-center gap-1 rounded-full bg-gradient-to-r from-[#0A2472] to-[#1D4ED8] px-4 text-xs font-bold text-white transition hover:brightness-110"
                          >
                            {attempted ? "Ulangi" : "Kerjakan"}
                            <ChevronRight size={15} />
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <p className="mt-4 rounded-xl bg-[#EEF4FF] px-4 py-6 text-center text-sm text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                  Belum ada Mini Quiz atau Final Exam di modul yang tersedia.
                </p>
              )}
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
