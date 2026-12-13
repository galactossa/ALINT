import { useState } from "react";
import {
  ArrowRight,
  BookOpen,
  BookOpenCheck,
  CheckCircle2,
  ClipboardCheck,
  FilePenLine,
  Lightbulb,
  MessageSquareText,
  MousePointerClick,
  PenLine,
  Star,
  Target,
  Trophy,
} from "lucide-react";
import TopNavbar from "../components/TopNavbar.jsx";
import MascotAvatar from "../components/MascotAvatar.jsx";
import PageBanner from "../components/PageBanner.jsx";
import GuidebookModal from "../components/GuidebookModal.jsx";

const objectives = [
  "Memahami konsep dasar Aljabar Linier.",
  "Menghubungkan teori dengan contoh penerapan.",
  "Melatih kemampuan pemecahan masalah secara bertahap.",
  "Mengevaluasi pemahaman melalui kuis dan ujian.",
];

const features = [
  { label: "Learning Materials", icon: BookOpen },
  { label: "Learn by Example", icon: Lightbulb },
  { label: "Mini Quiz", icon: ClipboardCheck },
  { label: "Final Exam", icon: Trophy },
  { label: "My Learning", icon: BookOpenCheck },
  { label: "Feedback", icon: MessageSquareText },
];

const learningSteps = [
  { label: "Pilih Modul", icon: MousePointerClick },
  { label: "Pelajari Materi", icon: PenLine },
  { label: "Kerjakan Quiz", icon: FilePenLine },
  { label: "Ikuti Final Exam", icon: Trophy },
];

const developers = [
  {
    shortName: "Meyrica",
    name: "MEYRICA DIANIKEN CINTAMI",
    nim: "1152700026",
    role: "Project Manager",
    initials: "MD",
    photo: "/team/niken.jpg",
  },
  {
    shortName: "Lintang",
    name: "LINTANG KUNCORORINI",
    nim: "1152700002",
    role: "Analis dan Desainer",
    initials: "LK",
    photo: "/team/lintang.jpg",
  },
  {
    shortName: "Azdriel",
    name: "MUHAMMAD AZDRIEL HUSAIN",
    nim: "1152700032",
    role: "Dokumenter",
    initials: "MA",
    photo: "/team/Azril.jpg",
  },
  {
    shortName: "Tora",
    name: "TORA ELDOARDO EKO PUTRA",
    nim: "1152700028",
    role: "Programmer",
    initials: "TE",
    photo: "/team/toraa.jpeg",
  },
];

