import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { DataTable, type ColumnDef } from "../components/ui/DataTable";
import { Modal } from "../components/ui/Modal";
import { StatusBadge } from "../components/ui/StatusBadge";
import { useToast } from "../components/ui/Toast";
import { apiRequest } from "../services/api";
import { useAuth } from "../store/auth";
import type {
  ApplicationEntity,
  OfferEntity,
  PaginatedResponse,
} from "../types/api";

export function OffersPage() {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const canIssue =
    user?.role === "SUPER_ADMIN" ||
    user?.role === "COLLEGE_ADMIN" ||
    user?.role === "PLACEMENT_OFFICER";

  const [issueOpen, setIssueOpen] = useState(false);
  const [form, setForm] = useState({
    applicationId: "",
    roleTitle: "",
    ctc: "12",
    joiningDate: new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10),
    offerLetterUrl: "",
  });

  const offersQuery = useQuery({
    queryKey: ["offers"],
    queryFn: () => apiRequest<PaginatedResponse<OfferEntity>>("/offers?limit=50"),
  });

  const appsQuery = useQuery({
    queryKey: ["apps-for-offers"],
    queryFn: () =>
      apiRequest<PaginatedResponse<ApplicationEntity>>("/applications?limit=100"),
    enabled: canIssue,
  });

  const issueMutation = useMutation({
    mutationFn: () =>
      apiRequest("/offers", {
        method: "POST",
        body: JSON.stringify({
          applicationId: form.applicationId,
          roleTitle: form.roleTitle || undefined,
          ctc: Number(form.ctc),
          joiningDate: form.joiningDate
            ? new Date(form.joiningDate).toISOString()
            : undefined,
          offerLetterUrl: form.offerLetterUrl || undefined,
        }),
      }),
    onSuccess: () => {
      setIssueOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["offers"] });
      void queryClient.invalidateQueries({ queryKey: ["applications"] });
      pushToast("success", "Offer issued.");
    },
    onError: (err: Error) => pushToast("error", err.message),
  });

  const respondMutation = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: "ACCEPTED" | "DECLINED" }) =>
      apiRequest(`/offers/${id}/respond`, {
        method: "POST",
        body: JSON.stringify({ decision }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["offers"] });
      void queryClient.invalidateQueries({ queryKey: ["applications"] });
      pushToast("success", "Offer response recorded.");
    },
    onError: (err: Error) => pushToast("error", err.message),
  });

  const joiningMutation = useMutation({
    mutationFn: ({ id, joiningStatus }: { id: string; joiningStatus: string }) =>
      apiRequest(`/offers/${id}/joining`, {
        method: "PATCH",
        body: JSON.stringify({ joiningStatus }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["offers"] });
      pushToast("success", "Joining status updated.");
    },
    onError: (err: Error) => pushToast("error", err.message),
  });

  const columns: ColumnDef<OfferEntity>[] = [
    { key: "code", header: "Offer", render: (o) => <span className="font-mono text-xs">{o.offerCode}</span> },
    {
      key: "candidate",
      header: "Candidate",
      render: (o) => {
        const c = typeof o.candidateId === "object" ? o.candidateId : null;
        return <span className="text-xs font-medium">{c?.fullName ?? "Candidate"}</span>;
      },
    },
    {
      key: "company",
      header: "Company / Role",
      render: (o) => {
        const comp = typeof o.companyId === "object" ? o.companyId : null;
        return (
          <div className="text-xs">
            <div className="font-medium">{o.roleTitle}</div>
            <div className="text-[var(--text-secondary)]">{comp?.name ?? ""}</div>
          </div>
        );
      },
    },
    { key: "ctc", header: "CTC", render: (o) => <span className="text-xs font-semibold">{o.ctc} LPA</span> },
    { key: "status", header: "Offer Status", render: (o) => <StatusBadge status={o.status} /> },
    { key: "joining", header: "Joining", render: (o) => <StatusBadge status={o.joiningStatus} /> },
    {
      key: "actions",
      header: "Actions",
      render: (o) => (
        <div className="flex items-center gap-1.5">
          {user?.role === "STUDENT" && o.status === "ISSUED" && (
            <>
              <button
                type="button"
                onClick={() =>
                  respondMutation.mutate({ id: o._id, decision: "ACCEPTED" })
                }
                className="aurora-btn-primary py-1 px-2.5 text-xs"
              >
                Accept
              </button>
              <button
                type="button"
                onClick={() =>
                  respondMutation.mutate({ id: o._id, decision: "DECLINED" })
                }
                className="aurora-btn-secondary py-1 px-2.5 text-xs text-rose-400"
              >
                Decline
              </button>
            </>
          )}
          {canIssue && o.status === "ACCEPTED" && o.joiningStatus === "PENDING" && (
            <button
              type="button"
              onClick={() =>
                joiningMutation.mutate({ id: o._id, joiningStatus: "JOINED" })
              }
              className="aurora-btn-primary py-1 px-2.5 text-xs"
            >
              Confirm Joined
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Offers & Joining</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Issue offers, record candidate acceptance, and confirm joining.
          </p>
        </div>
        {canIssue && (
          <button
            type="button"
            onClick={() => setIssueOpen(true)}
            className="aurora-btn-primary inline-flex items-center gap-1.5"
          >
            <Plus className="h-4 w-4" /> Issue Offer
          </button>
        )}
      </div>

      <DataTable
        columns={columns}
        data={offersQuery.data?.items ?? []}
        rowKey={(o) => o._id}
        isLoading={offersQuery.isLoading}
      />

      <Modal
        open={issueOpen}
        onClose={() => setIssueOpen(false)}
        title="Issue Placement Offer"
      >
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            issueMutation.mutate();
          }}
          className="space-y-3 text-xs"
        >
          <select
            required
            value={form.applicationId}
            onChange={(e) => setForm({ ...form, applicationId: e.target.value })}
            className="aurora-input w-full"
          >
            <option value="">Select Application...</option>
            {(appsQuery.data?.items ?? []).map((a) => {
              const cand = typeof a.candidateId === "object" ? a.candidateId : null;
              const job = typeof a.jobId === "object" ? a.jobId : null;
              return (
                <option key={a._id} value={a._id}>
                  {a.applicationCode} — {cand?.fullName ?? ""} ({job?.title ?? ""})
                </option>
              );
            })}
          </select>
          <input
            type="text"
            placeholder="Role Title (optional)"
            value={form.roleTitle}
            onChange={(e) => setForm({ ...form, roleTitle: e.target.value })}
            className="aurora-input w-full"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              step="0.1"
              required
              placeholder="CTC (LPA)"
              value={form.ctc}
              onChange={(e) => setForm({ ...form, ctc: e.target.value })}
              className="aurora-input"
            />
            <input
              type="date"
              value={form.joiningDate}
              onChange={(e) => setForm({ ...form, joiningDate: e.target.value })}
              className="aurora-input"
            />
          </div>
          <input
            type="url"
            placeholder="Offer Letter URL (optional)"
            value={form.offerLetterUrl}
            onChange={(e) => setForm({ ...form, offerLetterUrl: e.target.value })}
            className="aurora-input w-full"
          />
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIssueOpen(false)}
              className="aurora-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={issueMutation.isPending}
              className="aurora-btn-primary"
            >
              Issue Offer
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
