import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Upload } from "lucide-react";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { DataTable, type ColumnDef } from "../components/ui/DataTable";
import { Modal } from "../components/ui/Modal";
import { StatusBadge } from "../components/ui/StatusBadge";
import { useToast } from "../components/ui/Toast";
import { apiRequest } from "../services/api";
import type { CandidateEntity, PaginatedResponse } from "../types/api";

function parseCsvText(raw: string): Array<Record<string, string | number>> {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];
  const headers = (lines[0] ?? "").split(",").map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const cells = line.split(",").map((c) => c.trim());
    const row: Record<string, string | number> = {};
    headers.forEach((key, idx) => {
      const val = cells[idx] ?? "";
      if (val !== "") {
        row[key] = val;
      }
    });
    return row;
  });
}

export function CandidatesPage() {
  const [params] = useSearchParams();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState(params.get("search") ?? "");
  const [branch, setBranch] = useState("");
  const [verificationStatus, setVerificationStatus] = useState("");
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [csvText, setCsvText] = useState(
    "fullName,email,mobile,qualification,branch,passingYear,cgpa,backlogCount\nAarav Patel,aarav@college.edu,9876543210,B.Tech CSE,CSE,2026,8.7,0"
  );
  const [bulkResult, setBulkResult] = useState<{
    createdCount: number;
    skippedCount: number;
    errors: Array<{ row: number; email?: string; reason: string }>;
  } | null>(null);

  const [form, setForm] = useState({
    fullName: "",
    email: "",
    mobile: "",
    qualification: "B.Tech CSE",
    branch: "CSE",
    passingYear: 2026,
    cgpa: "8.5",
    tenthPercentage: "90",
    twelfthPercentage: "88",
    backlogCount: 0,
    primaryTechnology: "TypeScript",
  });

  const queryStr = new URLSearchParams({
    page: String(page),
    limit: "15",
    ...(search.trim() ? { search: search.trim() } : {}),
    ...(branch.trim() ? { branch: branch.trim() } : {}),
    ...(verificationStatus ? { verificationStatus } : {}),
  }).toString();

  const candidatesQuery = useQuery({
    queryKey: ["candidates", queryStr],
    queryFn: () =>
      apiRequest<PaginatedResponse<CandidateEntity>>(`/candidates?${queryStr}`),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiRequest("/candidates", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          cgpa: form.cgpa ? Number(form.cgpa) : null,
          tenthPercentage: form.tenthPercentage ? Number(form.tenthPercentage) : null,
          twelfthPercentage: form.twelfthPercentage
            ? Number(form.twelfthPercentage)
            : null,
        }),
      }),
    onSuccess: () => {
      setCreateOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["candidates"] });
      pushToast("success", "Candidate created.");
    },
    onError: (err: Error) => pushToast("error", err.message),
  });

  const bulkMutation = useMutation({
    mutationFn: (rows: Array<Record<string, unknown>>) =>
      apiRequest<{
        createdCount: number;
        skippedCount: number;
        errors: Array<{ row: number; email?: string; reason: string }>;
      }>("/candidates/bulk-import", {
        method: "POST",
        body: JSON.stringify({ candidates: rows }),
      }),
    onSuccess: (res) => {
      setBulkResult(res);
      void queryClient.invalidateQueries({ queryKey: ["candidates"] });
      pushToast(
        "success",
        `Imported ${res.createdCount} candidate(s), ${res.skippedCount} skipped.`
      );
    },
    onError: (err: Error) => pushToast("error", err.message),
  });

  function handleCsvFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setCsvText(reader.result);
      }
    };
    reader.readAsText(file);
  }

  const columns: ColumnDef<CandidateEntity>[] = [
    {
      key: "code",
      header: "Code",
      render: (c) => (
        <Link
          to={`/candidates/${c._id}`}
          className="font-mono text-xs text-blue-400 hover:underline"
        >
          {c.candidateCode}
        </Link>
      ),
    },
    {
      key: "name",
      header: "Candidate",
      render: (c) => (
        <div>
          <Link to={`/candidates/${c._id}`} className="font-medium hover:underline">
            {c.fullName}
          </Link>
          <div className="text-xs text-[var(--text-secondary)]">{c.email}</div>
        </div>
      ),
    },
    {
      key: "academics",
      header: "Academics",
      render: (c) => (
        <div className="text-xs">
          <span>{c.branch ?? c.qualification}</span> •{" "}
          <span>{c.passingYear}</span>
          <div className="text-[var(--text-secondary)]">
            CGPA: {c.cgpa ?? "—"} • Backlogs: {c.backlogCount}
          </div>
        </div>
      ),
    },
    {
      key: "verification",
      header: "Verification",
      render: (c) => <StatusBadge status={c.verificationStatus} />,
    },
    {
      key: "placement",
      header: "Placement",
      render: (c) => <StatusBadge status={c.placementStatus} />,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Candidates</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Manage student profiles, verification, skills, and bulk CSV imports.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setBulkResult(null);
              setBulkOpen(true);
            }}
            className="aurora-btn-secondary inline-flex items-center gap-1.5"
          >
            <Upload className="h-4 w-4" /> Bulk CSV Import
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="aurora-btn-primary inline-flex items-center gap-1.5"
          >
            <Plus className="h-4 w-4" /> Add Candidate
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="aurora-glass rounded-xl p-3.5 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <input
          type="search"
          placeholder="Search name, email, code..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="aurora-input sm:col-span-2 text-xs"
        />
        <input
          type="text"
          placeholder="Filter branch (e.g. CSE)"
          value={branch}
          onChange={(e) => {
            setBranch(e.target.value);
            setPage(1);
          }}
          className="aurora-input text-xs"
        />
        <select
          value={verificationStatus}
          onChange={(e) => {
            setVerificationStatus(e.target.value);
            setPage(1);
          }}
          className="aurora-input text-xs"
        >
          <option value="">All Verification</option>
          <option value="PENDING">Pending</option>
          <option value="VERIFIED">Verified</option>
          <option value="REJECTED">Rejected</option>
        </select>
      </div>

      <DataTable
        columns={columns}
        data={candidatesQuery.data?.items ?? []}
        rowKey={(c) => c._id}
        isLoading={candidatesQuery.isLoading}
        page={page}
        limit={15}
        total={candidatesQuery.data?.total}
        onPageChange={setPage}
      />

      {/* Create Candidate Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Register Candidate"
      >
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="grid grid-cols-1 sm:grid-cols-2 gap-3"
        >
          <input
            type="text"
            required
            placeholder="Full Name"
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            className="aurora-input"
          />
          <input
            type="email"
            required
            placeholder="Email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="aurora-input"
          />
          <input
            type="text"
            required
            placeholder="Mobile"
            value={form.mobile}
            onChange={(e) => setForm({ ...form, mobile: e.target.value })}
            className="aurora-input"
          />
          <input
            type="text"
            required
            placeholder="Qualification"
            value={form.qualification}
            onChange={(e) => setForm({ ...form, qualification: e.target.value })}
            className="aurora-input"
          />
          <input
            type="text"
            placeholder="Branch (e.g. CSE)"
            value={form.branch}
            onChange={(e) => setForm({ ...form, branch: e.target.value })}
            className="aurora-input"
          />
          <input
            type="number"
            required
            placeholder="Passing Year"
            value={form.passingYear}
            onChange={(e) => setForm({ ...form, passingYear: Number(e.target.value) })}
            className="aurora-input"
          />
          <input
            type="number"
            step="0.01"
            placeholder="CGPA (0-10)"
            value={form.cgpa}
            onChange={(e) => setForm({ ...form, cgpa: e.target.value })}
            className="aurora-input"
          />
          <input
            type="number"
            min={0}
            placeholder="Active Backlogs"
            value={form.backlogCount}
            onChange={(e) =>
              setForm({ ...form, backlogCount: Number(e.target.value) })
            }
            className="aurora-input"
          />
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
              Create Candidate
            </button>
          </div>
        </form>
      </Modal>

      {/* Bulk CSV Import Modal */}
      <Modal
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        title="Bulk Import Candidates (CSV)"
        subtitle="Upload a .csv file or paste CSV rows with header columns."
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-4">
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={handleCsvFile}
            className="text-xs"
          />
          <textarea
            rows={6}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="aurora-input w-full font-mono text-xs"
          />

          {bulkResult && (
            <div className="p-3 rounded-lg bg-[var(--bg-elevated)] text-xs space-y-2">
              <div className="font-semibold">
                Result: {bulkResult.createdCount} created, {bulkResult.skippedCount} skipped
              </div>
              {bulkResult.errors.length > 0 && (
                <div className="max-h-36 overflow-y-auto space-y-1 text-rose-400">
                  {bulkResult.errors.map((err, idx) => (
                    <div key={idx}>
                      Row {err.row} ({err.email ?? "N/A"}): {err.reason}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setBulkOpen(false)}
              className="aurora-btn-secondary"
            >
              Close
            </button>
            <button
              type="button"
              disabled={bulkMutation.isPending}
              onClick={() => bulkMutation.mutate(parseCsvText(csvText))}
              className="aurora-btn-primary"
            >
              {bulkMutation.isPending ? "Importing..." : "Run Bulk Import"}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
