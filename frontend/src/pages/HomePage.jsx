import { useEffect, useMemo, useState } from "react";
import { BookOpen, ChevronRight, CircleHelp, Search } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import TopNavbar from "../components/TopNavbar.jsx";
import MascotAvatar from "../components/MascotAvatar.jsx";
import { ModuleIllustrationPlaceholder } from "../components/Placeholders.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { API_BASE_URL, api } from "../lib/api.js";

const filters = [
  { id: "all", label: "Semua Modul" },
  { id: "in_progress", label: "Sedang Berjalan" },
  { id: "completed", label: "Selesai" },
];

function getProgress(module) {
  return Math.max(0, Math.min(100, Number(module.progress) || 0));
}

function getResumePath(module) {
  const target = module.resume_target;
  const params = new URLSearchParams();
  if (target?.go_to_exam) {
    params.set("go_to_exam", "true");
  } else if (target) {
    if (target.chapter_id != null) {
      params.set("bab_id", String(target.chapter_id));
    }
    if (target.subchapter_id != null) {
      params.set("sub_bab_id", String(target.subchapter_id));
    }
  }
  const query = params.toString();
  return `/modul/${module.id}${query ? `?${query}` : ""}`;
}

function getModuleImageUrl(imageUrl) {
  if (!imageUrl) return "";
  if (imageUrl.startsWith("/uploads/")) return `${API_BASE_URL}${imageUrl}`;
  return imageUrl;
}

function ModuleCard({ module }) {
  const navigate = useNavigate();
  const imageUrl = getModuleImageUrl(module.image_url);
  const [failedImageUrl, setFailedImageUrl] = useState("");
  const progress = getProgress(module);
  const completed = progress >= 100;
  const started = progress > 0;
  const badgeLabel = completed
    ? "Selesai"
    : started
      ? "Sedang Dipelajari"
      : "Belum Dimulai";
  const resumePath = getResumePath(module);

  const openModule = () => navigate(resumePath);

  const handleCardKeyDown = (event) => {
    if (
      event.target !== event.currentTarget
      || (event.key !== "Enter" && event.key !== " ")
    ) {
      return;
    }
    event.preventDefault();
    openModule();
  };

  return (
    <article
      role="button"
      tabIndex={0}
      aria-label={`Buka modul ${module.title}`}
      onClick={openModule}
      onKeyDown={handleCardKeyDown}
      className="cursor-pointer overflow-hidden rounded-2xl border border-blue-200 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2 dark:border-slate-700 dark:bg-slate-900"
    >
      <div className="relative aspect-[16/9] overflow-hidden rounded-xl">
        {imageUrl && failedImageUrl !== imageUrl ? (
          <img
            src={imageUrl}
            alt={`Sampul ${module.title}`}
            className="absolute inset-0 h-full w-full object-cover"
            onError={() => setFailedImageUrl(imageUrl)}
          />
        ) : (
          <ModuleIllustrationPlaceholder title={module.title} />
        )}
        <span
          className={`absolute right-3 top-3 z-10 rounded-full px-3 py-1 text-[11px] font-bold shadow-sm ${
            completed
              ? "bg-[#0A2472] text-white"
              : started
                ? "bg-[#FACC15] text-[#0A2472]"
                : "bg-white text-slate-600 dark:bg-slate-800 dark:text-slate-200"
          }`}
        >
          {badgeLabel}
        </span>
      </div>
      <div className="p-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-500">
          Modul {module.module_number}
        </p>
        <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">
          {module.title}
        </h2>
        <p className="mt-2 min-h-12 text-sm leading-6 text-slate-500 line-clamp-2 dark:text-slate-400">
          {module.description || "Mulai pelajari konsep dan latihan aljabar linear di modul ini."}
        </p>
        <div className="mt-5 flex items-center gap-3">
          <div
            className="h-2 flex-1 overflow-hidden rounded-full bg-blue-100 dark:bg-slate-700"
            role="progressbar"
            aria-label={`Progres ${module.title}`}
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#0A2472] to-[#1D4ED8] transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
          <span className="w-10 text-right text-xs font-semibold text-slate-500 dark:text-slate-400">
            {progress}%
          </span>
        </div>
        <Link
          to={resumePath}
          onClick={(event) => event.stopPropagation()}
          onKeyDown={(event) => event.stopPropagation()}
          className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#0A2472] to-[#1D4ED8] px-4 text-sm font-semibold text-white transition hover:brightness-110"
        >
          Lanjutkan Belajar <ChevronRight size={17} />
        </Link>
      </div>
    </article>
  );
}

