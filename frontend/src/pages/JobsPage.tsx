import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { EligibilityResult } from "@placementos/shared";
import { CheckCircle2, Plus, XCircle } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { DataTable, type ColumnDef } from "../components/ui/DataTable";
import { Modal } from "../components/ui/Modal";
import { StatusBadge } from "../components/ui/StatusBadge";
import { useToast } from "../components/ui/Toast";
import { apiRequest } from "../services/api";
import { useAuth } from "../store/auth";
import type {
  ApplicationEntity,
  CompanyEntity,
  JobEntity,
  PaginatedResponse,
} from "../types/api";

export function JobsPage() {
  const { user } = useAuth();
  if (user?.role === "STUDENT") {
    return <StudentJobsView />;
  }
  return <StaffJobsView />;
}

function StudentJobsView() {
  const [params] = useSearchParams();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState(params.get("search") ?? "");
  const [breakdown, setBreakdown] = useState<{
    title: string;
    result: EligibilityResult;
  } | null>(null);

  const jobsQuery = useQuery({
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
      apiRequest<PaginatedResponse<ApplicationEntity>>("/applications?limit=100"),
  });

  const applyMutation = useMutation({
    mutationFn: (jobId: string) =>
      apiRequest("/applications", {
        method: "POST",
        body: JSON.stringify({ jobId }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["my-applications"] });
      pushToast("success", "Application submitted!");
    },
    onError: (err: Error) => pushToast("error", err.message),
  });

  const withdrawMutation = useMutation({
    mutationFn: (applicationId: string) =>
      apiRequest(`/applications/${applicationId}/withdraw`, {
        method: "POST",
        body: JSON.stringify({}),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["my-applications"] });
      pushToast("info", "Application withdrawn.");
    },
    onError: (err: Error) => pushToast("error", err.message),
  });

  const appByJobId = new Map<string, ApplicationEntity>();
  for (const app of appsQuery.data?.items ?? []) {
    const jId = typeof app.jobId === "object" ? app.jobId._id : app.jobId;
    appByJobId.set(jId, app);
  }

  const filtered = (jobsQuery.data?.items ?? []).filter(({ job }) =>
    search.trim()
      ? job.title.toLowerCase().includes(search.trim().toLowerCase())
      : true
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Published Jobs & Eligibility</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Live 12-point eligibility evaluation for your verified profile.
          </p>
        </div>
        <input
          type="search"
          placeholder="Filter jobs..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="aurora-input w-64 text-xs"
        />
      </div>

      {jobsQuery.isLoading ? (
        <div className="aurora-glass rounded-xl p-8 animate-pulse h-40" />
      ) : filtered.length === 0 ? (
        <div className="aurora-glass rounded-xl p-8 text-center text-xs text-[var(--text-secondary)]">
          No published jobs match your search.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map(({ job, eligibility }) => {
            const comp = typeof job.companyId === "object" ? job.companyId : null;
            const existingApp = appByJobId.get(job._id);
            return (
              <div
                key={job._id}
                className="aurora-glass rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="font-semibold text-base">{job.title}</h2>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {comp?.name ?? "Company"} • {job.location} •{" "}
                        {job.workMode.replaceAll("_", " ")}
                      </p>
                    </div>
                    <StatusBadge
                      status={eligibility.eligible ? "ELIGIBLE" : "INELIGIBLE"}
                    />
                  </div>
                  <div className="text-xs text-[var(--text-secondary)] flex flex-wrap gap-3">
                    <span>
                      CTC:{" "}
                      {job.ctcMax ? `${job.ctcMin ?? job.ctcMax}–${job.ctcMax} LPA` : "N/A"}
                    </span>
                    <span>
                      Deadline:{" "}
                      {new Date(job.applicationDeadline).toLocaleDateString()}
                    </span>
                    <span>Skill Match: {eligibility.score}%</span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-[var(--border-subtle)]">
                  <button
                    type="button"
                    onClick={() =>
                      setBreakdown({ title: job.title, result: eligibility })
                    }
                    className="aurora-btn-secondary text-xs py-1.5 px-3"
                  >
                    12-Point Breakdown
                  </button>

                  {existingApp ? (
                    <div className="flex items-center gap-2">
                      <StatusBadge status={existingApp.status} />
                      {["APPLIED", "SHORTLISTED"].includes(existingApp.status) && (
                        <button
                          type="button"
                          onClick={() => withdrawMutation.mutate(existingApp._id)}
                          className="aurora-btn-secondary text-xs py-1.5 px-3 text-rose-400"
                        >
                          Withdraw
                        </button>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={!eligibility.eligible || applyMutation.isPending}
                      onClick={() => applyMutation.mutate(job._id)}
                      className="aurora-btn-primary text-xs py-1.5 px-4"
                    >
                      Apply Now
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(breakdown)}
        onClose={() => setBreakdown(null)}
        title={`Eligibility Breakdown • ${breakdown?.title ?? ""}`}
      >
        {breakdown && (
          <div className="space-y-3 text-xs">
            {breakdown.result.reasons.length > 0 && (
              <div className="space-y-1.5">
                <div className="font-semibold text-rose-400">Failed Rules</div>
                {breakdown.result.reasons.map((r) => (
                  <div
                    key={r.code}
                    className="flex items-start gap-2 p-2 rounded-lg bg-rose-500/10 border border-rose-500/20"
                  >
                    <XCircle className="h-4 w-4 text-rose-400 shrink-0" />
                    <span>{r.message}</span>
                  </div>
                ))}
              </div>
            )}
            <div className="space-y-1.5">
              <div className="font-semibold text-emerald-400">Passed Checks</div>
              {breakdown.result.passed.map((msg, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2 p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20"
                >
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>{msg}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function StaffJobsView() {
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);

  const [form, setForm] = useState({
    title: "",
    companyId: "",
    location: "Bengaluru",
    ctcMin: "8",
    ctcMax: "12",
    openings: 3,
    applicationDeadline: new Date(Date.now() + 14 * 86400_000)
      .toISOString()
      .slice(0, 10),
    minCgpa: "7.0",
    minTenthPercentage: "",
    minTwelfthPercentage: "",
    maxActiveBacklogs: 0,
    allowedBranches: "CSE, IT",
    allowedGraduationYears: "2026",
    requireVerifiedProfile: true,
    allowAlreadyPlaced: false,
  });

  const jobsQuery = useQuery({
    queryKey: ["jobs", statusFilter, page],
    queryFn: () =>
      apiRequest<PaginatedResponse<JobEntity>>(
        `/jobs?page=${page}&limit=15${statusFilter ? `&status=${statusFilter}` : ""}`
      ),
  });

  const companiesQuery = useQuery({
    queryKey: ["active-companies"],
    queryFn: () =>
      apiRequest<PaginatedResponse<CompanyEntity>>("/companies?isActive=true&limit=100"),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiRequest("/jobs", {
        method: "POST",
        body: JSON.stringify({
          title: form.title,
          companyId: form.companyId,
          location: form.location,
          ctcMin: form.ctcMin ? Number(form.ctcMin) : null,
          ctcMax: form.ctcMax ? Number(form.ctcMax) : null,
          openings: form.openings,
          applicationDeadline: new Date(form.applicationDeadline).toISOString(),
          eligibilityCriteria: {
            minCgpa: form.minCgpa ? Number(form.minCgpa) : null,
            minTenthPercentage: form.minTenthPercentage
              ? Number(form.minTenthPercentage)
              : null,
            minTwelfthPercentage: form.minTwelfthPercentage
              ? Number(form.minTwelfthPercentage)
              : null,
            maxActiveBacklogs: form.maxActiveBacklogs,
            allowedBranches: form.allowedBranches
              .split(",")
              .map((b) => b.trim())
              .filter(Boolean),
            allowedGraduationYears: form.allowedGraduationYears
              .split(",")
              .map((y) => Number(y.trim()))
              .filter((y) => Number.isFinite(y) && y > 1980),
            requireVerifiedProfile: form.requireVerifiedProfile,
            allowAlreadyPlaced: form.allowAlreadyPlaced,
          },
        }),
      }),
    onSuccess: () => {
      setCreateOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["jobs"] });
      pushToast("success", "Job created in DRAFT status.");
    },
    onError: (err: Error) => pushToast("error", err.message),
  });

  const transitionMutation = useMutation({
    mutationFn: ({ id, action }: { id: string; action: "publish" | "close" | "archive" }) =>
      apiRequest(`/jobs/${id}/${action}`, { method: "POST" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["jobs"] });
      pushToast("success", "Job status updated.");
    },
    onError: (err: Error) => pushToast("error", err.message),
  });

  const columns: ColumnDef<JobEntity>[] = [
    {
      key: "code",
      header: "Code",
      render: (j) => (
        <Link to={`/jobs/${j._id}`} className="font-mono text-xs text-blue-400 hover:underline">
          {j.jobCode}
        </Link>
      ),
    },
    {
      key: "title",
      header: "Job Title",
      render: (j) => {
        const comp = typeof j.companyId === "object" ? j.companyId : null;
        return (
          <div>
            <Link to={`/jobs/${j._id}`} className="font-medium hover:underline">
              {j.title}
            </Link>
            <div className="text-xs text-[var(--text-secondary)]">
              {comp?.name ?? ""} • {j.location}
            </div>
          </div>
        );
      },
    },
    {
      key: "ctc",
      header: "CTC / Openings",
      render: (j) => (
        <span className="text-xs">
          {j.ctcMax ? `${j.ctcMin ?? j.ctcMax}–${j.ctcMax} LPA` : "N/A"} •{" "}
          {j.openings} pos
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (j) => <StatusBadge status={j.status} />,
    },
    {
      key: "actions",
      header: "Lifecycle",
      render: (j) => (
        <div className="flex items-center gap-1.5">
          {j.status === "DRAFT" && (
            <button
              type="button"
              onClick={() =>
                transitionMutation.mutate({ id: j._id, action: "publish" })
              }
              className="aurora-btn-primary py-1 px-2.5 text-xs"
            >
              Publish
            </button>
          )}
          {j.status === "PUBLISHED" && (
            <button
              type="button"
              onClick={() =>
                transitionMutation.mutate({ id: j._id, action: "close" })
              }
              className="aurora-btn-secondary py-1 px-2.5 text-xs"
            >
              Close
            </button>
          )}
          {j.status !== "ARCHIVED" && (
            <button
              type="button"
              onClick={() =>
                transitionMutation.mutate({ id: j._id, action: "archive" })
              }
              className="aurora-btn-secondary py-1 px-2.5 text-xs"
            >
              Archive
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Jobs & Eligibility Criteria</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Draft, publish, and evaluate candidate eligibility across 12 criteria.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="aurora-input text-xs"
          >
            <option value="">All Statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="PUBLISHED">Published</option>
            <option value="CLOSED">Closed</option>
            <option value="ARCHIVED">Archived</option>
          </select>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="aurora-btn-primary inline-flex items-center gap-1.5"
          >
            <Plus className="h-4 w-4" /> Create Job
          </button>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={jobsQuery.data?.items ?? []}
        rowKey={(j) => j._id}
        isLoading={jobsQuery.isLoading}
        page={page}
        limit={15}
        total={jobsQuery.data?.total}
        onPageChange={setPage}
      />

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Draft Job & Eligibility Criteria"
        maxWidthClass="max-w-2xl"
      >
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs"
        >
          <input
            type="text"
            required
            placeholder="Job Title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="aurora-input"
          />
          <select
            required
            value={form.companyId}
            onChange={(e) => setForm({ ...form, companyId: e.target.value })}
            className="aurora-input"
          >
            <option value="">Select Active Company...</option>
            {(companiesQuery.data?.items ?? []).map((c) => (
              <option key={c._id} value={c._id}>
                {c.name} ({c.companyCode})
              </option>
            ))}
          </select>
          <input
            type="text"
            required
            placeholder="Location"
            value={form.location}
            onChange={(e) => setForm({ ...form, location: e.target.value })}
            className="aurora-input"
          />
          <input
            type="date"
            required
            value={form.applicationDeadline}
            onChange={(e) =>
              setForm({ ...form, applicationDeadline: e.target.value })
            }
            className="aurora-input"
          />
          <input
            type="number"
            step="0.1"
            placeholder="Min CTC (LPA)"
            value={form.ctcMin}
            onChange={(e) => setForm({ ...form, ctcMin: e.target.value })}
            className="aurora-input"
          />
          <input
            type="number"
            step="0.1"
            placeholder="Max CTC (LPA)"
            value={form.ctcMax}
            onChange={(e) => setForm({ ...form, ctcMax: e.target.value })}
            className="aurora-input"
          />
          <input
            type="number"
            step="0.1"
            placeholder="Min CGPA"
            value={form.minCgpa}
            onChange={(e) => setForm({ ...form, minCgpa: e.target.value })}
            className="aurora-input"
          />
          <input
            type="number"
            min={0}
            placeholder="Max Active Backlogs"
            value={form.maxActiveBacklogs}
            onChange={(e) =>
              setForm({ ...form, maxActiveBacklogs: Number(e.target.value) })
            }
            className="aurora-input"
          />
          <input
            type="text"
            placeholder="Allowed Branches (comma-sep)"
            value={form.allowedBranches}
            onChange={(e) => setForm({ ...form, allowedBranches: e.target.value })}
            className="aurora-input"
          />
          <input
            type="text"
            placeholder="Allowed Years (e.g. 2026, 2027)"
            value={form.allowedGraduationYears}
            onChange={(e) =>
              setForm({ ...form, allowedGraduationYears: e.target.value })
            }
            className="aurora-input"
          />
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.requireVerifiedProfile}
              onChange={(e) =>
                setForm({ ...form, requireVerifiedProfile: e.target.checked })
              }
            />
            Require verified profile
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.allowAlreadyPlaced}
              onChange={(e) =>
                setForm({ ...form, allowAlreadyPlaced: e.target.checked })
              }
            />
            Allow already placed students
          </label>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="aurora-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="aurora-btn-primary"
            >
              Create Draft
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
