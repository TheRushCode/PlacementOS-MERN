import { motion } from "framer-motion";
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useToast } from "../../components/ui/Toast";
import { apiRequest } from "../../services/api";

export function ForgotPasswordPage() {
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiRequest("/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email }),
        skipAuthRefresh: true,
      });
      pushToast("info", "If an account exists, a reset OTP has been sent.");
      navigate(`/reset-password?email=${encodeURIComponent(email)}`);
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "Request failed.");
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
        <h1 className="text-xl font-semibold mb-1">Forgot Password</h1>
        <p className="text-xs text-[var(--text-secondary)] mb-5">
          We&apos;ll send a 6-digit reset OTP to your registered email.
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
          <button
            type="submit"
            disabled={submitting}
            className="aurora-btn-primary w-full py-2.5"
          >
            {submitting ? "Sending..." : "Send Reset Code"}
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
