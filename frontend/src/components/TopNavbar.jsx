import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpenCheck,
  Boxes,
  ChevronDown,
  ChevronRight,
  LogOut,
  MessageSquareText,
  Moon,
  Search,
  Sun,
  UserRound,
  X,
} from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { api } from "../lib/api.js";
import { AlintLogoPlaceholder } from "./Placeholders.jsx";

export default function TopNavbar({ focus = false, title = "" }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [menuOpen, setMenuOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(
    () => localStorage.getItem("alint.dark") === "true",
  );
  const [search, setSearch] = useState(() => searchParams.get("q") || "");
  const [searchOpen, setSearchOpen] = useState(
    () => (searchParams.get("q") || "").trim().length >= 2,
  );
  const [searchModules, setSearchModules] = useState([]);
  const [searchIndexLoaded, setSearchIndexLoaded] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState("");
  const searchContainerRef = useRef(null);
  const normalizedSearch = search.trim().toLocaleLowerCase();
  const searchDropdownOpen = !focus && searchOpen && normalizedSearch.length >= 2;

  const { matchingModules, matchingContent } = useMemo(() => {
    if (!searchDropdownOpen) {
      return { matchingModules: [], matchingContent: [] };
    }

    const matchingModules = searchModules.filter((module) =>
      String(module.title || "").toLocaleLowerCase().includes(normalizedSearch),
    );
    const matchingContent = [];

    searchModules.forEach((module) => {
      const chapters = [...(module.chapters || [])].sort(
        (left, right) =>
          Number(left.order_index || 0) - Number(right.order_index || 0),
      );
      chapters.forEach((chapter, chapterIndex) => {
        const moduleLabel = `Modul ${module.module_number} - Bab ${chapterIndex + 1}`;
        if (
          String(chapter.title || "")
            .toLocaleLowerCase()
            .includes(normalizedSearch)
        ) {
          matchingContent.push({
            type: "chapter",
            moduleId: module.id,
            chapterId: chapter.id,
            title: chapter.title,
            moduleLabel,
          });
        }

        [...(chapter.materials || [])]
          .sort(
            (left, right) =>
              Number(left.order_index || 0) - Number(right.order_index || 0),
          )
          .forEach((material) => {
            if (
              String(material.title || "")
                .toLocaleLowerCase()
                .includes(normalizedSearch)
            ) {
              matchingContent.push({
                type: "subchapter",
                moduleId: module.id,
                chapterId: chapter.id,
                subchapterId: material.id,
                title: material.title,
                moduleLabel,
              });
            }
          });
      });
    });

    return { matchingModules, matchingContent: matchingContent.slice(0, 8) };
  }, [normalizedSearch, searchDropdownOpen, searchModules]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
  }, [darkMode]);

  useEffect(() => {
    const nextSearch = searchParams.get("q") || "";
    setSearch(nextSearch);
    setSearchOpen(nextSearch.trim().length >= 2);
  }, [searchParams]);

  useEffect(() => {
    if (!searchDropdownOpen || searchIndexLoaded) return undefined;

    let active = true;
    setSearchLoading(true);
    setSearchError("");

    api("/modules")
      .then((data) => {
        if (!Array.isArray(data)) {
          throw new Error("Format indeks pencarian tidak valid.");
        }
        if (active) {
          setSearchModules(data);
          setSearchIndexLoaded(true);
        }
      })
      .catch((error) => {
        if (active) setSearchError(error.message);
      })
      .finally(() => {
        if (active) setSearchLoading(false);
      });

    return () => {
      active = false;
    };
  }, [searchDropdownOpen, searchIndexLoaded]);

  useEffect(() => {
    if (!searchDropdownOpen) return undefined;

    const handlePointerDown = (event) => {
      if (!searchContainerRef.current?.contains(event.target)) {
        setSearchOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setSearchOpen(false);
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [searchDropdownOpen]);

  const toggleDarkMode = () => {
    const next = !darkMode;
    setDarkMode(next);
    localStorage.setItem("alint.dark", String(next));
    document.documentElement.classList.toggle("dark", next);
  };

  const handleSearchChange = (event) => {
    const value = event.target.value;
    setSearch(value);
    setSearchOpen(value.trim().length >= 2);
    const targetUrl = value.trim()
      ? `/?q=${encodeURIComponent(value.trim())}`
      : "/";
    navigate(targetUrl, { replace: true });
  };

  const submitSearch = (event) => {
    event.preventDefault();
    setSearchOpen(search.trim().length >= 2);
    const targetUrl = search.trim()
      ? `/?q=${encodeURIComponent(search.trim())}`
      : "/";
    navigate(targetUrl, { replace: true });
  };

  const openModule = (moduleId) => {
    setSearchOpen(false);
    navigate(`/modul/${moduleId}`);
  };

  const openChapter = (result) => {
    const target = new URLSearchParams({ bab_id: String(result.chapterId) });
    if (result.subchapterId !== undefined) {
      target.set("sub_bab_id", String(result.subchapterId));
    }
    setSearchOpen(false);
    navigate(`/modul/${result.moduleId}?${target.toString()}`);
  };

  const initials = (user?.name || "User")
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  const signOut = async () => {
    setMenuOpen(false);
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

  if (focus) {
    return (
      <header className="sticky top-0 z-30 border-b border-blue-200 bg-white/95 backdrop-blur dark:border-slate-700 dark:bg-slate-950/95">
        <div className="mx-auto flex max-w-[1500px] items-center gap-4 px-4 py-3 sm:px-6">
          <Link to="/" aria-label="Kembali ke ALINT" className="shrink-0">
            <AlintLogoPlaceholder compact />
          </Link>
          <span className="h-8 border-l border-blue-200 dark:border-slate-700" />
          <h1 className="min-w-0 flex-1 truncate text-lg font-bold text-royal dark:text-blue-400 sm:text-xl">
            {title}
          </h1>
          <button
            type="button"
            aria-label={darkMode ? "Matikan dark mode" : "Aktifkan dark mode"}
            onClick={toggleDarkMode}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-blue-200 text-royal transition hover:bg-sky-soft dark:border-slate-700 dark:text-amber-300 dark:hover:bg-slate-800 sm:h-10 sm:w-10"
          >
            {darkMode ? <Sun size={17} /> : <Moon size={17} />}
          </button>
          <button
            type="button"
            onClick={() => navigate("/")}
            aria-label="Tutup"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-blue-200 text-royal transition hover:bg-sky-soft dark:border-slate-700 dark:text-blue-300 dark:hover:bg-slate-800 sm:h-10 sm:w-10"
          >
            <X size={19} />
          </button>
        </div>
      </header>
    );
  }

  return (
    <header className="sticky top-0 z-30 border-b border-blue-200 bg-white/95 backdrop-blur dark:border-slate-700 dark:bg-slate-950/95">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3 sm:px-6 lg:flex-nowrap lg:px-8">
        <Link to="/" aria-label="ALINT beranda" className="shrink-0">
          <AlintLogoPlaceholder compact />
        </Link>

        <div
          ref={searchContainerRef}
          className="order-3 relative w-full flex-1 lg:order-2 lg:mx-8 lg:max-w-3xl"
        >
          <form onSubmit={submitSearch} className="flex items-center gap-2">
            <label className="relative min-w-0 flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-500" />
              <input
                value={search}
                onChange={handleSearchChange}
                onFocus={() => {
                  if (normalizedSearch.length >= 2) setSearchOpen(true);
                }}
                aria-controls="navbar-search-results"
                aria-expanded={searchDropdownOpen}
                placeholder="Cari materi..."
                className="h-11 w-full rounded-xl border border-blue-200 bg-white pl-9 pr-3 text-sm text-slate-700 outline-none transition focus:border-royal focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder-slate-500 dark:focus:ring-blue-900"
              />
            </label>
            <button
              type="submit"
              className="h-11 shrink-0 rounded-xl bg-gradient-to-r from-[#0A2472] to-[#1D4ED8] px-4 text-sm font-semibold text-white shadow-sm transition hover:brightness-110 sm:px-5"
            >
              Cari
            </button>
          </form>
          {searchDropdownOpen && (
            <div
              id="navbar-search-results"
              role="region"
              aria-label="Saran pencarian"
              className="absolute left-0 right-0 top-full z-50 mt-2 max-h-80 overflow-y-auto rounded-xl border border-blue-100 bg-white p-2 shadow-lg dark:border-slate-700 dark:bg-slate-900"
            >
              {searchLoading && (
                <p className="px-3 py-2 text-sm text-slate-500 dark:text-slate-400">
                  Memuat hasil pencarian...
                </p>
              )}
              {searchError && (
                <p role="alert" className="px-3 py-2 text-sm text-red-600 dark:text-red-400">
                  Gagal memuat saran pencarian: {searchError}
                </p>
              )}
              {!searchLoading && !searchError && (
                <>
                  {matchingModules.length > 0 && (
                    <section>
                      <h2 className="px-3 py-2 text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-500">
                        Modul
                      </h2>
                      {matchingModules.map((module) => (
                        <button
                          key={module.id}
                          type="button"
                          onClick={() => openModule(module.id)}
                          className="block w-full rounded-lg px-3 py-2 text-left transition hover:bg-sky-soft dark:hover:bg-slate-800"
                        >
                          <span className="block break-words text-sm font-semibold text-slate-800 dark:text-slate-100">
                            {module.title}
                          </span>
                          <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                            Modul {module.module_number}
                          </span>
                        </button>
                      ))}
                    </section>
                  )}
                  {matchingContent.length > 0 && (
                    <section className={matchingModules.length ? "mt-2 border-t border-blue-100 pt-2 dark:border-slate-700" : ""}>
                      <h2 className="px-3 py-2 text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-500">
                        Bab dan Sub-Bab
                      </h2>
                      {matchingContent.map((result) => (
                        <button
                          key={`${result.type}-${result.moduleId}-${result.chapterId}-${result.subchapterId || ""}`}
                          type="button"
                          onClick={() => openChapter(result)}
                          className="block w-full rounded-lg px-3 py-2 text-left transition hover:bg-sky-soft dark:hover:bg-slate-800"
                        >
                          <span className="block break-words text-sm font-semibold text-slate-800 dark:text-slate-100">
                            {result.title}
                          </span>
                          <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                            {result.moduleLabel}
                          </span>
                        </button>
                      ))}
                    </section>
                  )}
                  {searchIndexLoaded && !matchingModules.length && !matchingContent.length && (
                    <p className="px-3 py-2 text-sm text-slate-500 dark:text-slate-400">
                      Tidak ada judul modul, bab, atau sub-bab yang cocok.
                    </p>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        <div className="relative ml-auto flex items-center gap-1.5 sm:gap-3 lg:order-3">
          <button
            type="button"
            aria-label={darkMode ? "Matikan dark mode" : "Aktifkan dark mode"}
            onClick={toggleDarkMode}
            className="grid h-11 w-11 place-items-center rounded-xl text-royal transition hover:bg-sky-soft dark:text-amber-300 dark:hover:bg-slate-800"
          >
            {darkMode ? <Sun size={19} /> : <Moon size={19} />}
          </button>
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            className="flex min-h-11 items-center gap-1.5 rounded-full border border-blue-100 bg-white py-1.5 pl-2 pr-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-blue-200 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-slate-600 sm:gap-2 sm:pr-3"
          >
            <span className="grid h-7 w-7 place-items-center rounded-full bg-gradient-to-br from-[#0A2472] to-[#1D4ED8] text-xs font-bold text-white">
              {initials}
            </span>
            <span className="hidden max-w-28 truncate sm:inline">{user?.name || "Nama User"}</span>
            <ChevronDown size={15} className={`shrink-0 transition ${menuOpen ? "rotate-180" : ""}`} />
          </button>
          {menuOpen && (
            <>
              <button
                type="button"
                aria-label="Tutup menu profil"
                className="fixed inset-0 z-30 cursor-default"
                onClick={() => setMenuOpen(false)}
              />
              <div className="absolute right-0 top-12 z-40 w-[min(16rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-blue-200 bg-white p-2 shadow-card dark:border-slate-700 dark:bg-slate-900">
                {user?.role === "admin" && (
                  <Link
                    to="/admin"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center justify-between rounded-lg px-3 py-2.5 text-sm text-slate-700 transition hover:bg-sky-soft hover:text-royal dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-blue-300"
                  >
                    <span className="flex items-center gap-2"><Boxes size={16} /> Admin Dashboard</span>
                    <ChevronRight size={16} className="text-blue-600 dark:text-blue-400" />
                  </Link>
                )}
                <Link
                  to="/profile"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center justify-between rounded-lg px-3 py-2.5 text-sm text-slate-700 transition hover:bg-sky-soft hover:text-royal dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-blue-300"
                >
                  <span className="flex items-center gap-2"><UserRound size={16} /> Profile</span>
                  <ChevronRight size={16} className="text-blue-600 dark:text-blue-400" />
                </Link>
                <Link
                  to="/my-learning"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center justify-between rounded-lg px-3 py-2.5 text-sm text-slate-700 transition hover:bg-sky-soft hover:text-royal dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-blue-300"
                >
                  <span className="flex items-center gap-2"><BookOpenCheck size={16} /> Dashboard My Learning</span>
                  <ChevronRight size={16} className="shrink-0 text-blue-600 dark:text-blue-400" />
                </Link>
                <Link
                  to="/feedback"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center justify-between rounded-lg px-3 py-2.5 text-sm text-slate-700 transition hover:bg-sky-soft hover:text-royal dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-blue-300"
                >
                  <span className="flex items-center gap-2"><MessageSquareText size={16} /> Feedback</span>
                  <ChevronRight size={16} className="text-blue-600 dark:text-blue-400" />
                </Link>
                <Link
                  to="/about"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center justify-between rounded-lg px-3 py-2.5 text-sm text-slate-700 transition hover:bg-sky-soft hover:text-royal dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-blue-300"
                >
                  <span>About</span>
                  <ChevronRight size={16} className="text-blue-600 dark:text-blue-400" />
                </Link>
                <div className="my-1 border-t border-blue-100 dark:border-slate-700" />
                <button
                  type="button"
                  onClick={signOut}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
                >
                  <LogOut size={16} /> Logout
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
