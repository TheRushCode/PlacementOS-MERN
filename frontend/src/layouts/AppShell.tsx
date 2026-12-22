import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  Award,
  Briefcase,
  Building2,
  CalendarClock,
  CheckCircle2,
  TrendingUp,
  Users,
} from "lucide-react";
import type { ElementType, ReactNode } from "react";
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
  icon: ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5"
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <p className="text-xs font-medium text-[var(--text-secondary)]">
          {label}
        </p>
        <span className="text-[var(--text-muted)] shrink-0">{icon}</span>
      </div>
      <p className="text-3xl font-semibold tracking-tight tabular-nums text-[var(--text-primary)]">
        {value}
      </p>
      {sub && (
        <p className="text-xs text-[var(--text-muted)] mt-1">{sub}</p>
      )}
    </motion.div>
  );
}

function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  actionTo,
}: {
  icon: ElementType;
  title: string;
  description: string;
  actionLabel?: string;
  actionTo?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-8 px-4">
      <div className="h-10 w-10 rounded-full border border-dashed border-[var(--border-strong)] flex items-center justify-center text-[var(--text-muted)] mb-3">
        <Icon className="h-4 w-4" />
      </div>
      <p className="text-sm font-medium text-[var(--text-primary)]">{title}</p>
      <p className="text-xs text-[var(--text-secondary)] mt-1 max-w-[260px]">
        {description}
      </p>
      {actionLabel && actionTo && (
        <Link to={actionTo} className="mt-4 aurora-btn-secondary text-xs py-1.5 px-3">
          {actionLabel}
        </Link>
      )}
    </div>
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
          <h1 className="text-xl font-semibold tracking-tight">
            Platform Tenant Overview
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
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

      <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5">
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
          <h1 className="text-xl font-semibold tracking-tight">
            Welcome, {user?.name}
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Track your eligibility, applications, interviews, and offers.
          </p>
        </div>
        <Link to="/jobs" className="aurora-btn-primary">
          Browse Eligible Jobs
        </Link>
      </div>

      {eligibleJobsQuery.isError && (
        <div className="rounded-xl p-4 border border-amber-500/30 bg-amber-500/10 text-xs text-amber-700 dark:text-amber-300">
          Your student candidate profile is not linked yet. Contact your placement office to link your profile email ({user?.email}).
        </div>
      )}

      {pendingOffers.length > 0 && (
        <div className="rounded-xl p-4 border border-emerald-500/30 bg-emerald-500/10 flex items-center justify-between gap-4">
          <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
            You have {pendingOffers.length} pending offer(s) awaiting response.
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
        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold">Recent Applications</h2>
            <Link
              to="/applications"
              className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline"
            >
              View all
            </Link>
          </div>
          {applications.length === 0 ? (
            <EmptyState
              icon={Briefcase}
              title="No applications yet"
              description="Apply to an eligible drive to track your status here."
              actionLabel="Browse Jobs"
              actionTo="/jobs"
            />
          ) : (
            <div className="space-y-2">
              {applications.slice(0, 5).map((app) => {
                const job = typeof app.jobId === "object" ? app.jobId : null;
                const comp = typeof app.companyId === "object" ? app.companyId : null;
                return (
                  <div
                    key={app._id}
                    className="flex items-center justify-between p-3 rounded-lg bg-[var(--bg-elevated)] text-xs"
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

        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold">Upcoming Interviews</h2>
            <Link
              to="/interviews"
              className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline"
            >
              View all
            </Link>
          </div>
          {upcomingInterviews.length === 0 ? (
            <EmptyState
              icon={CalendarClock}
              title="No pending interviews"
              description="Scheduled interview rounds will appear here automatically."
            />
          ) : (
            <div className="space-y-2">
              {upcomingInterviews.slice(0, 5).map((iv) => {
                const job = typeof iv.jobId === "object" ? iv.jobId : null;
                return (
                  <div
                    key={iv._id}
                    className="flex items-center justify-between p-3 rounded-lg bg-[var(--bg-elevated)] text-xs"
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
          <h1 className="text-xl font-semibold tracking-tight">
            {user?.role === "RECRUITER"
              ? "Recruiter Workspace"
              : "Placement Analytics Dashboard"}
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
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
        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5">
          <h2 className="text-sm font-semibold mb-4">Branch-wise Placements</h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={branchBreakdown}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                <XAxis dataKey="branch" tick={{ fontSize: 11, fill: "#71717A" }} />
                <YAxis tick={{ fontSize: 11, fill: "#71717A" }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#1A1A1A",
                    border: "1px solid rgba(255,255,255,0.12)",
                    borderRadius: "8px",
                    fontSize: "12px",
                    color: "#F3F4F6",
                  }}
                />
                <Bar dataKey="total" name="Total" fill="#3F3F46" radius={[4, 4, 0, 0]} />
                <Bar dataKey="placed" name="Placed" fill="#3B82F6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5">
          <h2 className="text-sm font-semibold mb-4">Application Stage Funnel</h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={stageFunnel}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                <XAxis dataKey="stage" tick={{ fontSize: 10, fill: "#71717A" }} />
                <YAxis tick={{ fontSize: 11, fill: "#71717A" }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#1A1A1A",
                    border: "1px solid rgba(255,255,255,0.12)",
                    borderRadius: "8px",
                    fontSize: "12px",
                    color: "#F3F4F6",
                  }}
                />
                <Bar dataKey="count" name="Applications" fill="#3B82F6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5">
          <h2 className="text-sm font-semibold mb-3">Top Hiring Companies</h2>
          {companyBreakdown.length === 0 ? (
            <EmptyState
              icon={Building2}
              title="No offers recorded"
              description="Accepted student offers grouped by company will appear here."
            />
          ) : (
            <div className="space-y-2">
              {companyBreakdown.map((item) => (
                <div
                  key={item.companyName}
                  className="flex items-center justify-between p-3 rounded-lg bg-[var(--bg-elevated)] text-xs"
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

        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold">Recent Placement Drives</h2>
            <Link
              to="/drives"
              className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline"
            >
              View all
            </Link>
          </div>
          {(drivesQuery.data?.items ?? []).length === 0 ? (
            <EmptyState
              icon={CalendarClock}
              title="No placement drives yet"
              description="Schedule your first campus drive to start tracking rounds."
              actionLabel="View Drives"
              actionTo="/drives"
            />
          ) : (
            <div className="space-y-2">
              {(drivesQuery.data?.items ?? []).map((d) => (
                <div
                  key={d._id}
                  className="flex items-center justify-between p-3 rounded-lg bg-[var(--bg-elevated)] text-xs"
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