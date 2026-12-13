import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Hexagon,
  Lightbulb,
  Lock,
  RotateCcw,
  TriangleAlert,
  X,
} from "lucide-react";
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import MascotAvatar from "../components/MascotAvatar.jsx";
import PageBanner from "../components/PageBanner.jsx";
import { BrainMascotPlaceholder } from "../components/Placeholders.jsx";
import TopNavbar from "../components/TopNavbar.jsx";
import RichContent from "../components/RichContent.jsx";
import { api } from "../lib/api.js";

const optionLetters = ["A", "B", "C", "D"];
const readingSectionKey = (type, id) => `${type}:${id}`;
const readingSectionId = (key) => `reading-${key.replace(":", "-")}`;

function optionText(question, letter) {
  return question?.[`option_${letter.toLowerCase()}`] || "";
}

function getVisibleReadingSection() {
  return [...document.querySelectorAll("[data-reading-section]")]
    .filter((section) => {
      const rect = section.getBoundingClientRect();
      return rect.top < window.innerHeight * 0.35 && rect.bottom > 96;
    })
    .sort(
      (left, right) =>
        left.getBoundingClientRect().top - right.getBoundingClientRect().top,
    )
    .pop();
}

function getExampleText(example) {
  if (!example) return "";
  let value = example;
  if (typeof example === "string") {
    try {
      value = JSON.parse(example);
    } catch {
      return example;
    }
  }
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const safeEntries = Object.entries(value).filter(
      ([key]) => !/^(answer|correct|correct_option|correct_answer)$/i.test(key),
    );
    return safeEntries
      .map(([key, content]) => `**${key}:**\n\n${String(content)}`)
      .join("\n\n");
  }
  return String(value);
}

function getFirstFormula(content) {
  const match = String(content || "").match(
    /\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$[^$\n]+\$/,
  );
  return match?.[0] || "";
}

function formatTimer(totalSeconds) {
  if (totalSeconds === null || totalSeconds === undefined) return "00:40:00";
  const s = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  const seconds = s % 60;
  return [hours, minutes, seconds]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
}

function SidebarProgress({
  chapter,
  completedMaterials,
  completedOverviewBabIds,
  completedSummaryBabIds,
  completedQuizzes,
}) {
  const hasSummary = Boolean(chapter.summary);
  const total = chapter.materials.length + chapter.quizzes.length + 1
    + Number(hasSummary);
  const complete = Number(completedOverviewBabIds.has(chapter.id))
    + chapter.materials.filter((material) => completedMaterials.has(material.id))
      .length
    + Number(hasSummary && completedSummaryBabIds.has(chapter.id))
    + chapter.quizzes.filter((quiz) => completedQuizzes.has(quiz.id)).length;
  const percent = total ? Math.round((complete / total) * 100) : 0;
  return (
    <div className="mt-2">
      <div className="h-1.5 overflow-hidden rounded-full bg-blue-100 dark:bg-slate-700">
        <div
          className="h-full rounded-full bg-royal"
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="mt-1 text-right text-[10px] font-semibold text-slate-500 dark:text-slate-400">
        {percent}%
      </p>
    </div>
  );
}

function SidebarItem({
  label,
  completed,
  active,
  itemRef,
  isQuiz,
  locked = false,
  tooltip,
  onClick,
}) {
  return (
    <button
      type="button"
      ref={itemRef}
      onClick={onClick}
      disabled={locked}
      title={locked ? tooltip : undefined}
      aria-label={locked ? `${label}. ${tooltip}` : label}
      className={`flex min-h-11 w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition ${
        locked
          ? "cursor-not-allowed text-slate-500 dark:text-slate-500"
          : active
          ? "bg-blue-100 font-semibold text-royal dark:bg-blue-950/70 dark:text-blue-200"
          : "text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800"
      }`}
    >
      {locked ? (
        <Lock size={15} className="shrink-0 text-slate-500 dark:text-slate-500" />
      ) : completed ? (
        <span className="grid h-4 w-4 shrink-0 place-items-center rounded-full bg-royal text-white shadow-xs dark:bg-blue-500">
          <Check size={11} strokeWidth={3} />
        </span>
      ) : (
        <Hexagon
          size={16}
          className="shrink-0 text-royal stroke-[1.8] dark:text-blue-400"
        />
      )}
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {isQuiz && (
        <span className="rounded-full bg-blue-50 px-1.5 py-0.5 text-[9px] font-semibold text-royal dark:bg-blue-950 dark:text-blue-300">
          Quiz
        </span>
      )}
    </button>
  );
}

function QuestionNavigator({
  questions,
  index,
  answers,
  onSelect,
  review = false,
  details = [],
}) {
  return (
    <aside className="rounded-xl border border-blue-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-slate-800 dark:text-slate-100">
          Navigasi Soal
        </h3>
        <span className="rounded-full bg-sky-soft px-2 py-0.5 text-xs font-semibold text-royal dark:bg-blue-950 dark:text-blue-300">
          {questions.length} Soal
        </span>
      </div>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
        Soal {index + 1} dari {questions.length}
      </p>
      <div className="mt-4 grid max-h-[380px] grid-cols-4 gap-2 overflow-y-auto pr-1">
        {questions.map((question, questionIndex) => {
          const reviewItem = details[questionIndex];
          let colors =
            "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700";
          if (review) {
            colors = reviewItem?.is_correct
                  ? "bg-[#0A2472] text-white shadow-xs"
              : "bg-red-600 text-white shadow-xs";
          } else if (questionIndex === index) {
                colors = "bg-[#0A2472] text-white ring-2 ring-blue-300/50 shadow-xs";
          } else if (answers[question.id]) {
            colors =
                  "bg-green-100 font-bold text-green-800 dark:bg-green-950 dark:text-green-200 border border-green-200 dark:border-green-800";
          }
          return (
            <button
              key={question.id ?? question.question_id}
              type="button"
              onClick={() => onSelect(questionIndex)}
              className={`grid aspect-square place-items-center rounded-lg text-xs font-bold transition ${colors}`}
              aria-label={`Buka soal ${questionIndex + 1}`}
            >
              {questionIndex + 1}
            </button>
          );
        })}
      </div>
      <div className="mt-4 space-y-2 border-t border-blue-50 pt-3 text-[10px] text-slate-500 dark:border-slate-700 dark:text-slate-400">
        {review ? (
          <>
            <Legend color="bg-[#0A2472]" label="Jawaban Benar" />
            <Legend color="bg-red-600" label="Jawaban Salah" />
          </>
        ) : (
          <>
            <Legend
              color="bg-slate-100 dark:bg-slate-800"
              label="Belum dijawab"
            />
            <Legend
              color="bg-green-100 dark:bg-green-950 border border-green-200 dark:border-green-800"
              label="Sudah dijawab"
            />
            <Legend color="bg-[#0A2472]" label="Soal saat ini" />
          </>
        )}
      </div>
    </aside>
  );
}

function Legend({ color, label }) {
  return (
    <div className="flex items-center gap-2">
      <span className={`h-2.5 w-2.5 rounded-sm ${color}`} />
      <span>{label}</span>
    </div>
  );
}

