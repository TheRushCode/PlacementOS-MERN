import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { EligibilityResult } from "@placementos/shared";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { StatusBadge } from "../components/ui/StatusBadge";
import { useToast } from "../components/ui/Toast";
import { apiRequest } from "../services/api";
import type { JobEntity, SkillEntity } from "../types/api";

export function JobDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const [selectedSkillId, setSelectedSkillId] = useState("");
  const [mandatory, setMandatory] = useState(true);

  const jobQuery = useQuery({
    queryKey: ["job", id],
    queryFn: () => apiRequest<{ job: JobEntity }>(`/jobs/${id}`),
    enabled: Boolean(id),
  });

  const skillsQuery = useQuery({
    queryKey: ["skills"],
    queryFn: () => apiRequest<{ items: SkillEntity[] }>("/skills?active=true"),
  });

  const eligibleQuery = useQuery({
    queryKey: ["job-eligible-candidates", id],
    queryFn: () =>
      apiRequest<{
        eligibleCount: number;
        items: Array<{
          candidate: {
            _id: string;
            candidateCode: string;
            fullName: string;
            email: string;
            branch?: string;
            cgpa?: number;
          };
          eligibility: EligibilityResult;
        }>;
      }>(`/jobs/${id}/eligible-candidates`),
    enabled: Boolean(id),
  });

  const updateSkillsMutation = useMutation({
    mutationFn: (
      requiredSkills: Array<{
        skillId: string;
        mandatory: boolean;
        minProficiency?: string;
      }>
    ) =>
      apiRequest(`/jobs/${id}/skills`, {
        method: "PATCH",
        body: JSON.stringify({ requiredSkills }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["job", id] });
      void queryClient.invalidateQueries({
        queryKey: ["job-eligible-candidates", id],
      });
      pushToast("success", "Job skills updated.");
    },
    onError: (err: Error) => pushToast("error", err.message),
  });

  const job = jobQuery.data?.job;
  if (jobQuery.isLoading) {
    return <div className="aurora-glass rounded-xl p-8 animate-pulse h-48" />;
  }
  if (!job) {
    return <p className="text-sm text-[var(--text-secondary)]">Job not found.</p>;
  }

  const currentSkills = job.requiredSkills.map((s) => ({
    skillId: typeof s.skillId === "object" ? s.skillId._id : s.skillId,
    name: typeof s.skillId === "object" ? s.skillId.name : s.skillId,
    mandatory: s.mandatory,
    minProficiency: s.minProficiency,
  }));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/jobs" className="aurora-btn-secondary p-2">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-xl font-semibold">{job.title}</h1>
            <p className="text-xs text-[var(--text-secondary)]">
              {job.jobCode} • {job.location} • Deadline{" "}
              {new Date(job.applicationDeadline).toLocaleDateString()}
            </p>
          </div>
        </div>
        <StatusBadge status={job.status} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Required Skills */}
        <div className="aurora-glass rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold">Required Skills</h2>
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
            <label className="flex items-center gap-1.5 text-xs">
              <input
                type="checkbox"
                checked={mandatory}
                onChange={(e) => setMandatory(e.target.checked)}
              />
              Mandatory
            </label>
            <button
              type="button"
              disabled={!selectedSkillId || updateSkillsMutation.isPending}
              onClick={() => {
                if (currentSkills.some((c) => c.skillId === selectedSkillId)) {
                  pushToast("info", "Skill already added.");
                  return;
                }
                updateSkillsMutation.mutate([
                  ...currentSkills.map(({ skillId, mandatory: m }) => ({
                    skillId,
                    mandatory: m,
                  })),
                  { skillId: selectedSkillId, mandatory },
                ]);
                setSelectedSkillId("");
              }}
              className="aurora-btn-primary px-2.5"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
          <div className="space-y-2">
            {currentSkills.map((s) => (
              <div
                key={s.skillId}
                className="flex items-center justify-between p-2 rounded-lg bg-[var(--bg-elevated)] text-xs"
              >
                <span>
                  <span className="font-medium">{s.name}</span> •{" "}
                  {s.mandatory ? "Mandatory" : "Optional"}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    updateSkillsMutation.mutate(
                      currentSkills
                        .filter((x) => x.skillId !== s.skillId)
                        .map(({ skillId, mandatory: m }) => ({
                          skillId,
                          mandatory: m,
                        }))
                    )
                  }
                  className="text-rose-400 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Eligible Candidates */}
        <div className="aurora-glass rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold">
            Eligible Candidates ({eligibleQuery.data?.eligibleCount ?? 0})
          </h2>
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {(eligibleQuery.data?.items ?? []).map(({ candidate, eligibility }) => (
              <div
                key={candidate._id}
                className="flex items-center justify-between p-2.5 rounded-lg bg-[var(--bg-elevated)] text-xs"
              >
                <div>
                  <Link
                    to={`/candidates/${candidate._id}`}
                    className="font-medium text-blue-400 hover:underline"
                  >
                    {candidate.fullName}
                  </Link>
                  <div className="text-[var(--text-secondary)]">
                    {candidate.branch ?? "—"} • CGPA {candidate.cgpa ?? "—"}
                  </div>
                </div>
                <span className="text-emerald-400 font-medium">
                  {eligibility.score}% skill match
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
