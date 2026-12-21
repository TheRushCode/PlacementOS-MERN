import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle2, ExternalLink, Plus, Trash2, XCircle } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { StatusBadge } from "../components/ui/StatusBadge";
import { useToast } from "../components/ui/Toast";
import { apiRequest } from "../services/api";
import type { CandidateEntity, SkillEntity } from "../types/api";

interface AuditEntry {
  _id: string;
  action: string;
  createdAt: string;
  actorId?: { name: string; email: string } | null;
  metadata?: Record<string, unknown>;
}

export function CandidateDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const [selectedSkillId, setSelectedSkillId] = useState("");
  const [proficiency, setProficiency] = useState<"BASIC" | "INTERMEDIATE" | "ADVANCED">("INTERMEDIATE");

  const candidateQuery = useQuery({
    queryKey: ["candidate", id],
    queryFn: () => apiRequest<{ candidate: CandidateEntity }>(`/candidates/${id}`),
    enabled: Boolean(id),
  });

  const skillsQuery = useQuery({
    queryKey: ["skills"],
    queryFn: () => apiRequest<{ items: SkillEntity[] }>("/skills?active=true"),
  });

  const auditQuery = useQuery({
    queryKey: ["candidate-audit", id],
    queryFn: () =>
      apiRequest<{ items: AuditEntry[]; total: number }>(
        `/candidates/${id}/audit-history?limit=20`
      ),
    enabled: Boolean(id),
  });

  const verifyMutation = useMutation({
    mutationFn: (verificationStatus: "VERIFIED" | "REJECTED") =>
      apiRequest(`/candidates/${id}/verify`, {
        method: "PUT",
        body: JSON.stringify({ verificationStatus }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["candidate", id] });
      void queryClient.invalidateQueries({ queryKey: ["candidate-audit", id] });
      pushToast("success", "Verification status updated.");
    },
    onError: (err: Error) => pushToast("error", err.message),
  });

  const addSkillMutation = useMutation({
    mutationFn: () =>
      apiRequest(`/candidates/${id}/skills`, {
        method: "POST",
        body: JSON.stringify({
          skillId: selectedSkillId,
          proficiencyLevel: proficiency,
        }),
      }),
    onSuccess: () => {
      setSelectedSkillId("");
      void queryClient.invalidateQueries({ queryKey: ["candidate", id] });
      void queryClient.invalidateQueries({ queryKey: ["candidate-audit", id] });
      pushToast("success", "Skill added.");
    },
    onError: (err: Error) => pushToast("error", err.message),
  });

  const removeSkillMutation = useMutation({
    mutationFn: (skillId: string) =>
      apiRequest(`/candidates/${id}/skills/${skillId}`, { method: "DELETE" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["candidate", id] });
      void queryClient.invalidateQueries({ queryKey: ["candidate-audit", id] });
      pushToast("success", "Skill removed.");
    },
    onError: (err: Error) => pushToast("error", err.message),
  });

  const candidate = candidateQuery.data?.candidate;
  if (candidateQuery.isLoading) {
    return <div className="aurora-glass rounded-xl p-8 animate-pulse h-48" />;
  }
  if (!candidate) {
    return <p className="text-sm text-[var(--text-secondary)]">Candidate not found.</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/candidates" className="aurora-btn-secondary p-2">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-xl font-semibold">{candidate.fullName}</h1>
            <p className="text-xs text-[var(--text-secondary)]">
              {candidate.candidateCode} • {candidate.email} • {candidate.mobile}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <StatusBadge status={candidate.verificationStatus} />
          <StatusBadge status={candidate.placementStatus} />
          <button
            type="button"
            onClick={() => verifyMutation.mutate("VERIFIED")}
            className="aurora-btn-secondary text-emerald-400 inline-flex items-center gap-1 text-xs"
          >
            <CheckCircle2 className="h-3.5 w-3.5" /> Verify
          </button>
          <button
            type="button"
            onClick={() => verifyMutation.mutate("REJECTED")}
            className="aurora-btn-secondary text-rose-400 inline-flex items-center gap-1 text-xs"
          >
            <XCircle className="h-3.5 w-3.5" /> Reject
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="aurora-glass rounded-xl p-5 space-y-2 text-xs">
          <h2 className="text-sm font-semibold mb-2">Academic Metrics</h2>
          <div className="flex justify-between">
            <span className="text-[var(--text-secondary)]">Qualification</span>
            <span>{candidate.qualification}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[var(--text-secondary)]">Branch / Batch</span>
            <span>
              {candidate.branch ?? "—"} ({candidate.passingYear})
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[var(--text-secondary)]">CGPA</span>
            <span>{candidate.cgpa ?? "—"}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[var(--text-secondary)]">10th / 12th %</span>
            <span>
              {candidate.tenthPercentage ?? "—"}% /{" "}
              {candidate.twelfthPercentage ?? "—"}%
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[var(--text-secondary)]">Active / History Backlogs</span>
            <span>
              {candidate.backlogCount} / {candidate.historyBacklogCount}
            </span>
          </div>
          {candidate.resumeUrl && (
            <a
              href={candidate.resumeUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-blue-400 hover:underline pt-2"
            >
              View Resume <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>

        {/* Skills */}
        <div className="aurora-glass rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold">Skills</h2>
          <div className="flex gap-2">
            <select
              value={selectedSkillId}
              onChange={(e) => setSelectedSkillId(e.target.value)}
              className="aurora-input flex-1 text-xs"
            >
              <option value="">Select skill...</option>
              {(skillsQuery.data?.items ?? []).map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name}
                </option>
              ))}
            </select>
            <select
              value={proficiency}
              onChange={(e) =>
                setProficiency(
                  e.target.value as "BASIC" | "INTERMEDIATE" | "ADVANCED"
                )
              }
              className="aurora-input text-xs"
            >
              <option value="BASIC">Basic</option>
              <option value="INTERMEDIATE">Intermediate</option>
              <option value="ADVANCED">Advanced</option>
            </select>
            <button
              type="button"
              disabled={!selectedSkillId || addSkillMutation.isPending}
              onClick={() => addSkillMutation.mutate()}
              className="aurora-btn-primary px-2.5"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
          <div className="space-y-2">
            {candidate.skills.map((cs) => {
              const skillObj = typeof cs.skillId === "object" ? cs.skillId : null;
              const skillIdStr = skillObj ? skillObj._id : String(cs.skillId);
              return (
                <div
                  key={skillIdStr}
                  className="flex items-center justify-between p-2 rounded-lg bg-[var(--bg-elevated)] text-xs"
                >
                  <span>
                    <span className="font-medium">
                      {skillObj?.name ?? skillIdStr}
                    </span>{" "}
                    • {cs.proficiencyLevel}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeSkillMutation.mutate(skillIdStr)}
                    className="text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Audit History Timeline */}
        <div className="aurora-glass rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold">Audit History</h2>
          <div className="space-y-2.5 max-h-72 overflow-y-auto">
            {(auditQuery.data?.items ?? []).map((entry) => (
              <div
                key={entry._id}
                className="p-2.5 rounded-lg bg-[var(--bg-elevated)] text-xs border-l-2 border-blue-500"
              >
                <div className="font-medium">
                  {entry.action.replaceAll("_", " ")}
                </div>
                <div className="text-[var(--text-secondary)]">
                  {entry.actorId?.name ?? "System"} •{" "}
                  {new Date(entry.createdAt).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
