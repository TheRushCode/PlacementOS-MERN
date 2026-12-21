import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { APPLICATION_STAGES } from "@placementos/shared";
import { History, Kanban, Table2 } from "lucide-react";
import { useState } from "react";
import { DataTable, type ColumnDef } from "../components/ui/DataTable";
import { Modal } from "../components/ui/Modal";
import { StatusBadge } from "../components/ui/StatusBadge";
import { useToast } from "../components/ui/Toast";
import { apiRequest } from "../services/api";
import { useAuth } from "../store/auth";
import type { ApplicationEntity, PaginatedResponse } from "../types/api";

export function ApplicationsPage() {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const canDecide =
    user?.role === "SUPER_ADMIN" ||
    user?.role === "COLLEGE_ADMIN" ||
    user?.role === "PLACEMENT_OFFICER" ||
    user?.role === "RECRUITER";

  const [view, setView] = useState<"table" | "pipeline">("table");
  const [statusFilter, setStatusFilter] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [historyApp, setHistoryApp] = useState<ApplicationEntity | null>(null);

  const appsQuery = useQuery({
    queryKey: ["applications", statusFilter],
    queryFn: () =>
      apiRequest<PaginatedResponse<ApplicationEntity>>(
        `/applications?limit=100${statusFilter ? `&status=${statusFilter}` : ""}`
      ),
  });

  const bulkMutation = useMutation({
    mutationFn: (status: "SHORTLISTED" | "REJECTED") =>
      apiRequest("/applications/bulk-status", {
        method: "POST",
        body: JSON.stringify({ applicationIds: selectedIds, status }),
      }),
    onSuccess: () => {
      setSelectedIds([]);
      void queryClient.invalidateQueries({ queryKey: ["applications"] });
      pushToast("success", "Selected applications updated.");
    },
    onError: (err: Error) => pushToast("error", err.message),
  });

  const singleStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiRequest(`/applications/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["applications"] });
      pushToast("success", "Application stage updated.");
    },
    onError: (err: Error) => pushToast("error", err.message),
  });

  const withdrawMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/applications/${id}/withdraw`, {
        method: "POST",
        body: JSON.stringify({}),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["applications"] });
      pushToast("info", "Application withdrawn.");
    },
    onError: (err: Error) => pushToast("error", err.message),
  });

  const items = appsQuery.data?.items ?? [];

  const columns: ColumnDef<ApplicationEntity>[] = [
    ...(canDecide
      ? [
          {
            key: "select",
            header: "",
            render: (a: ApplicationEntity) => (
              <input
                type="checkbox"
                checked={selectedIds.includes(a._id)}
                onChange={(e) =>
                  setSelectedIds((prev) =>
                    e.target.checked
                      ? [...prev, a._id]
                      : prev.filter((id) => id !== a._id)
                  )
                }
              />
            ),
          },
        ]
      : []),
    {
      key: "code",
      header: "Code",
      render: (a) => <span className="font-mono text-xs">{a.applicationCode}</span>,
    },
    {
      key: "candidate",
      header: "Candidate",
      render: (a) => {
        const c = typeof a.candidateId === "object" ? a.candidateId : null;
        return (
          <div className="text-xs">
            <div className="font-medium">{c?.fullName ?? "Candidate"}</div>
            <div className="text-[var(--text-secondary)]">
              {c?.branch ?? "—"} • CGPA {c?.cgpa ?? "—"}
            </div>
          </div>
        );
      },
    },
    {
      key: "job",
      header: "Job / Company",
      render: (a) => {
        const j = typeof a.jobId === "object" ? a.jobId : null;
        const comp = typeof a.companyId === "object" ? a.companyId : null;
        return (
          <div className="text-xs">
            <div className="font-medium">{j?.title ?? "Job"}</div>
            <div className="text-[var(--text-secondary)]">{comp?.name ?? ""}</div>
          </div>
        );
      },
    },
    {
      key: "status",
      header: "Stage",
      render: (a) => <StatusBadge status={a.status} />,
    },
    {
      key: "actions",
      header: "Actions",
      render: (a) => (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setHistoryApp(a)}
            className="aurora-btn-secondary py-1 px-2 text-xs"
            title="Stage History"
          >
            <History className="h-3.5 w-3.5" />
          </button>
          {canDecide && !["WITHDRAWN", "PLACED"].includes(a.status) && (
            <>
              <button
                type="button"
                onClick={() =>
                  singleStatusMutation.mutate({ id: a._id, status: "SHORTLISTED" })
                }
                className="aurora-btn-secondary py-1 px-2 text-xs text-blue-400"
              >
                Shortlist
              </button>
              <button
                type="button"
                onClick={() =>
                  singleStatusMutation.mutate({ id: a._id, status: "REJECTED" })
                }
                className="aurora-btn-secondary py-1 px-2 text-xs text-rose-400"
              >
                Reject
              </button>
            </>
          )}
          {user?.role === "STUDENT" &&
            ["APPLIED", "SHORTLISTED"].includes(a.status) && (
              <button
                type="button"
                onClick={() => withdrawMutation.mutate(a._id)}
                className="aurora-btn-secondary py-1 px-2 text-xs text-rose-400"
              >
                Withdraw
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
          <h1 className="text-xl font-semibold">Applications & Pipeline</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Track candidate progression from application through placement.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="aurora-input text-xs"
          >
            <option value="">All Stages</option>
            {APPLICATION_STAGES.map((s) => (
              <option key={s} value={s}>
                {s.replaceAll("_", " ")}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setView(view === "table" ? "pipeline" : "table")}
            className="aurora-btn-secondary inline-flex items-center gap-1.5 text-xs"
          >
            {view === "table" ? (
              <>
                <Kanban className="h-3.5 w-3.5" /> Pipeline View
              </>
            ) : (
              <>
                <Table2 className="h-3.5 w-3.5" /> Table View
              </>
            )}
          </button>
        </div>
      </div>

      {canDecide && selectedIds.length > 0 && (
        <div className="aurora-glass rounded-xl px-4 py-2.5 flex items-center justify-between text-xs">
          <span>{selectedIds.length} application(s) selected</span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => bulkMutation.mutate("SHORTLISTED")}
              className="aurora-btn-primary py-1 px-3 text-xs"
            >
              Bulk Shortlist
            </button>
            <button
              type="button"
              onClick={() => bulkMutation.mutate("REJECTED")}
              className="aurora-btn-secondary py-1 px-3 text-xs text-rose-400"
            >
              Bulk Reject
            </button>
          </div>
        </div>
      )}

      {view === "table" ? (
        <DataTable
          columns={columns}
          data={items}
          rowKey={(a) => a._id}
          isLoading={appsQuery.isLoading}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {["APPLIED", "SHORTLISTED", "INTERVIEWING", "SELECTED", "OFFERED", "PLACED"].map(
            (stage) => {
              const stageItems = items.filter((i) => i.status === stage);
              return (
                <div key={stage} className="aurora-glass rounded-xl p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span>{stage.replaceAll("_", " ")}</span>
                    <span className="px-2 py-0.5 rounded bg-[var(--bg-elevated)]">
                      {stageItems.length}
                    </span>
                  </div>
                  <div className="space-y-2 max-h-96 overflow-y-auto">
                    {stageItems.map((app) => {
                      const cand =
                        typeof app.candidateId === "object" ? app.candidateId : null;
                      const job = typeof app.jobId === "object" ? app.jobId : null;
                      return (
                        <div
                          key={app._id}
                          className="p-2.5 rounded-lg bg-[var(--bg-elevated)] text-xs space-y-1"
                        >
                          <div className="font-medium">
                            {cand?.fullName ?? "Candidate"}
                          </div>
                          <div className="text-[var(--text-secondary)]">
                            {job?.title ?? "Job"}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            }
          )}
        </div>
      )}

      <Modal
        open={Boolean(historyApp)}
        onClose={() => setHistoryApp(null)}
        title={`Stage History • ${historyApp?.applicationCode ?? ""}`}
      >
        <div className="space-y-2.5 text-xs">
          {(historyApp?.stageHistory ?? []).map((h, idx) => (
            <div
              key={idx}
              className="p-2.5 rounded-lg bg-[var(--bg-elevated)] border-l-2 border-blue-500"
            >
              <div className="font-medium">
                {h.fromStatus ? `${h.fromStatus} → ` : ""}
                {h.toStatus}
              </div>
              {h.remarks && (
                <div className="text-[var(--text-secondary)] mt-0.5">
                  {h.remarks}
                </div>
              )}
              <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                {new Date(h.changedAt).toLocaleString()}
              </div>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
}
