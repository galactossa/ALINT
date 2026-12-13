export default function PageBanner({
  eyebrow,
  title,
  description,
  children,
  artwork,
  className = "",
}) {
  return (
    <section
      className={`relative flex flex-row items-center justify-between gap-3 overflow-hidden rounded-2xl bg-gradient-to-r from-[#0A2472] to-[#1D4ED8] p-5 text-white shadow-card sm:gap-6 sm:p-6 md:p-8 ${className}`}
    >
      <div className="relative z-10 min-w-0 max-w-[72%] flex-1 space-y-2 sm:max-w-[75%]">
        {eyebrow && (
          <p className="text-xs uppercase tracking-wider text-blue-100">
            {eyebrow}
          </p>
        )}
        <h1 className="break-words text-lg font-bold leading-snug sm:text-2xl md:text-3xl">
          {title}
        </h1>
        {description && (
          <p className="text-xs leading-relaxed text-blue-100 sm:text-sm md:text-base">
            {description}
          </p>
        )}
        {children && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {children}
          </div>
        )}
      </div>
      {artwork && (
        <div className="relative z-10 flex aspect-square w-[25%] max-w-[76px] shrink-0 items-center justify-center sm:max-w-[96px] md:max-w-[112px]">
          {artwork}
        </div>
      )}
    </section>
  );
}