export default function AboutPage() {
  const [isGuidebookOpen, setIsGuidebookOpen] = useState(false);
  const [photoErrors, setPhotoErrors] = useState(() => new Set());

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950">
      <TopNavbar />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-5 sm:px-6">
        <PageBanner
          eyebrow="Tentang ALINT"
          title={<>Kenali <span className="text-[#FACC15]">ALINT!</span></>}
          description="Belajar Aljabar Linier dengan cara yang lebih interaktif"
          artwork={
            <MascotAvatar
              src="/assets/hello.png"
              alt="Maskot ALINT menyambut pengguna"
              variant="banner-artwork"
            />
          }
        />

        <section className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <article className="rounded-2xl border border-blue-100 bg-[#EEF4FF] p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <Lightbulb className="h-7 w-7 text-[#FACC15]" fill="#FACC15" />
            <h2 className="mt-3 text-base font-bold text-[#0A2472] dark:text-blue-300">
              Apa itu ALINT?
            </h2>
            <p className="mt-2 text-sm leading-5 text-slate-600 dark:text-slate-300">
              ALINT (Aljabar Linear Test) adalah aplikasi pembelajaran yang
              membantu mahasiswa memahami konsep Aljabar Linier lewat materi
              terstruktur, contoh, dan latihan interaktif.
            </p>
          </article>

          <article className="rounded-2xl border border-blue-100 bg-[#EEF4FF] p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <Target className="h-7 w-7 text-royal dark:text-blue-400" />
            <h2 className="mt-3 text-base font-bold text-[#0A2472] dark:text-blue-300">
              Tujuan Kami
            </h2>
            <ul className="mt-3 space-y-2">
              {objectives.map((objective) => (
                <li
                  key={objective}
                  className="flex items-start gap-2 text-xs leading-5 text-slate-600 dark:text-slate-300"
                >
                  <CheckCircle2
                    size={15}
                    className="mt-0.5 shrink-0 text-[#F87171]"
                  />
                  {objective}
                </li>
              ))}
            </ul>
          </article>

          <article className="rounded-2xl border border-blue-100 bg-[#EEF4FF] p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <Star className="h-7 w-7 fill-[#FACC15] text-[#FACC15]" />
            <h2 className="mt-3 text-base font-bold text-[#0A2472] dark:text-blue-300">
              Fitur Utama
            </h2>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {features.map(({ label, icon: Icon }) => (
                <div
                  key={label}
                  className="flex min-h-12 items-center gap-2 rounded-xl bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Icon
                    size={15}
                    className="shrink-0 text-royal dark:text-blue-400"
                  />
                  {label}
                </div>
              ))}
            </div>
          </article>
        </section>

        <section id="alur-belajar" className="scroll-mt-24 py-1">
          <h2 className="text-center text-lg font-extrabold text-[#0A2472] dark:text-blue-300">
            Alur Belajar
          </h2>
          <div className="mt-4 flex flex-wrap items-start justify-center gap-y-4 sm:flex-nowrap sm:gap-2">
            {learningSteps.map(({ label, icon: Icon }, index) => (
              <div key={label} className="flex min-w-[42%] items-start sm:min-w-0 sm:flex-1">
                <div className="flex min-w-0 flex-1 flex-col items-center text-center">
                  <div className="grid h-12 w-12 place-items-center rounded-full bg-[#E8F0FE] text-[#F87171]">
                    <Icon size={23} strokeWidth={1.8} />
                  </div>
                  <span className="mt-1.5 text-xs font-semibold text-[#0A2472] dark:text-blue-300">
                    {label}
                  </span>
                </div>
                {index < learningSteps.length - 1 && (
                  <ArrowRight
                    aria-hidden="true"
                    className="mt-4 hidden h-5 w-7 shrink-0 text-blue-600 sm:block"
                  />
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="relative flex min-h-32 flex-row items-center justify-between gap-3 overflow-hidden rounded-2xl bg-gradient-to-r from-[#0A2472] via-[#355EB6] to-[#F29A79] p-5 text-white shadow-card sm:gap-6 sm:p-6 md:p-8">
          <div aria-hidden="true" className="absolute inset-0 overflow-hidden">
            <div className="absolute -left-8 -top-10 h-40 w-40 rounded-full border-[18px] border-white/10" />
            <div className="absolute bottom-[-4rem] left-1/3 h-40 w-40 rounded-full bg-white/10" />
          </div>
          <div className="relative z-10 min-w-0 max-w-[72%] flex-1 sm:max-w-[75%]">
            <h2 className="text-lg font-extrabold leading-snug sm:text-2xl md:text-3xl">
              Temukan Cara Menggunakannya di Sini!
            </h2>
            <button
              type="button"
              onClick={() => setIsGuidebookOpen(true)}
              className="relative z-10 mt-3 inline-flex h-9 items-center justify-center gap-1 whitespace-nowrap rounded-full bg-white px-2 text-[10px] font-bold text-[#0A2472] transition hover:bg-blue-50 sm:px-4 sm:text-xs"
            >
              Baca Buku Panduan <ArrowRight size={14} />
            </button>
          </div>
          <div className="relative z-10 flex aspect-square w-[25%] max-w-[76px] shrink-0 items-center justify-center sm:max-w-[96px] md:max-w-[112px]">
            <BookOpen className="h-full w-full rotate-12 text-white/25" />
          </div>
        </section>

        <section className="rounded-3xl bg-[#DCE8FC] p-6 dark:bg-slate-900 sm:p-8">
          <h2 className="text-left text-xl font-extrabold text-[#0A2472] dark:text-blue-300">
            Tim Pengembang
          </h2>
          <div className="mt-12 grid auto-rows-fr grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {developers.map((developer) => (
              <article
                key={developer.name}
                className="flex h-full min-h-64 flex-col items-center justify-between gap-5 rounded-xl bg-white p-6 text-center shadow-sm dark:bg-slate-950"
              >
                <div
                  className="grid aspect-square h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-full bg-blue-900 text-xl font-bold text-white shadow-md"
                >
                  {developer.photo && !photoErrors.has(developer.name) ? (
                    <img
                      src={developer.photo}
                      alt={developer.shortName}
                      loading="lazy"
                      onError={() => {
                        setPhotoErrors((current) => new Set(current).add(developer.name));
                      }}
                      className="h-full w-full object-cover object-top"
                    />
                  ) : (
                    <span aria-label={`Foto ${developer.shortName} tidak tersedia`}>
                      {developer.initials}
                    </span>
                  )}
                </div>
                <div className="flex flex-1 flex-col items-center justify-center">
                  <h3 className="text-center text-sm font-bold uppercase leading-5 text-[#1D4ED8] dark:text-blue-300">
                    {developer.name}
                  </h3>
                  <p className="mt-2 text-sm font-medium text-blue-700 dark:text-blue-400">
                    {developer.role}
                  </p>
                  <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                    NIM: {developer.nim}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>
      {isGuidebookOpen && (
        <GuidebookModal onClose={() => setIsGuidebookOpen(false)} />
      )}
    </div>
  );
}
