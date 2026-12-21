const STATUS_TONES: Record<string, string> = {
  ACTIVE: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  VERIFIED: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  PUBLISHED: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  ELIGIBLE: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  PASSED: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  ACCEPTED: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  JOINED: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  PLACED: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  COMPLETED: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",

  APPLIED: "bg-blue-500/15 text-blue-400 border-blue-500/30",
  SHORTLISTED: "bg-indigo-500/15 text-indigo-400 border-indigo-500/30",
  INTERVIEWING: "bg-purple-500/15 text-purple-400 border-purple-500/30",
  SELECTED: "bg-cyan-500/15 text-cyan-400 border-cyan-500/30",
  OFFERED: "bg-purple-500/15 text-purple-400 border-purple-500/30",
  ISSUED: "bg-blue-500/15 text-blue-400 border-blue-500/30",
  SCHEDULED: "bg-blue-500/15 text-blue-400 border-blue-500/30",
  ONGOING: "bg-amber-500/15 text-amber-400 border-amber-500/30",

  PENDING: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  DRAFT: "bg-slate-500/15 text-slate-300 border-slate-500/30",
  NOT_PLACED: "bg-slate-500/15 text-slate-300 border-slate-500/30",
  CLOSED: "bg-slate-500/15 text-slate-400 border-slate-500/30",
  ARCHIVED: "bg-slate-500/15 text-slate-400 border-slate-500/30",

  INACTIVE: "bg-rose-500/15 text-rose-400 border-rose-500/30",
  REJECTED: "bg-rose-500/15 text-rose-400 border-rose-500/30",
  INELIGIBLE: "bg-rose-500/15 text-rose-400 border-rose-500/30",
  FAILED: "bg-rose-500/15 text-rose-400 border-rose-500/30",
  DECLINED: "bg-rose-500/15 text-rose-400 border-rose-500/30",
  REVOKED: "bg-rose-500/15 text-rose-400 border-rose-500/30",
  NO_SHOW: "bg-rose-500/15 text-rose-400 border-rose-500/30",
  CANCELLED: "bg-rose-500/15 text-rose-400 border-rose-500/30",
  WITHDRAWN: "bg-slate-500/15 text-slate-400 border-slate-500/30",
};

export function StatusBadge({ status }: { status: string }) {
  const tone =
    STATUS_TONES[status] ??
    "bg-slate-500/15 text-slate-300 border-slate-500/30";
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border ${tone}`}
    >
      {status.replaceAll("_", " ")}
    </span>
  );
}
