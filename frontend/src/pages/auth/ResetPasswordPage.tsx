import { motion } from "framer-motion";
import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useToast } from "../../components/ui/Toast";
import { apiRequest } from "../../services/api";

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const { pushToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState(params.get("email") ?? "");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiRequest("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ email, otp, newPassword }),
        skipAuthRefresh: true,
      });
      pushToast("success", "Password reset successful. Please sign in.");
      navigate("/login");
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "Reset failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="aurora-glass w-full max-w-md rounded-2xl p-8 shadow-2xl"
      >
        <h1 className="text-xl font-semibold mb-1">Reset Password</h1>
        <p className="text-xs text-[var(--text-secondary)] mb-5">
          Enter the 6-digit OTP and your new password.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="aurora-input w-full"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">6-Digit OTP</label>
            <input
              type="text"
              required
              pattern="\d{6}"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
              className="aurora-input w-full tracking-[0.4em] text-center font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">
              New Password (min 8 chars)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="aurora-input w-full"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="aurora-btn-primary w-full py-2.5"
          >
            {submitting ? "Resetting..." : "Reset Password"}
          </button>
        </form>

        <p className="text-xs text-[var(--text-secondary)] mt-4 text-center">
          <Link to="/login" className="text-blue-400 hover:underline">
            Back to login
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