export default function ModulePage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [module, setModule] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [active, setActive] = useState(null);
  const [openChapters, setOpenChapters] = useState(new Set());
  const [chapterNavigationOpen, setChapterNavigationOpen] = useState(false);
  const [completedMaterials, setCompletedMaterials] = useState(new Set());
  const [completedOverviewBabIds, setCompletedOverviewBabIds] = useState(new Set());
  const [completedSummaryBabIds, setCompletedSummaryBabIds] = useState(new Set());
  const [completedQuizzes, setCompletedQuizzes] = useState(new Set());
  const [activeSectionKey, setActiveSectionKey] = useState("");
  const [progressObserverKey, setProgressObserverKey] = useState(0);
  const [answers, setAnswers] = useState({});
  const [questionIndex, setQuestionIndex] = useState(0);
  const [reviewIndex, setReviewIndex] = useState(0);
  const [reviewFilter, setReviewFilter] = useState("all");
  const [result, setResult] = useState(null);
  const [resultAnimationKey, setResultAnimationKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState("");
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [resettingProgress, setResettingProgress] = useState(false);
  const [resetError, setResetError] = useState("");
  const [toast, setToast] = useState("");
  const [remainingSeconds, setRemainingSeconds] = useState(null);
  const [quizSetup, setQuizSetup] = useState(null);
  const [loadingQuizId, setLoadingQuizId] = useState("");
  const [pausedQuiz, setPausedQuiz] = useState(null);
  const [exampleIndex, setExampleIndex] = useState(0);
  const answersRef = useRef({});
  const activeSidebarItemRef = useRef(null);
  const sidebarRef = useRef(null);
  const endTimeRef = useRef(null);
  const quizStartedAtRef = useRef(null);
  const sectionStatus = useRef(new Map());
  const sectionRequests = useRef(new Map());
  const sectionProgressRecorder = useRef(null);
  const resetInProgress = useRef(false);
  const lastReadingTarget = useRef(null);
  const activeSectionKeyRef = useRef("");
  const isProgrammaticScrollRef = useRef(false);
  const hasUserScrolledRef = useRef(false);
  const scrollChapterIdRef = useRef(null);
  const programmaticScrollTimerRef = useRef(null);
  const programmaticScrollCleanupRef = useRef(null);
  const submitLock = useRef(false);
  const timeoutSubmitStarted = useRef(false);

  useEffect(() => () => {
    if (programmaticScrollTimerRef.current) {
      window.clearTimeout(programmaticScrollTimerRef.current);
    }
    programmaticScrollCleanupRef.current?.();
    isProgrammaticScrollRef.current = false;
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timeout = window.setTimeout(() => setToast(""), 3000);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  useEffect(() => {
    if (!resetDialogOpen) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === "Escape" && !resettingProgress) {
        setResetDialogOpen(false);
      }
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [resetDialogOpen, resettingProgress]);

  const recordSectionProgress = (contentType, babId, subBabId = null) => {
    if (resetInProgress.current) return Promise.resolve();
    const itemId = contentType === "sub_bab" ? subBabId : babId;
    const key = readingSectionKey(contentType, itemId);
    if (sectionStatus.current.get(key) === "completed") return Promise.resolve();
    if (sectionRequests.current.has(key)) {
      return sectionRequests.current.get(key);
    }

    sectionStatus.current.set(key, "completed");
    const request = api("/progress/sections", {
      method: "POST",
      body: {
        bab_id: babId,
        content_type: contentType,
        ...(contentType === "sub_bab" ? { sub_bab_id: subBabId } : {}),
        status: "completed",
      },
    })
      .then(() => {
        if (contentType === "sub_bab") {
          setCompletedMaterials((current) => new Set(current).add(subBabId));
        } else if (contentType === "overview") {
          setCompletedOverviewBabIds((current) => new Set(current).add(babId));
        } else if (contentType === "summary") {
          setCompletedSummaryBabIds((current) => new Set(current).add(babId));
        }
      })
      .catch((err) => {
        if (sectionStatus.current.get(key) === "completed") {
          sectionStatus.current.delete(key);
        }
        setActionError(err.message);
        throw err;
      })
      .finally(() => {
        sectionRequests.current.delete(key);
      });
    sectionRequests.current.set(key, request);
    return request;
  };

  sectionProgressRecorder.current = recordSectionProgress;

  const beginProgrammaticScroll = (key) => {
    if (programmaticScrollTimerRef.current) {
      window.clearTimeout(programmaticScrollTimerRef.current);
    }
    programmaticScrollCleanupRef.current?.();
    isProgrammaticScrollRef.current = true;
    activeSectionKeyRef.current = key;

    const finishScroll = () => {
      if (programmaticScrollTimerRef.current) {
        window.clearTimeout(programmaticScrollTimerRef.current);
      }
      programmaticScrollTimerRef.current = null;
      programmaticScrollCleanupRef.current?.();
      programmaticScrollCleanupRef.current = null;
      isProgrammaticScrollRef.current = false;
      const currentKey = getVisibleReadingSection()?.dataset.readingSection || key;
      activeSectionKeyRef.current = currentKey;
      setActiveSectionKey(currentKey);
    };
    const handleScroll = () => {
      if (programmaticScrollTimerRef.current) {
        window.clearTimeout(programmaticScrollTimerRef.current);
      }
      programmaticScrollTimerRef.current = window.setTimeout(finishScroll, 800);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    programmaticScrollCleanupRef.current = () =>
      window.removeEventListener("scroll", handleScroll);
    programmaticScrollTimerRef.current = window.setTimeout(finishScroll, 800);
  };

  const chooseReadingSection = (chapter, contentType, itemId = chapter.id) => {
    const key = readingSectionKey(contentType, itemId);
    setActionError("");
    setQuizSetup(null);
    if (lastReadingTarget.current?.chapterId !== chapter.id) {
      hasUserScrolledRef.current = false;
    }
    setOpenChapters(new Set([chapter.id]));
    setActive({ type: "chapter_reading", item: chapter, chapterId: chapter.id });
    setActiveSectionKey(key);
    beginProgrammaticScroll(key);
    lastReadingTarget.current = { chapterId: chapter.id, key };
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        document
          .getElementById(readingSectionId(key))
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
  };

  useEffect(() => {
    let activeRequest = true;
    setLoading(true);
    setError("");
    const reviewAttemptId = searchParams.get("review");
    const navigationTarget = location.state?.resume_target ?? location.state ?? {};
    const targetSubBabId = searchParams.get("sub_bab_id")
      ?? navigationTarget.subchapterId
      ?? navigationTarget.subchapter_id;
    const targetBabId = searchParams.get("bab_id")
      ?? navigationTarget.chapterId
      ?? navigationTarget.chapter_id;
    const targetSectionType = navigationTarget.sectionType
      ?? navigationTarget.content_type;
    const targetSectionId = navigationTarget.sectionId
      ?? navigationTarget.itemId;
    const targetQuizId = searchParams.get("quiz_id");
    const goToExam = searchParams.get("go_to_exam") === "true"
      || navigationTarget.go_to_exam === true
      || location.pathname.endsWith("/exam");
    const firstChapterTarget = searchParams.get("first_chapter") === "true";

    api(`/modules/${id}`)
      .then(async (data) => {
        if (!activeRequest) return;
        setModule(data);
        setCompletedMaterials(new Set(data.completedMaterials || []));
        setCompletedOverviewBabIds(
          new Set(data.completedOverviewBabIds || []),
        );
        setCompletedSummaryBabIds(new Set(data.completedSummaryBabIds || []));
        setCompletedQuizzes(new Set(data.completedQuizzes || []));
        sectionStatus.current = new Map([
          ...(data.completedMaterials || []).map((materialId) => [
            readingSectionKey("sub_bab", materialId),
            "completed",
          ]),
          ...(data.completedOverviewBabIds || []).map((babId) => [
            readingSectionKey("overview", babId),
            "completed",
          ]),
          ...(data.completedSummaryBabIds || []).map((babId) => [
            readingSectionKey("summary", babId),
            "completed",
          ]),
        ]);
        sectionRequests.current.clear();
        const chapters = data.chapters || [];
        const firstChapter = chapters[0];
        setOpenChapters(new Set(firstChapter ? [firstChapter.id] : []));

        if (firstChapterTarget && firstChapter) {
          setQuizSetup(null);
          setResult(null);
          chooseReadingSection(firstChapter, "overview");
          navigate(`/modul/${id}`, { replace: true });
          return;
        }

        if (reviewAttemptId) {
          const review = await api(
            `/quizzes/attempts/${reviewAttemptId}/review`,
          );
          if (!activeRequest) return;
          setQuizSetup(null);
          setResult(review);
          setReviewFilter("all");
          setReviewIndex(0);
          setActive({
            type: "review",
            item: {
              id: review.quiz_id,
              title: review.quiz_title,
              type: review.quiz_type,
            },
          });
          return;
        }

        if (goToExam) {
          const finalQuiz = (data.finalQuizzes || []).find(
            (quiz) => quiz.type === "final_exam",
          );
          if (finalQuiz && !finalQuiz.locked) {
            chooseQuiz(finalQuiz);
            return;
          }
          if (finalQuiz?.locked) {
            navigate(`/modul/${id}`, { replace: true });
            return;
          }
        }

        if (targetSubBabId) {
          const chapter = chapters.find((item) =>
            item.materials?.some(
              (material) => String(material.id) === targetSubBabId,
            ),
          );
          const material = chapter?.materials.find(
            (item) => String(item.id) === targetSubBabId,
          );
          if (chapter && material) {
            chooseReadingSection(chapter, "sub_bab", material.id);
            return;
          }
        }

        if (targetSectionType && targetBabId) {
          const chapter = chapters.find(
            (item) => String(item.id) === String(targetBabId),
          );
          if (chapter && targetSectionType === "summary" && chapter.summary) {
            chooseSummary(chapter);
            return;
          }
          if (chapter && targetSectionType === "overview") {
            chooseOverview(chapter);
            return;
          }
          if (chapter && targetSectionType === "sub_bab") {
            const material = chapter.materials.find(
              (item) => String(item.id) === String(targetSectionId),
            );
            if (material) {
              chooseMaterial(material, chapter.id);
              return;
            }
          }
        }

        if (targetBabId) {
          const chapter = chapters.find(
            (item) => String(item.id) === targetBabId,
          );
          if (chapter) {
            chooseReadingSection(chapter, "overview");
            return;
          }
        }

        if (targetQuizId) {
          const quizEntry = [
            ...chapters.flatMap((chapter) =>
              (chapter.quizzes || []).map((quiz) => ({
                quiz,
                chapterId: chapter.id,
              })),
            ),
            ...(data.finalQuizzes || []).map((quiz) => ({
              quiz,
              chapterId: null,
            })),
          ].find(({ quiz }) => String(quiz.id) === targetQuizId);
          if (quizEntry) {
            if (
              quizEntry.quiz.type === "final_exam"
              && quizEntry.quiz.locked
            ) {
              navigate(`/modul/${id}`, { replace: true });
              return;
            }
            if (quizEntry.quiz.type === "mini_quiz") {
              const quizChapter = chapters.find(
                (chapter) => String(chapter.id) === String(quizEntry.chapterId),
              );
              const completedMaterialIds = new Set(data.completedMaterials || []);
              const materialsComplete = quizChapter
                && (quizChapter.materials || []).every((material) =>
                  completedMaterialIds.has(material.id),
                );
              if (quizChapter && !materialsComplete) {
                chooseReadingSection(quizChapter, "overview");
                return;
              }
            }
            chooseQuiz(quizEntry.quiz, quizEntry.chapterId);
            return;
          }
        }

        if (firstChapter) {
          chooseReadingSection(firstChapter, "overview");
        } else if (data.summary) {
          setActive({ type: "module_summary", item: data });
        } else {
          setActive(null);
        }
      })
      .catch((err) => {
        if (activeRequest) setError(err.message);
      })
      .finally(() => {
        if (activeRequest) setLoading(false);
      });
    return () => {
      activeRequest = false;
    };
  }, [id, location.pathname, location.state, searchParams]);

  useEffect(() => {
    if (sidebarRef.current?.contains(activeSidebarItemRef.current)) {
      activeSidebarItemRef.current.scrollIntoView({
        block: "nearest",
        behavior: "smooth",
      });
    }
  }, [activeSectionKey, openChapters]);

  const activeReadingChapter =
    active?.type === "chapter_reading"
      ? module?.chapters?.find(
          (chapter) => String(chapter.id) === String(active.chapterId),
        )
      : null;

  useEffect(() => {
    const chapterId = activeReadingChapter?.id ?? null;
    if (scrollChapterIdRef.current !== chapterId) {
      hasUserScrolledRef.current = false;
      scrollChapterIdRef.current = chapterId;
    }
  }, [activeReadingChapter?.id]);

  useEffect(() => {
    if (!activeReadingChapter || typeof IntersectionObserver === "undefined") {
      return undefined;
    }

    const sectionObserver = new IntersectionObserver(
      () => {
        if (isProgrammaticScrollRef.current) return;
        const currentSection = getVisibleReadingSection();
        if (currentSection) {
          const key = currentSection.dataset.readingSection;
          activeSectionKeyRef.current = key;
          setActiveSectionKey(key);
        }
      },
      { rootMargin: "-96px 0px -65% 0px", threshold: 0 },
    );
    const completeSentinel = (sentinel) => {
      if (
        !hasUserScrolledRef.current
        || isProgrammaticScrollRef.current
        || !sentinel?.dataset.readingCompletion
      ) return;
      const [contentType, rawId] = sentinel.dataset.readingCompletion.split(":");
      const key = readingSectionKey(contentType, Number(rawId));
      if (
        sectionStatus.current.get(key) === "completed"
        || sectionRequests.current.has(key)
      ) return;
      sectionProgressRecorder.current(
        contentType,
        activeReadingChapter.id,
        contentType === "sub_bab" ? Number(rawId) : null,
      )
        .then(() => completionObserver.unobserve(sentinel))
        .catch(() => {});
    };
    const completionObserver = new IntersectionObserver(
      (entries) => {
        if (!hasUserScrolledRef.current || isProgrammaticScrollRef.current) return;
        entries.forEach((entry) => {
          if (entry.isIntersecting) completeSentinel(entry.target);
        });
      },
      { rootMargin: "0px", threshold: 0 },
    );
    let manualScrollFrame = null;
    let scrollbarPointerId = null;
    const markVisibleSentinels = () => {
      if (!hasUserScrolledRef.current || isProgrammaticScrollRef.current) return;
      document.querySelectorAll("[data-reading-completion]").forEach((sentinel) => {
        const rect = sentinel.getBoundingClientRect();
        if (rect.top <= window.innerHeight && rect.bottom >= 0) {
          completeSentinel(sentinel);
        }
      });
    };
    const markManualScroll = () => {
      if (isProgrammaticScrollRef.current) return;
      hasUserScrolledRef.current = true;
      if (manualScrollFrame !== null) {
        window.cancelAnimationFrame(manualScrollFrame);
      }
      manualScrollFrame = window.requestAnimationFrame(markVisibleSentinels);
    };
    const handleKeyDown = (event) => {
      const scrollKeys = [
        "ArrowDown",
        "ArrowUp",
        "ArrowLeft",
        "ArrowRight",
        "PageDown",
        "PageUp",
      ];
      const target = event.target instanceof Element ? event.target : null;
      if (
        scrollKeys.includes(event.key)
        && !target?.closest("input, textarea, select, [contenteditable='true']")
      ) markManualScroll();
    };
    const handleScroll = () => {
      if (scrollbarPointerId !== null) markManualScroll();
      if (
        hasUserScrolledRef.current
        && !isProgrammaticScrollRef.current
        && window.innerHeight + window.scrollY
          >= document.documentElement.scrollHeight - 24
      ) {
        const subchapterSentinels = document.querySelectorAll(
          '[data-reading-completion^="sub_bab:"]',
        );
        completeSentinel(subchapterSentinels[subchapterSentinels.length - 1]);
      }
    };
    const handlePointerDown = (event) => {
      if (
        event.clientX >= document.documentElement.clientWidth
        || event.clientY >= document.documentElement.clientHeight
      ) scrollbarPointerId = event.pointerId;
    };
    const handlePointerUp = (event) => {
      if (event.pointerId === scrollbarPointerId) scrollbarPointerId = null;
    };

    document.querySelectorAll("[data-reading-section]").forEach((section) => {
      sectionObserver.observe(section);
    });
    document
      .querySelectorAll("[data-reading-completion]")
      .forEach((sentinel) => completionObserver.observe(sentinel));
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("wheel", markManualScroll, { passive: true });
    window.addEventListener("touchmove", markManualScroll, { passive: true });
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("pointerdown", handlePointerDown, true);
    window.addEventListener("pointerup", handlePointerUp, true);

    return () => {
      sectionObserver.disconnect();
      completionObserver.disconnect();
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("wheel", markManualScroll);
      window.removeEventListener("touchmove", markManualScroll);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("pointerdown", handlePointerDown, true);
      window.removeEventListener("pointerup", handlePointerUp, true);
      if (manualScrollFrame !== null) {
        window.cancelAnimationFrame(manualScrollFrame);
      }
    };
  }, [active?.type, active?.chapterId, activeReadingChapter, progressObserverKey]);

  const chooseMaterial = (material, chapterId) => {
    const chapter = (module?.chapters || []).find(
      (item) => String(item.id) === String(chapterId),
    );
    if (chapter) chooseReadingSection(chapter, "sub_bab", material.id);
  };

  const chooseOverview = (chapter) =>
    chooseReadingSection(chapter, "overview");

  const chooseSummary = (chapter) =>
    chooseReadingSection(chapter, "summary");

  const chooseModuleSummary = () => {
    if (!module) return;
    setActionError("");
    setActive({ type: "module_summary", item: module });
  };

  const chooseQuiz = async (quiz, chapterId = null) => {
    if (
      quiz.type === "mini_quiz"
      && pausedQuiz?.item.id === quiz.id
      && active?.type !== "quiz"
    ) {
      resumeMiniQuiz();
      return;
    }
    if (loadingQuizId) return;
    setActionError("");
    if (chapterId != null) {
      setOpenChapters(new Set([chapterId]));
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
    setLoadingQuizId(String(quiz.id));
    try {
      const loadedQuiz = { ...quiz, ...await api(`/quizzes/${quiz.id}`) };
      if (loadedQuiz.type === "mini_quiz" && loadedQuiz.has_attempt) {
        const latestAttempt = loadedQuiz.latest_attempt;
        const details = latestAttempt?.questions_snapshot
          || latestAttempt?.details
          || [];
        setPausedQuiz(null);
        setResult({
          ...latestAttempt,
          details,
          total_questions: details.length,
          incorrect_count: latestAttempt?.wrong_count ?? 0,
          best_score: latestAttempt?.score ?? 0,
        });
        setResultAnimationKey((current) => current + 1);
        setActive({ type: "result", item: loadedQuiz, chapterId });
        return;
      }
      setPausedQuiz(null);
      if (quiz.type === "final_exam") {
        setQuizSetup({ quiz: loadedQuiz, chapterId });
        setActive({ type: "quiz_setup", item: loadedQuiz, chapterId });
        return;
      }
      setQuizSetup(null);
      setAnswers({});
      answersRef.current = {};
      setQuestionIndex(0);
      setResult(null);
      setRemainingSeconds(null);
      endTimeRef.current = null;
      quizStartedAtRef.current = Date.now();
      submitLock.current = false;
      timeoutSubmitStarted.current = false;
      setActive({ type: "quiz", item: loadedQuiz, chapterId });
    } catch (err) {
      setActionError(err.message);
    } finally {
      setLoadingQuizId("");
    }
  };

  const startFinalExam = async (useTimer) => {
    if (!quizSetup) return;
    const { quiz, chapterId } = quizSetup;
    const remainingAttempts = quiz.remaining_attempts
      ?? Math.max(0, 2 - (quiz.attempts || []).length);
    if (remainingAttempts <= 0) return;
    if (loadingQuizId) return;
    setActionError("");
    setLoadingQuizId(String(quiz.id));
    try {
      const startedExam = await api(`/quizzes/${quiz.id}/start`, {
        method: "POST",
        body: { use_timer: useTimer },
      });
      const startedAt = new Date(startedExam.started_at).getTime();
      const durationMins = Number(startedExam.duration_minutes) || null;
      const expiresAt = durationMins
        ? startedAt + durationMins * 60_000
        : null;
      const initialSeconds = expiresAt
        ? Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000))
        : null;

      setQuizSetup(null);
      setAnswers({});
      answersRef.current = {};
      setQuestionIndex(0);
      setResult(null);
      setRemainingSeconds(initialSeconds);
      endTimeRef.current = expiresAt;
      quizStartedAtRef.current = startedAt;
      submitLock.current = false;
      timeoutSubmitStarted.current = false;
      setActive({
        type: "quiz",
        item: { ...quiz, ...startedExam },
        chapterId,
        useTimer: Boolean(durationMins),
      });
    } catch (err) {
      setActionError(err.message);
    } finally {
      setLoadingQuizId("");
    }
  };

  const questions =
    active?.type === "quiz" ? active.item.QuizQuestions || [] : [];
  const currentQuestion = questions[questionIndex];
  const expectedQuestionCount =
    active?.type === "quiz"
      ? active.item.type === "mini_quiz"
        ? 5
        : 20
      : null;
  const exampleQuestions = pausedQuiz?.item.QuizQuestions || [];
  const exampleQuestion = exampleQuestions[exampleIndex];

  const saveMiniQuizForLater = () => {
    if (active?.type !== "quiz" || active.item?.type !== "mini_quiz") return;
    setPausedQuiz({
      item: active.item,
      chapterId: active.chapterId,
      questionIndex,
      answers: { ...answersRef.current },
    });
  };

  const resumeMiniQuiz = () => {
    if (!pausedQuiz) return;
    setAnswers(pausedQuiz.answers);
    answersRef.current = pausedQuiz.answers;
    setQuestionIndex(pausedQuiz.questionIndex);
    setPausedQuiz(null);
    setActive({
      type: "quiz",
      item: pausedQuiz.item,
      chapterId: pausedQuiz.chapterId,
    });
    setActionError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openLearnByExample = () => {
    if (active?.type !== "quiz" || active.item?.type !== "mini_quiz") return;
    saveMiniQuizForLater();
    setExampleIndex(questionIndex);
    setActive({
      type: "example",
      item: active.item,
      chapterId: active.chapterId,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSelectAnswer = (questionId, letter) => {
    setAnswers((current) => {
      const next = { ...current, [questionId]: letter };
      answersRef.current = next;
      return next;
    });
  };

  const returnToMaterial = () => {
    saveMiniQuizForLater();
    const target = lastReadingTarget.current;
    const mappedChapterId = currentQuestion?.target_chapter_id;
    const chapterId = mappedChapterId
      ?? active?.chapterId
      ?? target?.chapterId;
    const chapter = (module?.chapters || []).find(
      (item) => String(item.id) === String(chapterId),
    );
    if (!chapter) {
      if (module?.chapters?.[0]) chooseOverview(module.chapters[0]);
      return;
    }

    if (currentQuestion?.target_subchapter_id) {
      const material = (chapter.materials || []).find(
        (item) => String(item.id) === String(currentQuestion.target_subchapter_id),
      );
      if (material) {
        chooseMaterial(material, chapter.id);
        return;
      }
    }
    chooseOverview(chapter);
  };

  const submitQuiz = async () => {
    if (!active?.item || !questions.length || submitLock.current) return;
    submitLock.current = true;
    setSubmitting(true);
    setActionError("");
    try {
      const currentAnswers = answersRef.current || answers;
      const submitted = await api(`/quizzes/${active.item.id}/submit`, {
        method: "POST",
        body: {
          answers: Object.entries(currentAnswers).map(
            ([question_id, selected_option]) => ({
              question_id: Number(question_id),
              selected_option:
                questions.find((question) => String(question.id) === question_id)
                  ?.option_mapping?.[selected_option] || selected_option,
            }),
          ),
          question_ids: questions.map((question) => question.id),
          ...(active.item.type === "final_exam"
            ? { exam_session_id: active.item.exam_session_id }
            : {
                duration_seconds: quizStartedAtRef.current
                  ? Math.max(
                      0,
                      Math.round((Date.now() - quizStartedAtRef.current) / 1000),
                    )
                  : null,
              }),
        },
      });
      setResult(submitted);
      setResultAnimationKey((current) => current + 1);
      setCompletedQuizzes((current) => new Set(current).add(active.item.id));
      setActive((current) => ({ ...current, type: "result" }));
    } catch (err) {
      setActionError(err.message);
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  };

  useEffect(() => {
    if (
      active?.type !== "quiz" ||
      active.item?.type !== "final_exam" ||
      remainingSeconds === null ||
      submitting
    ) {
      return undefined;
    }

    const interval = setInterval(() => {
      if (!endTimeRef.current) return;
      const secondsLeft = Math.max(
        0,
        Math.round((endTimeRef.current - Date.now()) / 1000),
      );
      setRemainingSeconds(secondsLeft);
      if (secondsLeft <= 0) {
        clearInterval(interval);
        if (!timeoutSubmitStarted.current && !submitLock.current) {
          timeoutSubmitStarted.current = true;
          void submitQuiz();
        }
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [active, submitting]);

  const continueLearning = async () => {
    if (active?.item?.type === "mini_quiz" && active.chapterId != null) {
      const currentChapterIndex = (module?.chapters || []).findIndex(
        (chapter) => String(chapter.id) === String(active.chapterId),
      );
      const nextChapter = module?.chapters?.[currentChapterIndex + 1];
      if (nextChapter) {
        chooseOverview(nextChapter);
        return;
      }

      const finalExam = (module?.finalQuizzes || []).find(
        (quiz) => quiz.type === "final_exam",
      );
      if (finalExam && !completedQuizzes.has(finalExam.id)) {
        await chooseQuiz({ ...finalExam, locked: finalExamLocked });
        return;
      }

      try {
        const modules = await api("/modules");
        const currentOrder = Number(module?.order_index ?? module?.module_number);
        const nextModule = modules
          .filter((item) => Number(item.order_index ?? item.module_number) > currentOrder)
          .sort(
            (left, right) =>
              Number(left.order_index ?? left.module_number)
              - Number(right.order_index ?? right.module_number),
          )[0];
        if (nextModule) {
          navigate(`/modul/${nextModule.id}?first_chapter=true`);
        } else {
          navigate("/");
        }
      } catch (err) {
        setActionError(err.message);
      }
      return;
    }

    if (active?.chapterId != null) {
      returnToMaterial();
    } else if (module.chapters?.[0]) {
      chooseOverview(module.chapters[0]);
    } else {
      navigate("/");
    }
  };

  const toggleChapter = (chapterId) => {
    setOpenChapters((current) => {
      const next = new Set(current);
      if (next.has(chapterId)) next.delete(chapterId);
      else next.add(chapterId);
      return next;
    });
  };

  const resetModuleProgress = async () => {
    if (!module || resettingProgress || resetInProgress.current) return;
    resetInProgress.current = true;
    setResettingProgress(true);
    setResetError("");
    try {
      await Promise.allSettled([...sectionRequests.current.values()]);
      await api(`/progress/module/${id}`, { method: "DELETE" });

      setCompletedMaterials(new Set());
      setCompletedOverviewBabIds(new Set());
      setCompletedSummaryBabIds(new Set());
      const miniQuizIds = new Set([
        ...(module.chapters || []).flatMap((chapter) =>
          (chapter.quizzes || [])
            .filter((quiz) => quiz.type === "mini_quiz")
            .map((quiz) => quiz.id),
        ),
        ...(module.finalQuizzes || [])
          .filter((quiz) => quiz.type === "mini_quiz")
          .map((quiz) => quiz.id),
      ]);
      setCompletedQuizzes((current) =>
        new Set([...current].filter((quizId) => !miniQuizIds.has(quizId))),
      );
      sectionStatus.current.clear();
      sectionRequests.current.clear();
      setActionError("");
      setResetDialogOpen(false);

      const firstChapter = module.chapters?.[0];
      if (firstChapter) {
        setOpenChapters(new Set([firstChapter.id]));
        chooseOverview(firstChapter);
      } else if (module.summary) {
        chooseModuleSummary();
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        setActive(null);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      setToast("Progress modul berhasil diatur ulang");
    } catch (err) {
      setResetError(err.message);
    } finally {
      resetInProgress.current = false;
      setProgressObserverKey((current) => current + 1);
      setResettingProgress(false);
    }
  };

  const isQuizActive =
    active && ["quiz", "example", "result", "review"].includes(active.type);
  const reviewQuestions = (result?.details || []).filter(
    (detail) =>
      reviewFilter === "all" ||
      (reviewFilter === "correct" && detail.is_correct) ||
      (reviewFilter === "wrong" && !detail.is_correct),
  );
  const reviewQuestion = reviewQuestions[reviewIndex];
  const activeChapter = module?.chapters?.find(
    (chapter) => chapter.id === active?.chapterId,
  );
  const activeChapterIndex = (module?.chapters || []).findIndex(
    (chapter) => chapter.id === activeChapter?.id,
  );
  const isMiniQuizLocked = (chapter, quiz) =>
    quiz.type === "mini_quiz"
    && !(chapter.materials || []).every((material) =>
      completedMaterials.has(material.id),
    );
  const miniQuizLockTooltip =
    "Selesaikan seluruh materi di bab ini untuk membuka Mini Quiz";
  const finalExamLocked = !module?.chapters?.length
    || module.chapters.some((chapter) => (
      !completedOverviewBabIds.has(chapter.id)
      || !(chapter.materials || []).every((material) =>
        completedMaterials.has(material.id),
      )
      || !(chapter.quizzes || [])
        .filter((quiz) => quiz.type === "mini_quiz")
        .every((quiz) => completedQuizzes.has(quiz.id))
    ));
  const finalExamLockTooltip =
    "Selesaikan seluruh materi dan Mini Quiz di modul ini untuk membuka Final Exam";
  const incompletePrerequisites =
    activeChapterIndex > 0
      ? module.chapters.slice(0, activeChapterIndex).filter((chapter) => {
          const units = [
            completedOverviewBabIds.has(chapter.id),
            ...(chapter.materials || []).map((material) =>
              completedMaterials.has(material.id),
            ),
            completedSummaryBabIds.has(chapter.id),
            ...(chapter.quizzes || []).map((quiz) =>
              completedQuizzes.has(quiz.id),
            ),
          ];
          return units.length > 0 && !units.every(Boolean);
        })
      : [];
  const isExamMode = Boolean(quizSetup)
    || active?.item?.type === "final_exam";
  const finalExamAttempts = quizSetup?.quiz?.attempts || [];
  const finalExamRemaining = quizSetup?.quiz?.remaining_attempts
    ?? Math.max(0, 2 - finalExamAttempts.length);
  const miniQuizTitle = active?.item?.type === "mini_quiz"
    ? String(active.item.title || "").replace(/^(?:Mini Quiz\s+Bab\s+\d+\s*:\s*)+/i, "").trim()
    : "";
  const bannerTitle = active?.type === "chapter_reading"
    ? `Bab ${Math.max(1, activeChapterIndex + 1)}: ${activeReadingChapter?.title || ""}`
    : active?.type === "quiz"
      ? active.item.type === "mini_quiz"
        ? `Mini Quiz Bab ${Math.max(1, activeChapterIndex + 1)}: ${miniQuizTitle || active.item.title}`
        : `Final Exam: ${active.item.title}`
      : active?.type === "example"
        ? "Learn by Example"
        : active?.type === "result"
          ? active.item.type === "mini_quiz" ? "Hasil Mini Quiz" : "Final Exam Result"
          : active?.type === "review"
            ? active.item.type === "mini_quiz" ? "Pembahasan Mini Quiz" : "Pembahasan Final Exam"
            : active?.type === "module_summary"
              ? `Ringkasan Modul: ${module?.title || ""}`
              : module?.title || "Materi Pembelajaran";
  const canResumeMiniQuiz = Boolean(
    pausedQuiz
    && (
      active?.type === "example"
      || active?.type === "chapter_reading"
    ),
  );
  const hasBannerActions =
    (active?.type === "quiz" && active.item.type === "mini_quiz")
    || canResumeMiniQuiz
    || (active?.type === "result" && active.item.type === "mini_quiz");

  const returnToModuleMaterial = () => {
    if (!module) return;
    navigate(`/modul/${module.id}?first_chapter=true`);
  };

  const repeatMiniQuiz = async () => {
    if (active?.type !== "result" || active.item?.type !== "mini_quiz") return;
    if (loadingQuizId) return;
    const previousQuiz = active.item;
    const chapterId = active.chapterId;
    setActionError("");
    setLoadingQuizId(String(previousQuiz.id));
    try {
      const quiz = {
        ...previousQuiz,
        ...await api(`/quizzes/${previousQuiz.id}?retake=true`),
      };
      setPausedQuiz(null);
      setAnswers({});
      answersRef.current = {};
      setQuestionIndex(0);
      setResult(null);
      setQuizSetup(null);
      setRemainingSeconds(null);
      endTimeRef.current = null;
      quizStartedAtRef.current = Date.now();
      submitLock.current = false;
      timeoutSubmitStarted.current = false;
      setActive({
        type: "quiz",
        item: quiz,
        chapterId,
      });
    } catch (err) {
      setActionError(err.message);
    } finally {
      setLoadingQuizId("");
    }
  };

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950">
      <TopNavbar focus title={module?.title || "Modul"} />

      {active && active.type !== "quiz_setup" && (
        <div className="sticky top-16 z-20 mx-4 max-w-7xl bg-white pb-3 pt-3 dark:bg-slate-950 sm:mx-6 xl:mx-auto">
          <PageBanner
            eyebrow={module?.title || "ALINT"}
            title={bannerTitle}
            description={active.type === "chapter_reading"
              ? "Pelajari materi dan contoh untuk memahami setiap konsep."
              : undefined}
            artwork={
              <MascotAvatar
                src="/assets/cheer.png"
                alt="Maskot ALINT"
                variant="banner-artwork"
              />
            }
          >
            {hasBannerActions && (
              <>
                {active.type === "quiz" && active.item.type === "mini_quiz" && (
                  <>
                    <button
                      type="button"
                      onClick={openLearnByExample}
                      className="inline-flex h-9 items-center gap-2 rounded-full bg-white px-4 text-xs font-bold text-[#0A2472] transition hover:bg-blue-50"
                    >
                      <Lightbulb size={15} /> Learn by Example
                    </button>
                    <button
                      type="button"
                      onClick={returnToMaterial}
                      className="inline-flex h-9 items-center gap-2 rounded-full bg-[#FACC15] px-4 text-xs font-bold text-[#0A2472] transition hover:brightness-95"
                    >
                      <ArrowLeft size={15} /> Kembali ke Materi
                    </button>
                  </>
                )}
                {canResumeMiniQuiz && (
                  <button
                    type="button"
                    onClick={resumeMiniQuiz}
                    className="inline-flex h-9 items-center gap-2 rounded-full bg-[#FACC15] px-4 text-xs font-bold text-[#0A2472] transition hover:brightness-95"
                  >
                    Lanjutkan Mini Quiz <ChevronRight size={15} />
                  </button>
                )}
                {active.type === "result" && active.item.type === "mini_quiz" && (
                  <button
                    type="button"
                    onClick={repeatMiniQuiz}
                    className="inline-flex h-9 items-center gap-2 rounded-full bg-[#FACC15] px-4 text-xs font-bold text-[#0A2472] transition hover:brightness-95"
                  >
                    Ulangi Mini Quiz <RotateCcw size={15} />
                  </button>
                )}
              </>
            )}
          </PageBanner>
        </div>
      )}

      <main className={`mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-4 sm:px-6 ${
        isExamMode ? "lg:grid-cols-1" : "lg:grid-cols-12"
      }`}>
        {!isExamMode && (
        <aside ref={sidebarRef} className="rounded-xl border border-blue-200 bg-sky-soft p-3 dark:border-slate-800 dark:bg-slate-900 lg:sticky lg:top-20 lg:col-span-4 lg:max-h-[calc(100vh-7rem)] lg:self-start lg:overflow-y-auto">
          <button
            type="button"
            aria-expanded={chapterNavigationOpen}
            onClick={() => setChapterNavigationOpen((open) => !open)}
            className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-2 text-left text-sm font-bold text-[#0A2472] dark:text-blue-300 lg:hidden"
          >
            <span>Daftar bab dan navigasi materi</span>
            <ChevronDown
              size={18}
              className={`shrink-0 transition ${chapterNavigationOpen ? "rotate-180" : ""}`}
            />
          </button>
          <div className={`${chapterNavigationOpen ? "block" : "hidden"} max-h-[65vh] overflow-y-auto lg:block lg:max-h-none lg:overflow-visible`}>
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="h-14 animate-pulse rounded-lg bg-white/70 dark:bg-slate-800"
                />
              ))}
            </div>
          ) : module?.chapters?.length ||
            module?.finalQuizzes?.length ||
            module?.summary ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 px-2 pb-2">
                <h2 className="text-xs font-extrabold uppercase tracking-wide text-[#0A2472] dark:text-blue-300">
                  DAFTAR BAB
                </h2>
                <button
                  type="button"
                  title="Reset Progress Modul Ini"
                  aria-label="Reset Progress Modul Ini"
                  disabled={resettingProgress}
                  onClick={() => {
                    setResetError("");
                    setResetDialogOpen(true);
                  }}
                  className="rounded-lg p-1.5 text-slate-500 transition hover:bg-white hover:text-rose-600 disabled:opacity-50 dark:text-slate-400 dark:hover:bg-slate-800"
                >
                  <RotateCcw size={15} />
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                {module.summary ? (
                  <div className="min-w-0 flex-1">
                    <SidebarItem
                      label="Ringkasan Modul"
                      active={active?.type === "module_summary"}
                      onClick={chooseModuleSummary}
                    />
                  </div>
                ) : (
                  <span className="min-w-0 flex-1 px-2.5 py-2 text-xs text-slate-500 dark:text-slate-400">
                    Ringkasan Modul
                  </span>
                )}
              </div>
              {module.chapters.map((chapter, chapterIndex) => {
                const isOpen = openChapters.has(chapter.id);
                return (
                  <section
                    key={chapter.id}
                    className="border-b border-blue-200/80 pb-2 last:border-0 dark:border-slate-800"
                  >
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => chooseOverview(chapter)}
                        className="min-h-11 min-w-0 flex-1 truncate px-1 py-2 text-left font-bold text-royal dark:text-blue-300"
                      >
                        {chapter.title}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleChapter(chapter.id)}
                        aria-label={`${isOpen ? "Tutup" : "Buka"} ${chapter.title}`}
                        aria-expanded={isOpen}
                        className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-royal hover:bg-white dark:text-blue-300 dark:hover:bg-slate-800"
                      >
                        <ChevronDown
                          size={16}
                          className={
                            isOpen
                              ? "rotate-180 transition"
                              : "transition"
                          }
                        />
                      </button>
                    </div>
                    <SidebarProgress
                      chapter={chapter}
                      completedMaterials={completedMaterials}
                      completedOverviewBabIds={completedOverviewBabIds}
                      completedSummaryBabIds={completedSummaryBabIds}
                      completedQuizzes={completedQuizzes}
                    />
                    {isOpen && (
                      <div className="mt-2 space-y-0.5">
                        <SidebarItem
                          label="Pengantar Bab"
                          completed={completedOverviewBabIds.has(chapter.id)}
                          active={active?.type === "chapter_reading"
                            && active.chapterId === chapter.id
                            && activeSectionKey === readingSectionKey("overview", chapter.id)}
                          itemRef={active?.type === "chapter_reading"
                            && active.chapterId === chapter.id
                            && activeSectionKey === readingSectionKey("overview", chapter.id)
                            ? activeSidebarItemRef
                            : undefined}
                          onClick={() => chooseOverview(chapter)}
                        />
                        {chapter.materials.map((material) => (
                          <SidebarItem
                            key={`material-${material.id}`}
                            label={material.title}
                            completed={completedMaterials.has(material.id)}
                            active={active?.type === "chapter_reading"
                              && active.chapterId === chapter.id
                              && activeSectionKey === readingSectionKey("sub_bab", material.id)}
                            itemRef={active?.type === "chapter_reading"
                              && active.chapterId === chapter.id
                              && activeSectionKey === readingSectionKey("sub_bab", material.id)
                              ? activeSidebarItemRef
                              : undefined}
                            onClick={() => chooseMaterial(material, chapter.id)}
                          />
                        ))}
                        {chapter.summary && (
                          <SidebarItem
                            label="Ringkasan Bab"
                            completed={completedSummaryBabIds.has(chapter.id)}
                            active={active?.type === "chapter_reading"
                              && active.chapterId === chapter.id
                              && activeSectionKey === readingSectionKey("summary", chapter.id)}
                            itemRef={active?.type === "chapter_reading"
                              && active.chapterId === chapter.id
                              && activeSectionKey === readingSectionKey("summary", chapter.id)
                              ? activeSidebarItemRef
                              : undefined}
                            onClick={() => chooseSummary(chapter)}
                          />
                        )}
                        {chapter.quizzes.map((quiz) => (
                          <SidebarItem
                            key={`quiz-${quiz.id}`}
                            label={quiz.type === "mini_quiz"
                              ? `Mini Quiz Bab ${chapterIndex + 1}`
                              : quiz.title}
                            completed={completedQuizzes.has(quiz.id)}
                            active={active?.item.id === quiz.id && isQuizActive}
                            itemRef={active?.item.id === quiz.id && isQuizActive
                              ? activeSidebarItemRef
                              : undefined}
                            isQuiz
                            locked={isMiniQuizLocked(chapter, quiz)}
                            tooltip={miniQuizLockTooltip}
                            onClick={() => chooseQuiz(quiz, chapter.id)}
                          />
                        ))}
                      </div>
                    )}
                  </section>
                );
              })}
              {module.finalQuizzes?.map((quiz) => (
                <SidebarItem
                  key={`final-${quiz.id}`}
                  label="Final Exam"
                  completed={completedQuizzes.has(quiz.id)}
                  active={active?.item.id === quiz.id && isQuizActive}
                  itemRef={active?.item.id === quiz.id && isQuizActive
                    ? activeSidebarItemRef
                    : undefined}
                  isQuiz
                  locked={finalExamLocked}
                  tooltip={finalExamLockTooltip}
                  onClick={() => chooseQuiz(quiz)}
                />
              ))}
            </div>
          ) : !loading && !error ? (
            <div className="px-3 py-8 text-center">
              <p className="font-semibold text-royal dark:text-blue-300">
                Belum ada bab
              </p>
              <p className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">
                Materi untuk modul ini akan tampil setelah ditambahkan oleh
                Admin.
              </p>
            </div>
          ) : null}
          </div>
        </aside>
        )}

        <section className={`min-w-0 ${
          isExamMode ? "lg:col-span-full" : "lg:col-span-8"
        }`}>
          {!loading && incompletePrerequisites.length > 0 && active && (
            <div className="mb-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/30 dark:text-amber-200">
              <TriangleAlert size={18} className="mt-0.5 shrink-0" />
              <p>
                <strong>Syarat belajar:</strong> kamu belum menyelesaikan{" "}
                {incompletePrerequisites
                  .map((chapter) => chapter.title)
                  .join(", ")}
                . Kamu tetap dapat melanjutkan bab ini.
              </p>
            </div>
          )}
          {loading ? (
            <div className="h-[28rem] animate-pulse rounded-xl bg-sky-soft dark:bg-slate-900" />
          ) : error ? (
            <div
              role="alert"
              className="rounded-xl border border-blue-200 p-8 text-center dark:border-slate-800"
            >
              <p className="font-semibold text-slate-800 dark:text-slate-100">
                {error}
              </p>
              <Link
                to="/"
                className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-royal dark:text-blue-400"
              >
                <ArrowLeft size={16} /> Kembali ke Homepage
              </Link>
            </div>
          ) : !module ? null : active?.type === "module_summary" ? (
            <article className="rounded-xl border border-blue-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-semibold uppercase tracking-wide text-royal dark:text-blue-400">
                Ringkasan Modul
              </p>
              <h2 className="mt-2 text-2xl font-bold text-[#0A2472] dark:text-blue-300">
                {module.title}
              </h2>
              {module.summary ? (
                <RichContent
                  content={module.summary}
                  className="mt-6 max-w-4xl"
                />
              ) : (
                <p className="mt-6 text-sm text-slate-500 dark:text-slate-400">
                  Ringkasan modul belum tersedia.
                </p>
              )}
            </article>
          ) : active?.type === "chapter_reading" && activeReadingChapter ? (
            <div className="space-y-5">
              {actionError && (
                <p
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300"
                >
                  {actionError}
                </p>
              )}
              <article
                id={readingSectionId(
                  readingSectionKey("overview", activeReadingChapter.id),
                )}
                data-reading-section={readingSectionKey(
                  "overview",
                  activeReadingChapter.id,
                )}
                className="scroll-mt-24 rounded-xl border border-blue-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <p className="text-xs font-semibold uppercase tracking-wide text-royal dark:text-blue-400">
                  Pengantar Bab
                </p>
                <h2 className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
                  {activeReadingChapter.title}
                </h2>
                {activeReadingChapter.overview ? (
                  <RichContent
                    content={activeReadingChapter.overview}
                    className="mt-6 max-w-4xl"
                  />
                ) : (
                  <p className="mt-6 text-sm text-slate-500 dark:text-slate-400">
                    Pengantar bab belum tersedia.
                  </p>
                )}
                <div
                  data-reading-completion={readingSectionKey(
                    "overview",
                    activeReadingChapter.id,
                  )}
                  aria-hidden="true"
                  className="h-px w-full pointer-events-none"
                />
              </article>

              {activeReadingChapter.materials.map((material) => {
                const key = readingSectionKey("sub_bab", material.id);
                return (
                  <article
                    key={key}
                    id={readingSectionId(key)}
                    data-reading-section={key}
                    className="scroll-mt-24 rounded-xl border border-blue-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="mb-6 flex flex-wrap items-start justify-between gap-3 border-b border-blue-50 pb-5 dark:border-slate-800">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-royal dark:text-blue-400">
                          {activeReadingChapter.title}
                        </p>
                        <h2 className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
                          {material.title}
                        </h2>
                      </div>
                      {completedMaterials.has(material.id) && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-royal dark:bg-blue-950 dark:text-blue-300">
                          <Check size={14} /> Selesai
                        </span>
                      )}
                    </div>
                    {material.content ? (
                      <RichContent
                        content={material.content}
                        className="max-w-4xl"
                      />
                    ) : (
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        Materi ini belum memiliki konten.
                      </p>
                    )}
                    <div
                      data-reading-completion={key}
                      aria-hidden="true"
                      className="h-px w-full pointer-events-none"
                    />
                  </article>
                );
              })}

              <article
                id={readingSectionId(
                  readingSectionKey("summary", activeReadingChapter.id),
                )}
                data-reading-section={readingSectionKey(
                  "summary",
                  activeReadingChapter.id,
                )}
                className="scroll-mt-24 rounded-xl border border-blue-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <p className="text-xs font-semibold uppercase tracking-wide text-royal dark:text-blue-400">
                  Ringkasan Bab
                </p>
                <h2 className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
                  {activeReadingChapter.title}
                </h2>
                {activeReadingChapter.summary ? (
                  <RichContent
                    content={activeReadingChapter.summary}
                    className="mt-6 max-w-4xl"
                  />
                ) : (
                  <p className="mt-6 text-sm text-slate-500 dark:text-slate-400">
                    Ringkasan bab belum tersedia.
                  </p>
                )}
                <div
                  data-reading-completion={readingSectionKey(
                    "summary",
                    activeReadingChapter.id,
                  )}
                  aria-hidden="true"
                  className="h-px w-full pointer-events-none"
                />
              </article>

              {activeReadingChapter.quizzes
                .filter((quiz) => quiz.type === "mini_quiz")
                .map((quiz) => (
                  <section
                    key={`mini-quiz-cta-${quiz.id}`}
                    className="flex flex-col items-start justify-between gap-4 rounded-xl border border-blue-200 bg-sky-soft p-5 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-royal dark:text-blue-400">
                        Mini Quiz Bab
                      </p>
                      <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">
                        {quiz.title}
                      </h2>
                      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                        Uji pemahamanmu setelah menyelesaikan seluruh materi bab.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isMiniQuizLocked(activeReadingChapter, quiz)}
                      title={isMiniQuizLocked(activeReadingChapter, quiz)
                        ? miniQuizLockTooltip
                        : undefined}
                      onClick={() => chooseQuiz(quiz, activeReadingChapter.id)}
                      className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-royal px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-royal-dark disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isMiniQuizLocked(activeReadingChapter, quiz)
                        ? <><Lock size={16} /> Mini Quiz Terkunci</>
                        : <>Mulai Mini Quiz <ChevronRight size={17} /></>}
                    </button>
                  </section>
                ))}
              {activeReadingChapter.id === module.chapters.at(-1)?.id
                && module.finalQuizzes?.filter(
                  (quiz) => quiz.type === "final_exam",
                ).map((quiz) => (
                  <section
                    key={`final-exam-cta-${quiz.id}`}
                    className="flex flex-col items-start justify-between gap-4 rounded-xl border border-blue-200 bg-sky-soft p-5 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-royal dark:text-blue-400">
                        Ujian Akhir Modul
                      </p>
                      <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">
                        {quiz.title}
                      </h2>
                    </div>
                    <button
                      type="button"
                      disabled={finalExamLocked}
                      title={finalExamLocked ? finalExamLockTooltip : undefined}
                      onClick={() => chooseQuiz({
                        ...quiz,
                        locked: finalExamLocked,
                      })}
                      className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-royal px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-royal-dark disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {finalExamLocked
                        ? <><Lock size={16} /> Final Exam Terkunci</>
                        : <>Buka Final Exam <ChevronRight size={17} /></>}
                    </button>
                  </section>
                ))}
            </div>
          ) : active?.type === "example" ? (
            exampleQuestion ? (
              <div className="space-y-5">
              <div className="grid items-start gap-5 lg:grid-cols-2">
                <article className="rounded-2xl border border-blue-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
                  <h2 className="border-b border-blue-100 pb-4 text-lg font-extrabold text-[#0A2472] dark:border-slate-700 dark:text-blue-300">
                    Contoh Soal
                  </h2>
                  {exampleQuestion.example_similar ? (
                    <RichContent
                      content={getExampleText(exampleQuestion.example_similar)}
                      className="mt-4 text-slate-700 dark:text-slate-200"
                    />
                  ) : (
                    <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
                      Admin belum menambahkan contoh serupa untuk soal ini.
                    </p>
                  )}
                </article>
                <div className="space-y-5">
                  <section className="rounded-2xl border border-blue-200 bg-blue-50/80 p-5 dark:border-slate-700 dark:bg-slate-900">
                    <h2 className="mb-3 text-sm font-extrabold text-[#0A2472] dark:text-blue-300">
                      Rumus Utama
                    </h2>
                    {getFirstFormula(
                      getExampleText(exampleQuestion.example_similar)
                      || exampleQuestion.question_text,
                    ) ? (
                      <div className="rounded-xl border border-blue-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-950">
                        <RichContent
                          content={getFirstFormula(
                            getExampleText(exampleQuestion.example_similar)
                            || exampleQuestion.question_text,
                          )}
                          className="text-center text-[#1D4ED8] dark:text-blue-300"
                        />
                      </div>
                    ) : (
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        Rumus belum ditambahkan pada contoh ini.
                      </p>
                    )}
                  </section>
                  <section className="rounded-2xl border border-blue-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
                    <h2 className="mb-3 text-sm font-extrabold text-[#0A2472] dark:text-blue-300">
                      Langkah Pembahasan
                    </h2>
                    {exampleQuestion.explanation ? (
                      <RichContent
                        content={exampleQuestion.explanation}
                        className="text-slate-700 dark:text-slate-200"
                      />
                    ) : (
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        Langkah pembahasan belum tersedia.
                      </p>
                    )}
                  </section>
                </div>
              </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-blue-200 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
                <p className="font-bold text-slate-800 dark:text-slate-100">
                  Contoh soal belum tersedia
                </p>
                <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                  Kuis ini belum memiliki data soal untuk ditampilkan.
                </p>
              </div>
            )
          ) : !active ? (
            <div className="grid min-h-[50vh] place-items-center rounded-xl border border-blue-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
              <div>
                <p className="text-lg font-bold text-slate-800 dark:text-slate-100">
                  Konten belum tersedia
                </p>
                <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                  Bab, materi, dan kuis modul ini akan ditampilkan di sini.
                </p>
              </div>
            </div>
          ) : quizSetup ? (
            <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#0A2472] to-[#1D4ED8] p-5 text-white shadow-card">
              <div className="mx-auto max-w-4xl">
                <p className="text-center text-xs font-bold uppercase tracking-[0.2em] text-blue-200">
                  Final Exam
                </p>
                <h2 className="mt-2 text-center text-2xl font-extrabold sm:text-3xl">
                  Tantangan Akhir Modul
                </h2>
                <p className="mx-auto mt-3 max-w-2xl text-center text-sm leading-6 text-blue-100">
                  Uji pemahamanmu terhadap seluruh materi modul. Pastikan kamu
                  membaca instruksi sebelum memulai.
                </p>
                <div className="mt-7 grid gap-3 sm:grid-cols-3">
                  {[
                    {
                      title: "Cakupan Materi",
                      detail: `${module?.chapters?.length || 0} bab dalam ${module?.title || "modul ini"}`,
                    },
                    {
                      title: "Jumlah Soal",
                      detail: `${quizSetup.quiz.QuizQuestions?.length || 20} soal pilihan ganda`,
                    },
                    {
                      title: "Durasi Pengerjaan",
                      detail: `${Number(quizSetup.quiz.duration_minutes) || 40} menit`,
                    },
                  ].map((item) => (
                    <div
                      key={item.title}
                      className="rounded-2xl bg-[#FACC15] p-4 text-[#0A2472] shadow-sm"
                    >
                      <p className="text-xs font-bold uppercase tracking-wide">
                        {item.title}
                      </p>
                      <p className="mt-2 text-sm font-extrabold">{item.detail}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-5 rounded-2xl bg-[#FACC15] p-5 text-[#0A2472]">
                  <h3 className="text-base font-extrabold">
                    Instruksi Pengerjaan Final Exam
                  </h3>
                  <ol className="mt-3 grid gap-x-8 gap-y-2 text-sm leading-6 sm:grid-cols-2">
                    {[
                      "Baca setiap soal dengan teliti sebelum memilih jawaban.",
                      "Pilih satu jawaban terbaik untuk setiap soal.",
                      "Gunakan navigasi soal untuk meninjau jawaban.",
                      "Periksa kembali jawaban sebelum mengumpulkan ujian.",
                      "Jika timer aktif, ujian dikumpulkan otomatis saat waktu habis.",
                    ].map((instruction, index) => (
                      <li key={instruction} className="flex gap-2">
                        <span className="font-extrabold">{index + 1}.</span>
                        <span>{instruction}</span>
                      </li>
                    ))}
                  </ol>
                </div>
                <section className="mt-5 rounded-2xl bg-white p-5 text-slate-800 shadow-sm dark:bg-slate-900 dark:text-slate-100">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-base font-extrabold text-[#0A2472] dark:text-blue-300">
                      Riwayat Percobaan Final Exam
                    </h3>
                    <p className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-royal dark:bg-blue-950 dark:text-blue-200">
                      Sisa kesempatan ujian: {finalExamRemaining} dari 2 kali
                    </p>
                  </div>
                  {finalExamAttempts.length ? (
                    <div className="mt-3 space-y-3">
                      {finalExamAttempts.map((attempt) => (
                        <article
                          key={attempt.id}
                          className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-blue-100 p-4 dark:border-slate-700"
                        >
                          <div>
                            <h4 className="font-bold">
                              Percobaan {attempt.attempt_number}
                            </h4>
                            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                              Nilai/Skor: {attempt.score}/100 · Jumlah Jawaban Benar: {attempt.correct_count} · Jumlah Jawaban Salah: {attempt.wrong_count}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              navigate(`/modul/${module.id}?review=${attempt.id}`);
                            }}
                            className="rounded-full border border-blue-200 px-4 py-2 text-sm font-bold text-royal transition hover:bg-sky-soft dark:border-slate-700 dark:text-blue-300 dark:hover:bg-slate-800"
                          >
                            Lihat Pembahasan
                          </button>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                      Belum ada percobaan Final Exam pada modul ini.
                    </p>
                  )}
                  {finalExamRemaining <= 0 && (
                    <p className="mt-3 text-sm font-semibold text-red-600 dark:text-red-400">
                      Batas maksimal 2x percobaan telah tercapai
                    </p>
                  )}
                </section>
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={returnToModuleMaterial}
                    className="rounded-full border border-white/50 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-white/10"
                  >
                    {"< Kembali ke Materi"}
                  </button>
                  <button
                    type="button"
                    onClick={() => startFinalExam(true)}
                    disabled={finalExamRemaining <= 0 || Boolean(loadingQuizId)}
                    className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-extrabold text-[#0A2472] shadow-sm transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Clock3 size={17} />
                    {loadingQuizId ? "Menyiapkan..." : "Mulai Ujian"}
                  </button>
                  <button
                    type="button"
                    onClick={() => startFinalExam(false)}
                    disabled={finalExamRemaining <= 0 || Boolean(loadingQuizId)}
                    className="inline-flex items-center gap-2 rounded-full border border-white/60 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <X size={16} />
                    {loadingQuizId ? "Menyiapkan..." : "Mulai Tanpa Timer"}
                  </button>
                </div>
              </div>
            </div>
          ) : active.type === "quiz" ? (
            <div>
              <h2 className="mb-2 text-center text-xl font-bold text-[#0A2472] dark:text-blue-300 sm:text-2xl">
                {active.item.title}
              </h2>
              <p className="mb-4 text-center text-xs text-slate-500 dark:text-slate-400">
                {active.item.type === "mini_quiz"
                  ? "Mini Quiz · 5 soal · tanpa timer"
                  : "Final Exam · 20 soal · timer opsional 40 menit"}
              </p>
              {questions.length > 0 &&
                questions.length !== expectedQuestionCount && (
                  <p
                    role="status"
                    className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-center text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200"
                  >
                    Kuis ini saat ini memiliki {questions.length} soal, PRD
                    menetapkan {expectedQuestionCount} soal.
                  </p>
                )}
              {questions.length === 0 ? (
                <div className="rounded-xl border border-blue-200 p-8 text-center dark:border-slate-800">
                  <p className="font-semibold text-slate-800 dark:text-slate-100">
                    Kuis ini belum memiliki soal.
                  </p>
                </div>
              ) : (
                <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_260px]">
                  <div className="rounded-xl border border-blue-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                    <span className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${
                      active.item.type === "final_exam"
                        ? "bg-[#FACC15] text-[#0A2472]"
                        : "bg-sky-soft text-royal dark:bg-blue-950 dark:text-blue-300"
                    }`}>
                      Soal {questionIndex + 1} dari {questions.length}
                    </span>
                    <div className="mt-5 border-t border-blue-50 pt-4 dark:border-slate-800">
                      <RichContent
                        content={currentQuestion?.question_text}
                        className="text-slate-800 dark:text-slate-100"
                      />
                    </div>
                    <div className="mt-5 space-y-3">
                      {optionLetters.map((letter) => {
                        const selected =
                          answers[currentQuestion?.id] === letter;
                        return (
                          <button
                            key={letter}
                            type="button"
                            onClick={() =>
                              handleSelectAnswer(currentQuestion?.id, letter)
                            }
                            className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition ${
                              selected
                                ? "border-[#1D4ED8] bg-[#1D4ED8] text-white shadow-sm dark:border-blue-500 dark:bg-blue-700"
                                : "border-blue-100 bg-white hover:border-blue-300 hover:bg-blue-50/50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800"
                            }`}
                          >
                            <span
                              className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg text-sm font-bold ${
                                selected
                                  ? "bg-[#FACC15] text-[#0A2472] shadow-xs"
                                  : "border border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300"
                              }`}
                            >
                              {letter}
                            </span>
                            <RichContent
                              content={optionText(currentQuestion, letter)}
                              className={`pt-1 text-sm ${
                                selected
                                  ? "text-white !text-white [&_.katex]:!text-white [&_.katex_*]:!text-white [&_.katex-display]:!border-transparent [&_.katex-display]:!bg-transparent"
                                  : "text-slate-700 dark:text-slate-200"
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>
                    {actionError && (
                      <p role="alert" className="mt-4 text-sm text-red-600">
                        {actionError}
                      </p>
                    )}
                    <div className="mt-7 flex flex-wrap justify-between gap-3 border-t border-blue-50 pt-5 dark:border-slate-800">
                      <button
                        type="button"
                        disabled={questionIndex === 0}
                        onClick={() => setQuestionIndex((index) => index - 1)}
                        className="inline-flex items-center gap-1 rounded-full border border-blue-200 px-4 py-2 text-sm font-semibold text-[#0A2472] transition hover:bg-sky-soft disabled:opacity-40 dark:border-slate-700 dark:text-blue-300 dark:hover:bg-slate-800"
                      >
                        <ChevronLeft size={17} /> Sebelumnya
                      </button>
                      {questionIndex < questions.length - 1 ? (
                        <button
                          type="button"
                          onClick={() => setQuestionIndex((index) => index + 1)}
                          className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#0A2472] to-[#1D4ED8] px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:brightness-110"
                        >
                          Selanjutnya <ChevronRight size={17} />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={submitQuiz}
                          disabled={submitting}
                          className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#0A2472] to-[#1D4ED8] px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:brightness-110 disabled:opacity-60"
                        >
                          {submitting
                            ? "Mengirim..."
                            : active.item.type === "final_exam"
                              ? "Selesai & Kumpulkan"
                              : "Selesai"}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Panel Samping: Timer (jika final_exam) + Navigasi Soal */}
                  <div className="space-y-4">
                    {active.item.type === "final_exam" &&
                      remainingSeconds !== null && (
                        <div
                          role="timer"
                          aria-label="Sisa waktu ujian"
                          className="flex items-center justify-between rounded-full border border-yellow-300 bg-[#FACC15] px-4 py-3 text-[#0A2472] shadow-sm"
                        >
                          <span className="flex items-center gap-2 text-sm font-bold text-[#0A2472]">
                            <Clock3
                              size={19}
                              className="text-[#0A2472]"
                            />{" "}
                            Sisa Waktu
                          </span>
                          <time className="rounded-full border border-yellow-400 bg-white px-3 py-1 font-mono text-lg font-extrabold tracking-wider text-[#0A2472] tabular-nums shadow-xs">
                            {formatTimer(remainingSeconds)}
                          </time>
                        </div>
                      )}
                    {active.item.type === "final_exam" &&
                      remainingSeconds !== null &&
                      remainingSeconds > 0 &&
                      remainingSeconds <= 300 && (
                        <p
                          role="alert"
                          className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200"
                        >
                          Waktu tersisa 5 menit atau kurang. Ujian akan dikirim
                          otomatis saat waktu habis.
                        </p>
                      )}
                    <QuestionNavigator
                      questions={questions}
                      index={questionIndex}
                      answers={answers}
                      onSelect={setQuestionIndex}
                    />
                  </div>
                </div>
              )}
            </div>
          ) : active.type === "result" && result ? (
            <div className="rounded-xl border border-blue-200 bg-white px-5 py-8 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:px-10">
              <div className="mx-auto max-w-xl text-center">
                <BrainMascotPlaceholder
                  key={resultAnimationKey}
                  score={result.score}
                  showText
                />
                <p className="mt-5 text-4xl font-black text-royal dark:text-blue-400">
                  {result.score}/100
                </p>
                {result.best_score !== undefined &&
                  result.best_score !== result.score && (
                    <p className="mt-2 text-sm font-semibold text-slate-600 dark:text-slate-300">
                      Skor tertinggi: {result.best_score}/100
                    </p>
                  )}
                <div className="mx-auto mt-6 grid max-w-sm grid-cols-2 gap-3">
                  <div className="rounded-xl bg-royal px-3 py-3 text-white shadow-sm">
                    <div className="text-2xl font-bold">
                      {result.correct_count}
                    </div>
                    <div className="text-xs">Jawaban Benar</div>
                  </div>
                  <div className="rounded-xl border border-red-300 bg-red-50 px-3 py-3 text-red-600 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                    <div className="text-2xl font-bold">
                      {result.incorrect_count}
                    </div>
                    <div className="text-xs">Jawaban Salah</div>
                  </div>
                </div>
              </div>
              <div className="mx-auto mt-8 flex max-w-xl flex-col justify-center gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() => {
                    setReviewIndex(0);
                    setActive((current) => ({ ...current, type: "review" }));
                  }}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-full border border-blue-200 px-4 py-2.5 text-sm font-semibold text-[#0A2472] transition hover:bg-sky-soft dark:border-slate-700 dark:text-blue-300 dark:hover:bg-slate-800"
                >
                  <ChevronLeft size={17} /> Tinjau Pembahasan
                </button>
                <button
                  type="button"
                  onClick={continueLearning}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-full bg-gradient-to-r from-[#0A2472] to-[#1D4ED8] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:brightness-110"
                >
                  Lanjutkan Belajar <ChevronRight size={17} />
                </button>
              </div>
            </div>
          ) : active.type === "review" ? (
            <div>
              <h2 className="mb-4 text-center text-xl font-bold text-royal dark:text-blue-400 sm:text-2xl">
                Review Hasil - {active.item.title}
              </h2>
              <div
                className="mb-4 flex flex-wrap justify-center gap-2"
                role="group"
                aria-label="Filter hasil review"
              >
                {[
                  ["all", "Semua"],
                  ["correct", "Benar"],
                  ["wrong", "Salah"],
                ].map(([filter, label]) => (
                  <button
                    key={filter}
                    type="button"
                    aria-pressed={reviewFilter === filter}
                    onClick={() => {
                      setReviewFilter(filter);
                      setReviewIndex(0);
                    }}
                    className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                      reviewFilter === filter
                        ? "bg-royal text-white"
                        : "border border-blue-200 text-royal hover:bg-sky-soft dark:border-slate-700 dark:text-blue-300 dark:hover:bg-slate-800"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {!reviewQuestion ? (
                <p className="rounded-xl border border-blue-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                  Tidak ada soal pada kategori ini.
                </p>
              ) : (
                <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_260px]">
                  <article className="rounded-xl border border-blue-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                    <span className="inline-flex rounded-full bg-[#FACC15] px-3 py-1 text-xs font-bold text-[#0A2472]">
                      Soal {reviewIndex + 1} dari {reviewQuestions.length}
                    </span>
                    <div className="mt-5">
                      <RichContent
                        content={reviewQuestion.question_text}
                        className="text-slate-800 dark:text-slate-100"
                      />
                    </div>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <div className={`rounded-xl border p-4 ${
                        reviewQuestion.is_correct
                          ? "border-green-300 bg-green-50 dark:border-green-800 dark:bg-green-950/30"
                          : "border-red-300 bg-red-50 dark:border-red-800 dark:bg-red-950/30"
                      }`}>
                        <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                          Jawaban Kamu:
                        </p>
                        <RichContent
                          content={
                            reviewQuestion.selected_option
                              ? `${reviewQuestion.selected_option}. ${optionText(reviewQuestion, reviewQuestion.selected_option)}`
                              : "Tidak dijawab"
                          }
                          className={`mt-1 font-semibold ${
                            reviewQuestion.is_correct
                              ? "text-green-800 dark:text-green-200"
                              : "text-red-700 dark:text-red-200"
                          }`}
                        />
                      </div>
                      <div className="rounded-xl border border-green-300 bg-green-50 p-4 dark:border-green-800 dark:bg-green-950/30">
                        <p className="text-xs font-bold text-green-800 dark:text-green-200">
                          Jawaban Benar:
                        </p>
                        <RichContent
                          content={`${reviewQuestion.correct_option}. ${optionText(reviewQuestion, reviewQuestion.correct_option)}`}
                          className="mt-1 font-semibold text-green-800 dark:text-green-200"
                        />
                      </div>
                    </div>
                    <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/80">
                      <h3 className="text-sm font-bold text-royal dark:text-blue-300">
                        Pembahasan
                      </h3>
                      {reviewQuestion.explanation ? (
                        <RichContent
                          content={reviewQuestion.explanation}
                          className="mt-2 text-slate-600 dark:text-slate-300"
                        />
                      ) : (
                        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                          Belum ada pembahasan untuk soal ini.
                        </p>
                      )}
                    </div>
                    <div className="mt-6 flex justify-between gap-3 border-t border-blue-50 pt-5 dark:border-slate-800">
                      <button
                        type="button"
                        disabled={reviewIndex === 0}
                        onClick={() => setReviewIndex((index) => index - 1)}
                        className="inline-flex items-center gap-1 rounded-full border border-blue-200 px-4 py-2 text-sm font-semibold text-[#0A2472] transition hover:bg-sky-soft disabled:opacity-40 dark:border-slate-700 dark:text-blue-300 dark:hover:bg-slate-800"
                      >
                        <ChevronLeft size={17} /> Sebelumnya
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          reviewIndex < reviewQuestions.length - 1
                            ? setReviewIndex((index) => index + 1)
                            : setActive((current) => ({
                                ...current,
                                type: "result",
                              }))
                        }
                        className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#0A2472] to-[#1D4ED8] px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:brightness-110"
                      >
                        {reviewIndex < reviewQuestions.length - 1 ? (
                          <>
                            Selanjutnya <ChevronRight size={17} />
                          </>
                        ) : (
                          "Kembali ke Hasil"
                        )}
                      </button>
                    </div>
                  </article>
                  <QuestionNavigator
                    questions={reviewQuestions}
                    index={reviewIndex}
                    answers={{}}
                    details={reviewQuestions}
                    review
                    onSelect={setReviewIndex}
                  />
                </div>
              )}
            </div>
          ) : null}
        </section>
      </main>
      {resetDialogOpen && (
        <div
          role="presentation"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget
              && !resettingProgress
            ) {
              setResetDialogOpen(false);
            }
          }}
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4 backdrop-blur-sm"
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="reset-progress-title"
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
          >
            <h2
              id="reset-progress-title"
              className="text-lg font-bold text-slate-900 dark:text-slate-100"
            >
              Reset Progress Modul Ini?
            </h2>
            <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
              Semua tanda selesai (✓) pada Pengantar Bab, Sub-Bab, dan
              Ringkasan Bab di modul ini akan dihapus sehingga kamu dapat
              mengulang bacaan dari awal. Status Mini Quiz akan direset, tetapi
              riwayat percobaannya tetap tersimpan.
            </p>
            {resetError && (
              <p
                role="alert"
                className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
              >
                {resetError}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={resettingProgress}
                onClick={() => setResetDialogOpen(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={resettingProgress}
                onClick={resetModuleProgress}
                className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:cursor-wait disabled:opacity-60"
              >
                {resettingProgress ? "Mereset..." : "Ya, Reset Progress"}
              </button>
            </div>
          </section>
        </div>
      )}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800 shadow-lg dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
