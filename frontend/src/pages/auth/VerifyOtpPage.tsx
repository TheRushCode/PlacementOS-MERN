import { motion } from "framer-motion";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useToast } from "../../components/ui/Toast";
import { apiRequest } from "../../services/api";

export function VerifyOtpPage() {
  const [params] = useSearchParams();
  const { pushToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState(params.get("email") ?? "");
  const [otp, setOtp] = useState("");
  const [cooldown, setCooldown] = useState(30);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  async function handleVerify(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiRequest("/auth/verify-otp", {
        method: "POST",
        body: JSON.stringify({ email, otp, purpose: "EMAIL_VERIFICATION" }),
        skipAuthRefresh: true,
      });
      pushToast("success", "Email verified! You can now sign in.");
      navigate("/login");
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "Invalid OTP.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResend() {
    try {
      await apiRequest("/auth/resend-otp", {
        method: "POST",
        body: JSON.stringify({ email, purpose: "EMAIL_VERIFICATION" }),
        skipAuthRefresh: true,
      });
      setCooldown(30);
      pushToast("info", "A new 6-digit OTP has been sent.");
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "Resend failed.");
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="aurora-glass w-full max-w-md rounded-2xl p-8 shadow-2xl"
      >
        <h1 className="text-xl font-semibold mb-1">Verify Email OTP</h1>
        <p className="text-xs text-[var(--text-secondary)] mb-5">
          Enter the 6-digit verification code sent to your email.
        </p>

        <form onSubmit={handleVerify} className="space-y-4">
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
              placeholder="123456"
              className="aurora-input w-full tracking-[0.4em] text-center font-mono text-lg"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="aurora-btn-primary w-full py-2.5"
          >
            {submitting ? "Verifying..." : "Verify OTP"}
          </button>
        </form>

        <div className="flex items-center justify-between text-xs mt-4">
          <button
            type="button"
            disabled={cooldown > 0 || !email}
            onClick={() => void handleResend()}
            className="text-blue-400 hover:underline disabled:opacity-50 cursor-pointer"
          >
            {cooldown > 0 ? `Resend OTP in ${cooldown}s` : "Resend OTP"}
          </button>
          <Link to="/login" className="text-[var(--text-secondary)] hover:underline">
            Back to login
          </Link>
        </div>
      </motion.div>
    </div>
  );
}
