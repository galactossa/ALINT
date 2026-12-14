import { useState } from "react";
import { Eye, EyeOff, LockKeyhole, Mail, UserRound, X } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { GoogleLogin } from "@react-oauth/google";
import { useAuth } from "../context/AuthContext.jsx";
import { AlintAuthBrand } from "../components/Placeholders.jsx";

export default function RegisterPage() {
  const { register, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);

  const update = (event) =>
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await register(form);
      navigate("/", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSuccess = async (credentialResponse) => {
    setError("");
    if (!credentialResponse.credential) {
      setError("Google tidak mengirim kredensial. Silakan coba lagi.");
      return;
    }

    setGoogleSubmitting(true);
    try {
      await loginWithGoogle(credentialResponse.credential);
      navigate("/", { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message
          || err.message
          || "Login Google gagal diverifikasi. Silakan coba lagi.",
      );
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const handleGoogleError = () => {
    setError("Login Google dibatalkan atau gagal. Silakan coba lagi.");
  };

  return (
    <main className="grid min-h-screen place-items-center bg-white px-4 py-6 dark:bg-slate-950">
      <div className="grid w-full max-w-5xl items-center gap-6 sm:px-8 lg:grid-cols-2 lg:gap-10">
        <section className="flex justify-center rounded-3xl bg-white py-4 dark:bg-slate-950">
          <AlintAuthBrand />
        </section>
        <section className="relative rounded-3xl border border-blue-200 bg-[#E8F0FE] p-5 shadow-card sm:p-6 dark:border-slate-700 dark:bg-slate-900">
          <Link
            to="/login"
            aria-label="Tutup pendaftaran"
            className="absolute right-5 top-5 grid h-8 w-8 place-items-center rounded-full text-royal transition hover:bg-blue-100 dark:text-blue-300 dark:hover:bg-slate-800"
          >
            <X size={20} />
          </Link>
          <h1 className="pr-8 text-xl font-extrabold leading-snug text-royal dark:text-blue-400 sm:text-2xl">
            Welcome To ALINT!
            <span className="block">Register to learning</span>
          </h1>
          <form onSubmit={submit} className="mt-5 space-y-4">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Nama Lengkap
              <span className="relative mt-2 block">
                <UserRound className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-500" />
                <input
                  name="name"
                  required
                  value={form.name}
                  onChange={update}
                  autoComplete="name"
                  placeholder="Contoh: Isack Hadjar"
                  className="h-11 w-full rounded-xl border border-blue-200 bg-white pl-10 pr-3 text-sm font-normal outline-none transition focus:border-royal focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder-slate-500"
                />
              </span>
            </label>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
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
                  placeholder="Enter Email"
                  className="h-11 w-full rounded-xl border border-blue-200 bg-white pl-10 pr-3 text-sm font-normal outline-none transition focus:border-royal focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder-slate-500"
                />
              </span>
            </label>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Password
              <span className="relative mt-2 block">
                <LockKeyhole className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-500" />
                <input
                  name="password"
                  type={showPassword ? "text" : "password"}
                  minLength={6}
                  required
                  value={form.password}
                  onChange={update}
                  autoComplete="new-password"
                  placeholder="Enter Password"
                  className="h-11 w-full rounded-xl border border-blue-200 bg-white pl-10 pr-11 text-sm font-normal outline-none transition focus:border-royal focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder-slate-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((show) => !show)}
                  aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-royal dark:text-slate-500 dark:hover:text-blue-300"
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </span>
            </label>
            {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
            <button
              type="submit"
              disabled={submitting}
              className="h-11 w-full rounded-xl bg-gradient-to-r from-[#0A2472] to-[#1D4ED8] text-sm font-semibold text-white shadow-sm transition hover:brightness-110 disabled:opacity-60"
            >
              {submitting ? "Membuat akun..." : "Register To ALINT"}
            </button>
          </form>
          <div className="my-4 flex items-center gap-3 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span className="h-px flex-1 bg-blue-200 dark:bg-slate-700" />
            atau
            <span className="h-px flex-1 bg-blue-200 dark:bg-slate-700" />
          </div>
          <div className="flex min-h-10 justify-center">
            <GoogleLogin
              onSuccess={handleGoogleSuccess}
              onError={handleGoogleError}
              onNonOAuthError={handleGoogleError}
              text="continue_with"
              shape="pill"
              theme="outline"
              width="240"
            />
          </div>
          {googleSubmitting && (
            <p role="status" className="mt-2 text-center text-sm text-slate-600 dark:text-slate-400">
              Menghubungkan akun Google...
            </p>
          )}
          <p className="mt-4 text-center text-sm text-slate-600 dark:text-slate-400">
            Sudah punya akun? <Link to="/login" className="font-semibold text-royal hover:underline dark:text-blue-400">Masuk di sini</Link>
          </p>
        </section>
      </div>
    </main>
  );
}
