import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { DataTable, type ColumnDef } from "../components/ui/DataTable";
import { Modal } from "../components/ui/Modal";
import { StatusBadge } from "../components/ui/StatusBadge";
import { useToast } from "../components/ui/Toast";
import { apiRequest } from "../services/api";
import { useAuth } from "../store/auth";
import type { DriveEntity, JobEntity, PaginatedResponse } from "../types/api";

export function DrivesPage() {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const canWrite = user?.role !== "STUDENT" && user?.role !== "DEPARTMENT_STAFF";
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    title: "",
    jobId: "",
    driveType: "ON_CAMPUS",
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date(Date.now() + 86400_000).toISOString().slice(0, 10),
    venueOrLink: "",
  });

  const drivesQuery = useQuery({
    queryKey: ["drives"],
    queryFn: () => apiRequest<PaginatedResponse<DriveEntity>>("/drives?limit=50"),
  });

  const jobsQuery = useQuery({
    queryKey: ["published-jobs-for-drives"],
    queryFn: () => apiRequest<PaginatedResponse<JobEntity>>("/jobs?limit=50"),
    enabled: canWrite,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiRequest("/drives", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          startDate: new Date(form.startDate).toISOString(),
          endDate: new Date(form.endDate).toISOString(),
        }),
      }),
    onSuccess: () => {
      setCreateOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["drives"] });
      pushToast("success", "Placement drive scheduled.");
    },
    onError: (err: Error) => pushToast("error", err.message),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiRequest(`/drives/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["drives"] });
      pushToast("success", "Drive status updated.");
    },
    onError: (err: Error) => pushToast("error", err.message),
  });

  const columns: ColumnDef<DriveEntity>[] = [
    { key: "code", header: "Code", render: (d) => <span className="font-mono text-xs">{d.driveCode}</span> },
    {
      key: "title",
      header: "Drive",
      render: (d) => {
        const job = typeof d.jobId === "object" ? d.jobId : null;
        const comp = typeof d.companyId === "object" ? d.companyId : null;
        return (
          <div>
            <div className="font-medium">{d.title}</div>
            <div className="text-xs text-[var(--text-secondary)]">
              {comp?.name ?? ""} • {job?.title ?? ""}
            </div>
          </div>
        );
      },
    },
    { key: "type", header: "Mode", render: (d) => <span className="text-xs">{d.driveType.replaceAll("_", " ")}</span> },
    {
      key: "dates",
      header: "Schedule",
      render: (d) => (
        <span className="text-xs">
          {new Date(d.startDate).toLocaleDateString()} –{" "}
          {new Date(d.endDate).toLocaleDateString()}
        </span>
      ),
    },
    { key: "status", header: "Status", render: (d) => <StatusBadge status={d.status} /> },
    ...(canWrite
      ? [
          {
            key: "actions",
            header: "Update",
            render: (d: DriveEntity) => (
              <select
                value={d.status}
                onChange={(e) =>
                  statusMutation.mutate({ id: d._id, status: e.target.value })
                }
                className="aurora-input py-1 text-xs"
              >
                <option value="SCHEDULED">Scheduled</option>
                <option value="ONGOING">Ongoing</option>
                <option value="COMPLETED">Completed</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Placement Drives</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            On-campus, off-campus, and virtual recruitment schedules.
          </p>
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="aurora-btn-primary inline-flex items-center gap-1.5"
          >
            <Plus className="h-4 w-4" /> Schedule Drive
          </button>
        )}
      </div>

      <DataTable
        columns={columns}
        data={drivesQuery.data?.items ?? []}
        rowKey={(d) => d._id}
        isLoading={drivesQuery.isLoading}
      />

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Schedule Placement Drive"
      >
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="space-y-3 text-xs"
        >
          <input
            type="text"
            required
            placeholder="Drive Title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="aurora-input w-full"
          />
          <select
            required
            value={form.jobId}
            onChange={(e) => setForm({ ...form, jobId: e.target.value })}
            className="aurora-input w-full"
          >
            <option value="">Select Job...</option>
            {(jobsQuery.data?.items ?? []).map((j) => (
              <option key={j._id} value={j._id}>
                {j.title} ({j.jobCode})
              </option>
            ))}
          </select>
          <div className="grid grid-cols-3 gap-2">
            <select
              value={form.driveType}
              onChange={(e) => setForm({ ...form, driveType: e.target.value })}
              className="aurora-input"
            >
              <option value="ON_CAMPUS">On-Campus</option>
              <option value="OFF_CAMPUS">Off-Campus</option>
              <option value="VIRTUAL">Virtual</option>
            </select>
            <input
              type="date"
              required
              value={form.startDate}
              onChange={(e) => setForm({ ...form, startDate: e.target.value })}
              className="aurora-input"
            />
            <input
              type="date"
              required
              value={form.endDate}
              onChange={(e) => setForm({ ...form, endDate: e.target.value })}
              className="aurora-input"
            />
          </div>
          <input
            type="text"
            placeholder="Venue or Meeting Link"
            value={form.venueOrLink}
            onChange={(e) => setForm({ ...form, venueOrLink: e.target.value })}
            className="aurora-input w-full"
          />
          <div className="flex justify-end gap-2 pt-2">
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
              Schedule Drive
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
