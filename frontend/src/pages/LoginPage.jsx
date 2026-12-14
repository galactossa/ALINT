import { useState } from "react";
import { Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { GoogleLogin } from "@react-oauth/google";
import { useAuth } from "../context/AuthContext.jsx";
import { AlintAuthBrand } from "../components/Placeholders.jsx";

export default function LoginPage() {
  const { login, loginWithGoogle } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(location.state?.notice || "");
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const user = await login(identifier, password);
      navigate(user.role === "admin" ? "/admin" : "/", { replace: true });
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
      const user = await loginWithGoogle(credentialResponse.credential);
      navigate(user.role === "admin" ? "/admin" : "/", { replace: true });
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

        <section className="w-full rounded-3xl border border-blue-200 bg-[#E8F0FE] p-5 shadow-card sm:p-6 dark:border-slate-700 dark:bg-slate-900">
          <h1 className="text-xl font-extrabold leading-snug text-royal dark:text-blue-400 sm:text-2xl">
            Welcome To ALINT!
            <span className="block">Log in to learning</span>
          </h1>
          <form onSubmit={submit} className="mt-5 space-y-4">
            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-slate-700 dark:text-slate-300">Email</span>
              <span className="relative block">
                <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-500" />
                <input
                  required
                  type="text"
                  autoComplete="username"
                  value={identifier}
                  onChange={(event) => setIdentifier(event.target.value)}
                  placeholder="Enter Email"
                  className="h-11 w-full rounded-xl border border-blue-200 bg-white pl-10 pr-3 text-sm text-slate-800 outline-none transition focus:border-royal focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder-slate-500"
                />
              </span>
            </label>
            <label className="block">
              <span className="mb-2 flex items-center justify-between text-sm font-semibold text-slate-700 dark:text-slate-300">
                <span>Password</span>
                <button
                  type="button"
                  onClick={() => setNotice("Fitur pemulihan password belum tersedia.")}
                  className="text-xs font-semibold text-royal hover:underline dark:text-blue-400"
                >
                  Forget Password?
                </button>
              </span>
              <span className="relative block">
                <LockKeyhole className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-500" />
                <input
                  required
                  autoComplete="current-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter Password"
                  className="h-11 w-full rounded-xl border border-blue-200 bg-white pl-10 pr-11 text-sm text-slate-800 outline-none transition focus:border-royal focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder-slate-500"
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
            {notice && <p role="status" className="text-sm text-slate-600 dark:text-slate-400">{notice}</p>}
            {searchParams.get("session") === "expired" && (
              <p role="alert" className="text-sm font-medium text-amber-800 dark:text-amber-300">
                Sesi Anda berakhir atau token tidak valid. Silakan login kembali.
              </p>
            )}
            {error && <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-400">{error}</p>}
            <button
              type="submit"
              disabled={submitting}
              className="h-11 w-full rounded-xl bg-gradient-to-r from-[#0A2472] to-[#1D4ED8] text-sm font-semibold text-white shadow-sm transition hover:brightness-110 disabled:cursor-wait disabled:opacity-70"
            >
              {submitting ? "Memproses..." : "Log In To ALINT"}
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
            Don't have account?{" "}
            <Link to="/register" className="font-semibold text-royal hover:underline dark:text-blue-400">
              Register here
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}
