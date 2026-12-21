import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  Award,
  Briefcase,
  Building2,
  CheckCircle2,
  TrendingUp,
  Users,
} from "lucide-react";
import { Link } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { StatusBadge } from "../components/ui/StatusBadge";
import { apiRequest } from "../services/api";
import { useAuth } from "../store/auth";
import type {
  ApplicationEntity,
  CollegeEntity,
  DashboardSummaryResponse,
  DriveEntity,
  EligibilityResult,
  InterviewEntity,
  JobEntity,
  OfferEntity,
  PaginatedResponse,
} from "../types/api";

function KpiCard({
  label,
  value,
  sub,
  icon,
}: {
  label: string;
  value: string | number;
  sub?: string;
  icon: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="aurora-glass rounded-xl p-4 flex items-start justify-between gap-3"
    >
      <div>
        <p className="text-xs text-[var(--text-secondary)] font-medium">{label}</p>
        <p className="text-2xl font-semibold mt-1 tracking-tight">{value}</p>
        {sub && <p className="text-[11px] text-[var(--text-muted)] mt-1">{sub}</p>}
      </div>
      <div className="h-9 w-9 rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/20 flex items-center justify-center shrink-0">
        {icon}
      </div>
    </motion.div>
  );
}

export function DashboardPage() {
  const { user } = useAuth();

  if (user?.role === "SUPER_ADMIN") {
    return <SuperAdminDashboard />;
  }
  if (user?.role === "STUDENT") {
    return <StudentDashboard />;
  }
  return <StaffDashboard />;
}

