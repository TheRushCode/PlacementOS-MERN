import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { StatusBadge } from "../components/ui/StatusBadge";
import { useToast } from "../components/ui/Toast";
import { apiRequest } from "../services/api";
import type { QualificationEntity, SkillEntity } from "../types/api";

export function CatalogsPage() {
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const [qualName, setQualName] = useState("");
  const [qualCode, setQualCode] = useState("");
  const [qualLevel, setQualLevel] = useState("UNDERGRADUATE");
  const [skillName, setSkillName] = useState("");
  const [skillCat, setSkillCat] = useState("");

  const qualsQuery = useQuery({
    queryKey: ["qualifications"],
    queryFn: () =>
      apiRequest<{ items: QualificationEntity[] }>("/qualifications"),
  });

  const skillsQuery = useQuery({
    queryKey: ["skills"],
    queryFn: () => apiRequest<{ items: SkillEntity[] }>("/skills"),
  });

  const addQualMutation = useMutation({
    mutationFn: () =>
      apiRequest("/qualifications", {
        method: "POST",
        body: JSON.stringify({
          name: qualName,
          code: qualCode,
          level: qualLevel,
        }),
      }),
    onSuccess: () => {
      setQualName("");
      setQualCode("");
      void queryClient.invalidateQueries({ queryKey: ["qualifications"] });
      pushToast("success", "Qualification added.");
    },
    onError: (err: Error) => pushToast("error", err.message),
  });

  const addSkillMutation = useMutation({
    mutationFn: () =>
      apiRequest("/skills", {
        method: "POST",
        body: JSON.stringify({
          name: skillName,
          category: skillCat || undefined,
        }),
      }),
    onSuccess: () => {
      setSkillName("");
      setSkillCat("");
      void queryClient.invalidateQueries({ queryKey: ["skills"] });
      pushToast("success", "Skill added.");
    },
    onError: (err: Error) => pushToast("error", err.message),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Qualifications & Skills Catalogs</h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Normalized catalogs shared across candidate profiles and job eligibility rules.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Qualifications */}
        <div className="aurora-glass rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-semibold">Qualifications</h2>
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              addQualMutation.mutate();
            }}
            className="grid grid-cols-1 sm:grid-cols-4 gap-2"
          >
            <input
              type="text"
              required
              placeholder="Name (e.g. B.Tech CSE)"
              value={qualName}
              onChange={(e) => setQualName(e.target.value)}
              className="aurora-input sm:col-span-2 text-xs"
            />
            <input
              type="text"
              required
              placeholder="Code"
              value={qualCode}
              onChange={(e) => setQualCode(e.target.value.toUpperCase())}
              className="aurora-input text-xs uppercase"
            />
            <select
              value={qualLevel}
              onChange={(e) => setQualLevel(e.target.value)}
              className="aurora-input text-xs"
            >
              <option value="UNDERGRADUATE">UG</option>
              <option value="POSTGRADUATE">PG</option>
              <option value="DIPLOMA">Diploma</option>
            </select>
            <button
              type="submit"
              disabled={addQualMutation.isPending}
              className="aurora-btn-primary sm:col-span-4 inline-flex items-center justify-center gap-1.5 text-xs"
            >
              <Plus className="h-3.5 w-3.5" /> Add Qualification
            </button>
          </form>

          <div className="space-y-2 max-h-80 overflow-y-auto">
            {(qualsQuery.data?.items ?? []).map((q) => (
              <div
                key={q._id}
                className="flex items-center justify-between p-2.5 rounded-lg bg-[var(--bg-elevated)] text-xs"
              >
                <div>
                  <span className="font-medium">{q.name}</span>
                  <span className="ml-2 text-[var(--text-secondary)] font-mono">
                    {q.code}
                  </span>
                </div>
                <StatusBadge status={q.isActive ? "ACTIVE" : "INACTIVE"} />
              </div>
            ))}
          </div>
        </div>

        {/* Skills */}
        <div className="aurora-glass rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-semibold">Skills</h2>
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              addSkillMutation.mutate();
            }}
            className="grid grid-cols-1 sm:grid-cols-3 gap-2"
          >
            <input
              type="text"
              required
              placeholder="Skill (e.g. TypeScript)"
              value={skillName}
              onChange={(e) => setSkillName(e.target.value)}
              className="aurora-input text-xs"
            />
            <input
              type="text"
              placeholder="Category (e.g. Backend)"
              value={skillCat}
              onChange={(e) => setSkillCat(e.target.value)}
              className="aurora-input text-xs"
            />
            <button
              type="submit"
              disabled={addSkillMutation.isPending}
              className="aurora-btn-primary inline-flex items-center justify-center gap-1.5 text-xs"
            >
              <Plus className="h-3.5 w-3.5" /> Add Skill
            </button>
          </form>

          <div className="space-y-2 max-h-80 overflow-y-auto">
            {(skillsQuery.data?.items ?? []).map((s) => (
              <div
                key={s._id}
                className="flex items-center justify-between p-2.5 rounded-lg bg-[var(--bg-elevated)] text-xs"
              >
                <div>
                  <span className="font-medium">{s.name}</span>
                  {s.category && (
                    <span className="ml-2 text-[var(--text-secondary)]">
                      ({s.category})
                    </span>
                  )}
                </div>
                <StatusBadge status={s.isActive ? "ACTIVE" : "INACTIVE"} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
