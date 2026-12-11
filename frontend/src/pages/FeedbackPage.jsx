import { useState } from "react";
import { ArrowLeft, CheckCircle2, Star } from "lucide-react";
import { useNavigate } from "react-router-dom";
import TopNavbar from "../components/TopNavbar.jsx";
import MascotAvatar from "../components/MascotAvatar.jsx";
import { api } from "../lib/api.js";

export default function FeedbackPage() {
  const navigate = useNavigate();
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);

  const cancel = () => {
    setRating(0);
    setHoverRating(0);
    setComment("");
    setError("");
    setSuccess("");
  };

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (!rating) {
      setError("Pilih rating bintang terlebih dahulu.");
      return;
    }

    setSaving(true);
    try {
      await api("/feedback", { method: "POST", body: { rating, comment } });
      setSuccess("Terima kasih, feedback kamu berhasil disimpan.");
      setRating(0);
      setComment("");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950">
      <TopNavbar />
      <main className="mx-auto max-w-6xl space-y-4 px-4 py-5 sm:px-6">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-2 text-base font-bold text-royal hover:text-royal-dark dark:text-blue-400"
        >
          <ArrowLeft size={18} /> Kembali
        </button>
        <section className="flex items-center justify-between gap-4 overflow-hidden rounded-2xl bg-gradient-to-r from-[#0A2472] to-[#1D4ED8] px-6 py-4 text-white shadow-card sm:px-8 sm:py-5">
          <div className="max-w-3xl">
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
              Feedback &amp; Masukan Pembelajaran
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-5 text-blue-100">
              Bantu kami menjadikan dunia belajar Aljabar Linier semakin seru,
              jelas, dan nyaman digunakan mahasiswa
            </p>
          </div>
          <MascotAvatar
            src="/assets/wink.png"
            alt="Maskot ALINT untuk masukan pembelajaran"
            variant="banner-feedback"
          />
        </section>

        <section className="w-full rounded-2xl border border-blue-200 bg-white p-5 shadow-card dark:border-slate-700 dark:bg-slate-900">
          <h2 className="border-b border-blue-100 pb-3 text-base font-bold text-royal dark:border-slate-700 dark:text-blue-400">
            Beri Rating
          </h2>
          <form onSubmit={submit} className="mt-4 space-y-4">
            <fieldset>
              <legend className="sr-only">Pilih rating 1 sampai 5 bintang</legend>
              <div className="flex justify-center gap-3">
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setRating(value)}
                    onMouseEnter={() => setHoverRating(value)}
                    onMouseLeave={() => setHoverRating(0)}
                    aria-label={`${value} bintang`}
                    aria-pressed={rating === value}
                    className="rounded-lg p-1 transition hover:scale-110 focus:outline-none focus:ring-2 focus:ring-amber-300"
                  >
                    <Star
                      size={32}
                      strokeWidth={1.8}
                      className={(hoverRating || rating) >= value
                        ? "fill-[#FACC15] text-[#FACC15]"
                        : "text-[#FACC15]"}
                    />
                  </button>
                ))}
              </div>
              <p className="mt-1 text-center text-xs text-slate-500 dark:text-slate-400">
                {rating ? `${rating} dari 5 bintang` : "Pilih bintang untuk memberikan rating"}
              </p>
            </fieldset>
            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Saran dan Masukan
                <textarea
                  value={comment}
                  onChange={(event) => setComment(event.target.value)}
                  rows={4}
                  maxLength={2000}
                  placeholder="Ketik saran di sini..."
                  className="mt-2 h-28 w-full resize-none rounded-xl border border-blue-200 bg-white p-3 text-sm font-normal text-slate-800 outline-none focus:border-royal focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </label>
              <p className="mt-1 text-right text-xs text-slate-500">{comment.length}/2000</p>
            </div>
            {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
            {success && (
              <p role="status" className="flex items-center gap-2 text-sm font-medium text-emerald-700">
                <CheckCircle2 size={17} /> {success}
              </p>
            )}
            <div className="grid grid-cols-2 gap-4">
              <button
                type="button"
                onClick={cancel}
                className="rounded-full border border-blue-200 bg-white py-2.5 text-sm font-semibold text-royal hover:bg-sky-soft dark:border-slate-700 dark:bg-slate-900 dark:text-blue-300 dark:hover:bg-slate-800"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-full bg-gradient-to-r from-[#0A2472] to-[#1D4ED8] py-2.5 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-60"
              >
                {saving ? "Mengirim..." : "Kirim"}
              </button>
            </div>
          </form>
        </section>
      </main>
    </div>
  );
}