function SuperAdminDashboard() {
  const { data, isLoading } = useQuery({
    queryKey: ["colleges"],
    queryFn: () =>
      apiRequest<{ items: CollegeEntity[]; total: number }>("/colleges"),
  });

  const colleges = data?.items ?? [];
  const activeCount = colleges.filter((c) => c.status === "ACTIVE").length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">Platform Tenant Overview</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Multi-college SaaS directory and tenant health.
          </p>
        </div>
        <Link to="/colleges" className="aurora-btn-primary">
          Manage Colleges
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiCard
          label="Total Colleges"
          value={colleges.length}
          icon={<Building2 className="h-4 w-4" />}
        />
        <KpiCard
          label="Active Tenants"
          value={activeCount}
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
        <KpiCard
          label="Inactive Tenants"
          value={colleges.length - activeCount}
          icon={<Users className="h-4 w-4" />}
        />
      </div>

      <div className="aurora-glass rounded-xl p-5">
        <h2 className="text-sm font-semibold mb-3">Registered Colleges</h2>
        {isLoading ? (
          <div className="h-24 bg-[var(--bg-elevated)] rounded-lg animate-pulse" />
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {colleges.map((c) => (
              <div
                key={c._id}
                className="py-3 flex items-center justify-between gap-4 text-sm"
              >
                <div>
                  <span className="font-medium">{c.name}</span>
                  <span className="ml-2 text-xs text-[var(--text-secondary)]">
                    ({c.code})
                  </span>
                </div>
                <StatusBadge status={c.status} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function StudentDashboard() {
  const { user } = useAuth();

  const eligibleJobsQuery = useQuery({
    queryKey: ["eligible-jobs-me"],
    queryFn: () =>
      apiRequest<{
        candidateId: string;
        items: Array<{ job: JobEntity; eligibility: EligibilityResult }>;
      }>("/jobs/eligible-for-me"),
  });

  const appsQuery = useQuery({
    queryKey: ["my-applications"],
    queryFn: () =>
      apiRequest<PaginatedResponse<ApplicationEntity>>("/applications?limit=10"),
  });

  const interviewsQuery = useQuery({
    queryKey: ["my-interviews"],
    queryFn: () =>
      apiRequest<PaginatedResponse<InterviewEntity>>("/interviews?limit=10"),
  });

  const offersQuery = useQuery({
    queryKey: ["my-offers"],
    queryFn: () => apiRequest<PaginatedResponse<OfferEntity>>("/offers?limit=10"),
  });

  const jobs = eligibleJobsQuery.data?.items ?? [];
  const eligibleCount = jobs.filter((j) => j.eligibility.eligible).length;
  const applications = appsQuery.data?.items ?? [];
  const pendingOffers = (offersQuery.data?.items ?? []).filter(
    (o) => o.status === "ISSUED"
  );
  const upcomingInterviews = (interviewsQuery.data?.items ?? []).filter(
    (i) => i.result === "PENDING"
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Welcome, {user?.name}</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Track your eligibility, applications, interviews, and offers.
          </p>
        </div>
        <Link to="/jobs" className="aurora-btn-primary">
          Browse Eligible Jobs
        </Link>
      </div>

      {eligibleJobsQuery.isError && (
        <div className="aurora-glass rounded-xl p-4 border-amber-500/30 bg-amber-500/10 text-xs text-amber-300">
          Your student candidate profile is not linked yet. Contact your placement office to link your profile email ({user?.email}).
        </div>
      )}

      {pendingOffers.length > 0 && (
        <div className="aurora-glass rounded-xl p-4 border-emerald-500/30 bg-emerald-500/10 flex items-center justify-between gap-4">
          <div className="text-xs">
            <span className="font-semibold text-emerald-400">
              You have {pendingOffers.length} pending offer(s) awaiting response!
            </span>
          </div>
          <Link to="/offers" className="aurora-btn-primary text-xs py-1.5 px-3">
            Respond Now
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Eligible Published Jobs"
          value={eligibleCount}
          sub={`of ${jobs.length} open jobs`}
          icon={<Briefcase className="h-4 w-4" />}
        />
        <KpiCard
          label="Active Applications"
          value={applications.length}
          icon={<Users className="h-4 w-4" />}
        />
        <KpiCard
          label="Pending Interviews"
          value={upcomingInterviews.length}
          icon={<TrendingUp className="h-4 w-4" />}
        />
        <KpiCard
          label="Offers Received"
          value={offersQuery.data?.total ?? 0}
          icon={<Award className="h-4 w-4" />}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="aurora-glass rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold">Recent Applications</h2>
            <Link to="/applications" className="text-xs text-blue-400 hover:underline">
              View all
            </Link>
          </div>
          {applications.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">
              No applications submitted yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {applications.slice(0, 5).map((app) => {
                const job = typeof app.jobId === "object" ? app.jobId : null;
                const comp = typeof app.companyId === "object" ? app.companyId : null;
                return (
                  <div
                    key={app._id}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-[var(--bg-elevated)] text-xs"
                  >
                    <div>
                      <div className="font-medium">{job?.title ?? "Job"}</div>
                      <div className="text-[var(--text-secondary)]">
                        {comp?.name ?? ""} • {app.applicationCode}
                      </div>
                    </div>
                    <StatusBadge status={app.status} />
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="aurora-glass rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold">Upcoming Interviews</h2>
            <Link to="/interviews" className="text-xs text-blue-400 hover:underline">
              View all
            </Link>
          </div>
          {upcomingInterviews.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">
              No pending interviews scheduled.
            </p>
          ) : (
            <div className="space-y-2.5">
              {upcomingInterviews.slice(0, 5).map((iv) => {
                const job = typeof iv.jobId === "object" ? iv.jobId : null;
                return (
                  <div
                    key={iv._id}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-[var(--bg-elevated)] text-xs"
                  >
                    <div>
                      <div className="font-medium">
                        Round {iv.roundNumber}: {iv.roundType} ({job?.title ?? ""})
                      </div>
                      <div className="text-[var(--text-secondary)]">
                        {new Date(iv.scheduledAt).toLocaleString()} • {iv.mode}
                      </div>
                    </div>
                    <StatusBadge status={iv.result} />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StaffDashboard() {
  const { user } = useAuth();

  const dashQuery = useQuery({
    queryKey: ["dashboard-summary"],
    queryFn: () => apiRequest<DashboardSummaryResponse>("/reports/dashboard"),
  });

  const drivesQuery = useQuery({
    queryKey: ["recent-drives"],
    queryFn: () =>
      apiRequest<PaginatedResponse<DriveEntity>>("/drives?limit=5"),
  });

  const summary = dashQuery.data?.summary;
  const branchBreakdown = dashQuery.data?.branchBreakdown ?? [];
  const stageFunnel = dashQuery.data?.stageFunnel ?? [];
  const companyBreakdown = dashQuery.data?.companyBreakdown ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">
            {user?.role === "RECRUITER"
              ? "Recruiter Workspace"
              : "Placement Analytics Dashboard"}
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Live multi-tenant placement metrics, funnel health, and CTC insights.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/jobs" className="aurora-btn-secondary">
            Manage Jobs
          </Link>
          <Link to="/reports" className="aurora-btn-primary">
            Reports & CSV
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Candidates (Verified)"
          value={summary ? `${summary.totalCandidates} (${summary.verifiedCandidates})` : "—"}
          sub={summary ? `${summary.placedCandidates} placed` : undefined}
          icon={<Users className="h-4 w-4" />}
        />
        <KpiCard
          label="Active Companies & Jobs"
          value={summary ? `${summary.activeCompanies} / ${summary.openJobs}` : "—"}
          sub="Companies / Published Jobs"
          icon={<Building2 className="h-4 w-4" />}
        />
        <KpiCard
          label="Placement Rate"
          value={summary ? `${summary.placementRate}%` : "—"}
          sub={summary ? `${summary.acceptedOffers} accepted offers` : undefined}
          icon={<TrendingUp className="h-4 w-4" />}
        />
        <KpiCard
          label="Highest / Avg CTC"
          value={summary ? `${summary.highestCtc} / ${summary.averageCtc} LPA` : "—"}
          sub={summary ? `Median: ${summary.medianCtc} LPA` : undefined}
          icon={<Award className="h-4 w-4" />}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="aurora-glass rounded-xl p-5">
          <h2 className="text-sm font-semibold mb-4">Branch-wise Placements</h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={branchBreakdown}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                <XAxis dataKey="branch" tick={{ fontSize: 11, fill: "#94a3b8" }} />
                <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0f172a",
                    border: "1px solid rgba(148,163,184,0.2)",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="total" name="Total" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="placed" name="Placed" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="aurora-glass rounded-xl p-5">
          <h2 className="text-sm font-semibold mb-4">Application Stage Funnel</h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={stageFunnel}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                <XAxis dataKey="stage" tick={{ fontSize: 10, fill: "#94a3b8" }} />
                <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0f172a",
                    border: "1px solid rgba(148,163,184,0.2)",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="count" name="Applications" fill="#6366f1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="aurora-glass rounded-xl p-5">
          <h2 className="text-sm font-semibold mb-3">Top Hiring Companies</h2>
          {companyBreakdown.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">
              No accepted offers recorded yet.
            </p>
          ) : (
            <div className="space-y-2">
              {companyBreakdown.map((item) => (
                <div
                  key={item.companyName}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-[var(--bg-elevated)] text-xs"
                >
                  <span className="font-medium">{item.companyName}</span>
                  <span className="text-[var(--text-secondary)]">
                    {item.offers} offer(s) • Avg {item.avgCtc} LPA
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="aurora-glass rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold">Recent Placement Drives</h2>
            <Link to="/drives" className="text-xs text-blue-400 hover:underline">
              View all
            </Link>
          </div>
          {(drivesQuery.data?.items ?? []).length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">
              No placement drives scheduled yet.
            </p>
          ) : (
            <div className="space-y-2">
              {(drivesQuery.data?.items ?? []).map((d) => (
                <div
                  key={d._id}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-[var(--bg-elevated)] text-xs"
                >
                  <div>
                    <div className="font-medium">{d.title}</div>
                    <div className="text-[var(--text-secondary)]">
                      {d.driveType.replaceAll("_", " ")} •{" "}
                      {new Date(d.startDate).toLocaleDateString()}
                    </div>
                  </div>
                  <StatusBadge status={d.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
