export default function LoadingScreen({ label = "Memuat..." }) {
  return (
    <div className="grid min-h-screen place-items-center bg-white dark:bg-slate-950">
      <div className="flex items-center gap-3 text-sm font-medium text-royal dark:text-blue-300">
        <span className="h-5 w-5 animate-spin rounded-full border-2 border-blue-200 border-t-royal" />
        {label}
      </div>
    </div>
  );
}
