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
  InterviewEntity,
  PaginatedResponse,
} from "../types/api";

export function InterviewsPage() {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const canManage = user?.role !== "STUDENT" && user?.role !== "DEPARTMENT_STAFF";

  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [feedbackTarget, setFeedbackTarget] = useState<InterviewEntity | null>(null);

  const [schedForm, setSchedForm] = useState({
    applicationId: "",
    roundType: "TECHNICAL",
    scheduledAt: new Date(Date.now() + 86400_000).toISOString().slice(0, 16),
    mode: "ONLINE",
    meetingOrLocation: "",
    interviewerName: "",
  });

  const [fbForm, setFbForm] = useState({
    result: "PASSED",
    score: "85",
    feedback: "",
    markSelected: true,
  });

  const interviewsQuery = useQuery({
    queryKey: ["interviews"],
    queryFn: () =>
      apiRequest<PaginatedResponse<InterviewEntity>>("/interviews?limit=50"),
  });

  const appsQuery = useQuery({
    queryKey: ["apps-for-interviews"],
    queryFn: () =>
      apiRequest<PaginatedResponse<ApplicationEntity>>("/applications?limit=100"),
    enabled: canManage,
  });

  const scheduleMutation = useMutation({
    mutationFn: () =>
      apiRequest("/interviews", {
        method: "POST",
        body: JSON.stringify({
          ...schedForm,
          scheduledAt: new Date(schedForm.scheduledAt).toISOString(),
        }),
      }),
    onSuccess: () => {
      setScheduleOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["interviews"] });
      pushToast("success", "Interview round scheduled.");
    },
    onError: (err: Error) => pushToast("error", err.message),
  });

  const feedbackMutation = useMutation({
    mutationFn: () =>
      apiRequest(`/interviews/${feedbackTarget?._id}/feedback`, {
        method: "PATCH",
        body: JSON.stringify({
          result: fbForm.result,
          score: fbForm.score ? Number(fbForm.score) : null,
          feedback: fbForm.feedback,
          markSelected: fbForm.markSelected,
        }),
      }),
    onSuccess: () => {
      setFeedbackTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["interviews"] });
      void queryClient.invalidateQueries({ queryKey: ["applications"] });
      pushToast("success", "Interview feedback recorded.");
    },
    onError: (err: Error) => pushToast("error", err.message),
  });

  const columns: ColumnDef<InterviewEntity>[] = [
    {
      key: "round",
      header: "Round",
      render: (i) => (
        <span className="text-xs font-medium">
          R{i.roundNumber} • {i.roundType}
        </span>
      ),
    },
    {
      key: "candidate",
      header: "Candidate",
      render: (i) => {
        const c = typeof i.candidateId === "object" ? i.candidateId : null;
        return <span className="text-xs font-medium">{c?.fullName ?? "Candidate"}</span>;
      },
    },
    {
      key: "job",
      header: "Job",
      render: (i) => {
        const j = typeof i.jobId === "object" ? i.jobId : null;
        return <span className="text-xs">{j?.title ?? "Job"}</span>;
      },
    },
    {
      key: "when",
      header: "Schedule",
      render: (i) => (
        <span className="text-xs">
          {new Date(i.scheduledAt).toLocaleString()} ({i.mode})
        </span>
      ),
    },
    { key: "result", header: "Result", render: (i) => <StatusBadge status={i.result} /> },
    ...(canManage
      ? [
          {
            key: "actions",
            header: "Actions",
            render: (i: InterviewEntity) => (
              <button
                type="button"
                onClick={() => {
                  setFeedbackTarget(i);
                  setFbForm({
                    result: i.result === "PENDING" ? "PASSED" : i.result,
                    score: i.score != null ? String(i.score) : "85",
                    feedback: i.feedback ?? "",
                    markSelected: true,
                  });
                }}
                className="aurora-btn-secondary py-1 px-2.5 text-xs"
              >
                Submit Feedback
              </button>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Interviews</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Schedule interview rounds and record panel evaluations.
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => setScheduleOpen(true)}
            className="aurora-btn-primary inline-flex items-center gap-1.5"
          >
            <Plus className="h-4 w-4" /> Schedule Interview
          </button>
        )}
      </div>

      <DataTable
        columns={columns}
        data={interviewsQuery.data?.items ?? []}
        rowKey={(i) => i._id}
        isLoading={interviewsQuery.isLoading}
      />

      <Modal
        open={scheduleOpen}
        onClose={() => setScheduleOpen(false)}
        title="Schedule Interview Round"
      >
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            scheduleMutation.mutate();
          }}
          className="space-y-3 text-xs"
        >
          <select
            required
            value={schedForm.applicationId}
            onChange={(e) =>
              setSchedForm({ ...schedForm, applicationId: e.target.value })
            }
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
          <div className="grid grid-cols-2 gap-3">
            <select
              value={schedForm.roundType}
              onChange={(e) =>
                setSchedForm({ ...schedForm, roundType: e.target.value })
              }
              className="aurora-input"
            >
              <option value="APTITUDE">Aptitude</option>
              <option value="CODING">Coding</option>
              <option value="TECHNICAL">Technical</option>
              <option value="MANAGERIAL">Managerial</option>
              <option value="HR">HR</option>
            </select>
            <select
              value={schedForm.mode}
              onChange={(e) => setSchedForm({ ...schedForm, mode: e.target.value })}
              className="aurora-input"
            >
              <option value="ONLINE">Online</option>
              <option value="OFFLINE">Offline</option>
              <option value="PHONE">Phone</option>
            </select>
          </div>
          <input
            type="datetime-local"
            required
            value={schedForm.scheduledAt}
            onChange={(e) =>
              setSchedForm({ ...schedForm, scheduledAt: e.target.value })
            }
            className="aurora-input w-full"
          />
          <input
            type="text"
            placeholder="Interviewer Name"
            value={schedForm.interviewerName}
            onChange={(e) =>
              setSchedForm({ ...schedForm, interviewerName: e.target.value })
            }
            className="aurora-input w-full"
          />
          <input
            type="text"
            placeholder="Meeting Link or Room"
            value={schedForm.meetingOrLocation}
            onChange={(e) =>
              setSchedForm({ ...schedForm, meetingOrLocation: e.target.value })
            }
            className="aurora-input w-full"
          />
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setScheduleOpen(false)}
              className="aurora-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={scheduleMutation.isPending}
              className="aurora-btn-primary"
            >
              Schedule
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(feedbackTarget)}
        onClose={() => setFeedbackTarget(null)}
        title="Submit Interview Feedback"
      >
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            feedbackMutation.mutate();
          }}
          className="space-y-3 text-xs"
        >
          <div className="grid grid-cols-2 gap-3">
            <select
              value={fbForm.result}
              onChange={(e) => setFbForm({ ...fbForm, result: e.target.value })}
              className="aurora-input"
            >
              <option value="PASSED">Passed</option>
              <option value="FAILED">Failed</option>
              <option value="NO_SHOW">No Show</option>
            </select>
            <input
              type="number"
              min={0}
              max={100}
              placeholder="Score (0-100)"
              value={fbForm.score}
              onChange={(e) => setFbForm({ ...fbForm, score: e.target.value })}
              className="aurora-input"
            />
          </div>
          <textarea
            rows={3}
            placeholder="Panel feedback notes..."
            value={fbForm.feedback}
            onChange={(e) => setFbForm({ ...fbForm, feedback: e.target.value })}
            className="aurora-input w-full"
          />
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={fbForm.markSelected}
              onChange={(e) =>
                setFbForm({ ...fbForm, markSelected: e.target.checked })
              }
            />
            Mark application as SELECTED if passed
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFeedbackTarget(null)}
              className="aurora-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={feedbackMutation.isPending}
              className="aurora-btn-primary"
            >
              Save Evaluation
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
