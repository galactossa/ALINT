import { useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, LockKeyhole, Mail, UserRound } from "lucide-react";
import { useNavigate } from "react-router-dom";
import TopNavbar from "../components/TopNavbar.jsx";
import { useAuth } from "../context/AuthContext.jsx";

export default function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "", confirmPassword: "" });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm({ name: user?.name || "", email: user?.email || "", password: "", confirmPassword: "" });
  }, [user]);

  const update = (event) =>
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));

  const cancel = () => {
    setForm({ name: user?.name || "", email: user?.email || "", password: "", confirmPassword: "" });
    setError("");
    setSuccess("");
  };

  const initial = (user?.name || "U").trim().charAt(0).toUpperCase();

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (form.confirmPassword && !form.password) {
      setError("Masukkan password baru untuk mengonfirmasi perubahan.");
      return;
    }
    if (form.password && form.password !== form.confirmPassword) {
      setError("Konfirmasi password tidak sama.");
      return;
    }

    const changes = { name: form.name, email: form.email };
    if (form.password) changes.password = form.password;
    setSaving(true);
    try {
      await updateProfile(changes);
      setForm((current) => ({ ...current, password: "", confirmPassword: "" }));
      setSuccess("Profil berhasil diperbarui.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950">
      <TopNavbar />
      <main className="mx-auto max-w-6xl px-4 py-5 sm:px-6">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="mb-4 inline-flex items-center gap-2 text-base font-bold text-royal hover:text-royal-dark dark:text-blue-400"
        >
          <ArrowLeft size={18} /> Kembali
        </button>
        <section className="rounded-2xl border border-blue-200 bg-white p-5 shadow-card dark:border-slate-700 dark:bg-slate-900">
          <h1 className="border-b border-blue-100 pb-4 text-lg font-bold text-royal dark:border-slate-700 dark:text-blue-400">
            Ubah Biodata Diri
          </h1>
          <div className="mt-5 flex items-center gap-4">
            <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#0A2472] to-[#1D4ED8] text-xl font-bold text-white">
              {initial}
            </div>
            <div className="min-w-0">
              <p className="truncate font-bold text-slate-800 dark:text-slate-100">{user?.name || "Nama User"}</p>
              <p className="truncate text-sm text-slate-500 dark:text-slate-400">{user?.email || ""}</p>
            </div>
          </div>
          <form onSubmit={submit} className="mt-5 space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Nama Lengkap
                <span className="relative mt-2 block">
                  <UserRound className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-500" />
                  <input
                    name="name"
                    required
                    value={form.name}
                    onChange={update}
                    autoComplete="name"
                    className="h-11 w-full rounded-xl border border-blue-200 bg-white pl-10 pr-3 text-sm font-normal text-slate-800 outline-none focus:border-royal focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </span>
              </label>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Email
                <span className="relative mt-2 block">
                  <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-500" />
                  <input
                    name="email"
                    type="email"
                    required
                    value={form.email}
                    onChange={update}
                    autoComplete="email"
                    className="h-11 w-full rounded-xl border border-blue-200 bg-white pl-10 pr-3 text-sm font-normal text-slate-800 outline-none focus:border-royal focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </span>
              </label>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Ubah Password
                <span className="relative mt-2 block">
                  <LockKeyhole className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-500" />
                  <input
                    name="password"
                    type="password"
                    minLength={6}
                    value={form.password}
                    onChange={update}
                    autoComplete="new-password"
                    placeholder="Masukkan Kata Sandi"
                    className="h-11 w-full rounded-xl border border-blue-200 bg-white pl-10 pr-3 text-sm font-normal text-slate-800 outline-none placeholder:text-slate-500 focus:border-royal focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </span>
              </label>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Konfirmasi Password Baru
                <span className="relative mt-2 block">
                  <LockKeyhole className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-500" />
                  <input
                    name="confirmPassword"
                    type="password"
                    minLength={6}
                    value={form.confirmPassword}
                    onChange={update}
                    autoComplete="new-password"
                    placeholder="Masukkan Kata Sandi"
                    className="h-11 w-full rounded-xl border border-blue-200 bg-white pl-10 pr-3 text-sm font-normal text-slate-800 outline-none placeholder:text-slate-500 focus:border-royal focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </span>
              </label>
            </div>
            {error && <p role="alert" className="text-sm font-medium text-red-600">{error}</p>}
            {success && (
              <p role="status" className="flex items-center gap-2 text-sm font-medium text-emerald-700">
                <CheckCircle2 size={17} /> {success}
              </p>
            )}
            <div className="grid grid-cols-2 gap-4 pt-2">
              <button
                type="button"
                onClick={cancel}
                className="rounded-full border border-blue-200 bg-white py-2.5 text-sm font-semibold text-royal transition hover:bg-sky-soft dark:border-slate-700 dark:bg-slate-900 dark:text-blue-300 dark:hover:bg-slate-800"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-full bg-gradient-to-r from-[#0A2472] to-[#1D4ED8] py-2.5 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-60"
              >
                {saving ? "Menyimpan..." : "Simpan"}
              </button>
            </div>
          </form>
        </section>
      </main>
    </div>
  );
}
