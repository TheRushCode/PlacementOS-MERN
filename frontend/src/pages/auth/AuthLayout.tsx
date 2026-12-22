import { CheckCircle2, Moon, ShieldCheck, Sun } from "lucide-react";
import type { ReactNode } from "react";
import { useAuth } from "../../store/auth";

export function AuthLayout({ children }: { children: ReactNode }) {
  const { dark, toggleTheme } = useAuth();

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-[var(--bg-canvas)] text-[var(--text-primary)] relative overflow-hidden">
      {/* Left Brand Panel (Desktop only) */}
      <div className="hidden lg:flex flex-col justify-between p-12 relative overflow-hidden bg-slate-100 dark:bg-[#09090b] text-slate-900 dark:text-zinc-100 border-r border-slate-200 dark:border-white/10">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-40 dark:opacity-20"
          style={{
            backgroundImage:
              "radial-gradient(currentColor 1px, transparent 1px)",
            backgroundSize: "24px 24px",
          }}
        />

        <div className="relative z-10 flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-sm">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight leading-tight">
              PlacementOS
            </h1>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Multi-Tenant Campus Placement Suite
            </p>
          </div>
        </div>

        <div className="relative z-10 space-y-6 max-w-md">
          <h2 className="text-3xl font-semibold tracking-tight leading-snug text-slate-900 dark:text-white">
            Manage campus drives, shortlists, and offers in one workspace.
          </h2>
          <ul className="space-y-3.5 text-sm text-slate-600 dark:text-zinc-300">
            <li className="flex items-center gap-3">
              <CheckCircle2 className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
              Isolated multi-tenant workspace per college
            </li>
            <li className="flex items-center gap-3">
              <CheckCircle2 className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
              Role-based access for Students, TPOs &amp; Admins
            </li>
            <li className="flex items-center gap-3">
              <CheckCircle2 className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
              Real-time drive tracking &amp; placement analytics
            </li>
          </ul>
        </div>

        <p className="relative z-10 text-xs text-slate-500 dark:text-zinc-500">
          © {new Date().getFullYear()} PlacementOS
        </p>
      </div>

      {/* Right Panel */}
      <div className="flex items-center justify-center p-6 sm:p-10 relative">
        <button
          type="button"
          onClick={toggleTheme}
          className="absolute top-6 right-6 p-2 rounded-lg border border-slate-200 dark:border-white/10 hover:bg-[var(--bg-hover)] transition cursor-pointer"
          aria-label="Toggle theme"
        >
          {dark ? (
            <Sun className="h-4 w-4 text-amber-400" />
          ) : (
            <Moon className="h-4 w-4 text-slate-700" />
          )}
        </button>

        <div className="relative z-10 w-full max-w-[380px]">
          {/* Mobile Brand Header */}
          <div className="flex lg:hidden items-center gap-2.5 mb-8">
            <div className="h-9 w-9 rounded-xl bg-blue-600 flex items-center justify-center text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-semibold leading-tight">PlacementOS</h1>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Multi-Tenant Campus Placement Suite
              </p>
            </div>
          </div>

          {children}
        </div>
      </div>
    </div>
  );
}
