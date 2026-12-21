import { motion } from "framer-motion";
import { Moon, ShieldCheck, Sun } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useToast } from "../../components/ui/Toast";
import { ApiClientError } from "../../services/api";
import { useAuth } from "../../store/auth";

export function LoginPage() {
  const { login, dark, toggleTheme } = useAuth();
  const { pushToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await login(email, password);
      pushToast("success", "Signed in to PlacementOS.");
      navigate("/dashboard");
    } catch (err) {
      if (err instanceof ApiClientError && err.code === "EMAIL_NOT_VERIFIED") {
        pushToast("info", "Please verify your email OTP first.");
        navigate(`/verify-otp?email=${encodeURIComponent(email)}`);
        return;
      }
      setErrorMsg(err instanceof Error ? err.message : "Login failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6 relative overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 opacity-35"
        style={{
          background:
            "radial-gradient(circle at 20% 20%, rgba(37,99,235,0.3), transparent 42%), radial-gradient(circle at 80% 15%, rgba(124,58,237,0.28), transparent 42%)",
        }}
      />

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="aurora-glass relative z-10 w-full max-w-md rounded-2xl p-8 shadow-2xl"
      >
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-blue-600 to-purple-600 flex items-center justify-center text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold leading-tight">PlacementOS</h1>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Multi-Tenant Campus Placement Suite
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            className="p-2 rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer"
            aria-label="Toggle theme"
          >
            {dark ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-blue-500" />
            )}
          </button>
        </div>

        <h2 className="text-xl font-semibold mb-1">Sign in</h2>
        <p className="text-xs text-[var(--text-secondary)] mb-5">
          Access your college placement workspace.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Email</label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@college.edu"
              className="aurora-input w-full"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-medium">Password</label>
              <Link
                to="/forgot-password"
                className="text-xs text-blue-400 hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="aurora-input w-full"
            />
          </div>

          {errorMsg && (
            <p role="alert" className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/25 rounded-lg px-3 py-2">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="aurora-btn-primary w-full py-2.5"
          >
            {submitting ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <p className="text-xs text-[var(--text-secondary)] mt-5 text-center">
          New to PlacementOS?{" "}
          <Link to="/register" className="text-blue-400 hover:underline font-medium">
            Create an account
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