export default function HomePage() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const query = params.get("q")?.trim().toLowerCase() || "";
  const [modules, setModules] = useState([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");

    api("/modules")
      .then((data) => {
        if (active) setModules(data);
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

  const filteredModules = useMemo(
    () =>
      modules.filter((module) => {
        const matchesQuery = !query || [
          module.title,
          module.module_number,
          module.description,
        ].some((value) =>
          String(value ?? "").toLowerCase().includes(query),
        );
        if (!matchesQuery) return false;

        const progress = getProgress(module);
        if (filter === "completed") return progress >= 100;
        if (filter === "in_progress") return progress > 0 && progress < 100;
        return true;
      }),
    [filter, modules, query],
  );

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950">
      <TopNavbar />
      <main className="mx-auto max-w-6xl px-4 py-5 sm:px-6">
        <section className="mb-5 flex items-center justify-between gap-4 overflow-hidden rounded-2xl bg-gradient-to-r from-[#0A2472] to-[#1D4ED8] px-6 py-4 text-white shadow-card sm:px-8 sm:py-5">
          <div className="relative z-10 max-w-2xl">
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
              Selamat Datang, {user?.name || "Mahasiswa"}!
            </h1>
            <p className="mt-2 text-sm leading-5 text-blue-100">
              Ayo lanjutkan progres belajarmu hari ini. Kamu sudah hebat!
            </p>
          </div>
          <MascotAvatar
            src="/assets/hello.png"
            alt="Maskot ALINT menyambutmu"
            variant="banner-hero"
          />
        </section>

        <div
          role="tablist"
          aria-label="Filter modul"
          className="mb-5 flex flex-wrap gap-3"
        >
          {filters.map((item) => {
            const selected = filter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setFilter(item.id)}
                className={`min-h-11 rounded-full border px-5 py-2.5 text-sm font-semibold transition ${
                  selected
                    ? "border-[#FACC15] bg-[#0A2472] text-white shadow-sm"
                    : "border-blue-200 bg-white text-slate-600 hover:border-blue-400 hover:text-royal dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-blue-600"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
          >
            Gagal memuat modul: {error}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-80 animate-pulse rounded-2xl bg-sky-soft dark:bg-slate-900"
              />
            ))}
          </div>
        ) : filteredModules.length > 0 ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredModules.map((module) => (
              <ModuleCard key={module.id} module={module} />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-blue-200 bg-[#EEF4FF] px-5 py-14 text-center dark:border-slate-700 dark:bg-slate-900">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-white text-royal shadow-sm dark:bg-slate-800 dark:text-blue-300">
              {query ? <Search size={25} /> : <BookOpen size={25} />}
            </div>
            <h2 className="mt-5 text-lg font-bold text-slate-800 dark:text-slate-100">
              {query
                ? "Modul tidak ditemukan"
                : filter === "completed"
                  ? "Belum ada modul yang selesai"
                  : filter === "in_progress"
                    ? "Belum ada modul yang sedang berjalan"
                    : "Belum ada modul belajar"}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500 dark:text-slate-400">
              {query
                ? `Tidak ada modul yang cocok dengan kata kunci “${params.get("q")}”. Coba kata kunci lain.`
                : "Modul, bab, materi, dan kuis akan tampil di sini setelah ditambahkan melalui halaman Admin."}
            </p>
            {!query && filter === "all" && (
              <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-white px-4 py-2 text-xs font-medium text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                <CircleHelp size={15} /> Progress belajarmu dimulai setelah modul tersedia
              </div>
            )}
            {query && (
              <Link
                to="/"
                className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-royal transition hover:underline dark:text-blue-400"
              >
                Lihat semua modul <ChevronRight size={16} />
              </Link>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
