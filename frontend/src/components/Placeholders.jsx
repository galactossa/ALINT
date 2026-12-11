import { BookOpenCheck } from "lucide-react";
import MascotAvatar from "./MascotAvatar.jsx";

export function getBrainVariant(score) {
  const numericScore = Number(score) || 0;
  if (numericScore >= 90) return "mahir_sekali";
  if (numericScore >= 80) return "hebat";
  if (numericScore >= 60) return "bagus";
  return "belajar_lagi";
}

export const brainDetails = {
  mahir_sekali: {
    image: "/assets/mahir-sekali.png",
    animationType: "mahir",
    title: "Mahir Sekali!",
    subtext: "Luar biasa! Kamu menguasai materi modul ini dengan sangat baik.",
  },
  hebat: {
    image: "/assets/hebat.png",
    animationType: "hebat",
    title: "Hebat!",
    subtext: "Hasil yang sangat memuaskan! Pertahankan semangat belajarmu.",
  },
  bagus: {
    image: "/assets/bagus.png",
    animationType: "bagus",
    title: "Bagus!",
    subtext:
      "Sudah cukup baik, yuk baca kembali bagian yang masih keliru agar makin paham.",
  },
  belajar_lagi: {
    image: "/assets/belajar-lagi.png",
    animationType: "belajar",
    title: "Belajar Lagi!",
    subtext:
      "Jangan menyerah! Pelajari ulang materinya perlahan lalu coba lagi.",
  },
};

const legacyVariants = {
  celebrate: "mahir_sekali",
  happy: "mahir_sekali",
  excited: "hebat",
  ready: "hebat",
  wink: "hebat",
  thinking: "bagus",
  studying: "belajar_lagi",
  reading: "belajar_lagi",
  confused: "belajar_lagi",
  surprised: "belajar_lagi",
};

export function AlintAuthBrand() {
  return (
    <div className="flex flex-col items-center text-center">
      <MascotAvatar
        src="/assets/hello.png"
        alt="Maskot ALINT menyambut pengguna"
        variant="auth"
      />
      <h1 className="mt-2 text-4xl font-extrabold tracking-tight text-[#1D4ED8] sm:text-5xl">
        ALINT
      </h1>
      <p className="mt-1 text-base font-bold text-[#1D4ED8] sm:text-lg">
        Aljabar Linear Test
      </p>
    </div>
  );
}

export function ModuleIllustrationPlaceholder({ title, image }) {
  if (image) {
    return (
      <img
        src={image}
        alt={`Ilustrasi ${title}`}
        className="h-full w-full object-cover"
      />
    );
  }

  return (
    <div className="relative grid h-full w-full place-items-center overflow-hidden bg-gradient-to-br from-blue-100 via-[#EEF4FF] to-indigo-100 dark:from-blue-950 dark:via-slate-900 dark:to-indigo-950">
      <span className="absolute -right-8 -top-10 h-40 w-40 rounded-full bg-blue-200/60 dark:bg-blue-800/30" />
      <span className="absolute -bottom-16 -left-8 h-40 w-40 rounded-full bg-indigo-200/60 dark:bg-indigo-800/30" />
      <div className="relative grid h-20 w-20 place-items-center rounded-3xl border border-white/80 bg-white/80 text-blue-700 shadow-lg dark:border-slate-700 dark:bg-slate-800 dark:text-blue-300">
        <BookOpenCheck size={36} strokeWidth={1.7} />
      </div>
      <span className="absolute bottom-4 left-5 right-5 truncate text-xs font-bold uppercase tracking-[0.18em] text-blue-800/70 dark:text-blue-200/70">
        {title}
      </span>
    </div>
  );
}

export function AlintLogoPlaceholder({ size = "default", compact = false }) {
  const large = size === "large";
  return (
    <div
      className={`flex items-center ${large ? "flex-col gap-0 text-center" : "gap-3"}`}
    >
      <img
        src="/assets/logo-alint.png"
        alt="Logo ALINT"
        className={`shrink-0 object-contain ${large ? "mb-4 h-44 w-44" : "h-8 w-auto sm:h-9"}`}
      />
      <div className={large ? "" : "leading-tight"}>
        <div
          className={`font-extrabold tracking-tight text-royal dark:text-blue-400 ${large ? "text-5xl sm:text-6xl" : "text-xl"}`}
        >
          ALINT
        </div>
        {!compact && (
          <div
            className={`font-medium text-slate-500 dark:text-slate-400 ${large ? "mt-1 text-base" : "text-[10px]"}`}
          >
            Aljabar Linear Test
          </div>
        )}
      </div>
    </div>
  );
}

export function BrainMascotPlaceholder({
  score,
  variant,
  showText = false,
  compact = false,
  className = "",
}) {
  const selectedVariant =
    score !== undefined && score !== null
      ? getBrainVariant(score)
      : variant || "studying";
  const resolvedVariant = legacyVariants[selectedVariant] || selectedVariant;
  const details = brainDetails[resolvedVariant] || brainDetails.belajar_lagi;

  return (
    <div className={`flex flex-col items-center text-center ${className}`}>
      <div className="inline-block bg-transparent border-0 shadow-none p-0">
        <MascotAvatar
          src={details.image}
          alt={`Maskot ALINT: ${details.title}`}
          variant={compact ? "banner-compact" : "result"}
          animationType={details.animationType}
        />
      </div>
      {showText && (
        <>
          <h2 className="mt-5 text-2xl font-extrabold text-royal dark:text-blue-400">
            {details.title}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500 dark:text-slate-400">
            {details.subtext}
          </p>
        </>
      )}
    </div>
  );
}
