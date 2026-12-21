import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { DataTable, type ColumnDef } from "../components/ui/DataTable";
import { Modal } from "../components/ui/Modal";
import { StatusBadge } from "../components/ui/StatusBadge";
import { useToast } from "../components/ui/Toast";
import { apiRequest } from "../services/api";
import { useAuth } from "../store/auth";
import type { CollegeEntity } from "../types/api";

export function CollegesPage() {
  const { user, refreshProfile } = useAuth();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const isSuperAdmin = user?.role === "SUPER_ADMIN";
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newCode, setNewCode] = useState("");
  const [newDomain, setNewDomain] = useState("");

  const collegesQuery = useQuery({
    queryKey: ["colleges"],
    queryFn: () =>
      apiRequest<{ items: CollegeEntity[]; total: number }>("/colleges"),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiRequest("/colleges", {
        method: "POST",
        body: JSON.stringify({
          name: newName,
          code: newCode,
          domain: newDomain || undefined,
        }),
      }),
    onSuccess: () => {
      setCreateOpen(false);
      setNewName("");
      setNewCode("");
      setNewDomain("");
      void queryClient.invalidateQueries({ queryKey: ["colleges"] });
      pushToast("success", "College tenant created.");
    },
    onError: (err: Error) => pushToast("error", err.message),
  });

  const toggleStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: "ACTIVE" | "INACTIVE" }) =>
      apiRequest(`/colleges/${id}`, {
        method: "PUT",
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["colleges"] });
      pushToast("success", "College status updated.");
    },
    onError: (err: Error) => pushToast("error", err.message),
  });

  const myCollege = collegesQuery.data?.items[0];

  const columns: ColumnDef<CollegeEntity>[] = [
    { key: "code", header: "Code", render: (c) => <span className="font-mono text-xs">{c.code}</span> },
    { key: "name", header: "Institution", render: (c) => <span className="font-medium">{c.name}</span> },
    { key: "domain", header: "Domain", render: (c) => c.domain ?? "—" },
    { key: "status", header: "Status", render: (c) => <StatusBadge status={c.status} /> },
    {
      key: "actions",
      header: "Actions",
      render: (c) => (
        <button
          type="button"
          onClick={() =>
            toggleStatusMutation.mutate({
              id: c._id,
              status: c.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
            })
          }
          className="aurora-btn-secondary py-1 px-2.5 text-xs"
        >
          {c.status === "ACTIVE" ? "Deactivate" : "Activate"}
        </button>
      ),
    },
  ];

  if (!isSuperAdmin && myCollege) {
    return (
      <CollegeSettingsEditor
        college={myCollege}
        onSaved={() => {
          void queryClient.invalidateQueries({ queryKey: ["colleges"] });
          void refreshProfile();
        }}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">Colleges & Tenants</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Onboard institutions and manage tenant activation.
          </p>
        </div>
        {isSuperAdmin && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="aurora-btn-primary inline-flex items-center gap-1.5"
          >
            <Plus className="h-4 w-4" /> Add College
          </button>
        )}
      </div>

      <DataTable
        columns={columns}
        data={collegesQuery.data?.items ?? []}
        rowKey={(c) => c._id}
        isLoading={collegesQuery.isLoading}
      />

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Onboard College Tenant"
      >
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-medium mb-1">College Name</label>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="aurora-input w-full"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Code</label>
              <input
                type="text"
                required
                value={newCode}
                onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                placeholder="ALPHA"
                className="aurora-input w-full uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Domain</label>
              <input
                type="text"
                value={newDomain}
                onChange={(e) => setNewDomain(e.target.value)}
                placeholder="alpha.edu"
                className="aurora-input w-full"
              />
            </div>
          </div>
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
              Create Tenant
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function CollegeSettingsEditor({
  college,
  onSaved,
}: {
  college: CollegeEntity;
  onSaved: () => void;
}) {
  const { pushToast } = useToast();
  const [maxOffers, setMaxOffers] = useState(
    college.placementPolicy?.maxOffersPerStudent ?? 2
  );
  const [requireVerified, setRequireVerified] = useState(
    college.placementPolicy?.requireProfileVerification ?? true
  );
  const [allowOffCampus, setAllowOffCampus] = useState(
    college.placementPolicy?.allowOffCampus ?? true
  );
  const [departments, setDepartments] = useState(college.departments ?? []);
  const [courses, setCourses] = useState(college.courses ?? []);
  const [batches, setBatches] = useState(college.batches ?? []);

  const [deptName, setDeptName] = useState("");
  const [deptCode, setDeptCode] = useState("");
  const [courseName, setCourseName] = useState("");
  const [courseCode, setCourseCode] = useState("");
  const [batchLabel, setBatchLabel] = useState("");
  const [batchYear, setBatchYear] = useState(2026);

  useEffect(() => {
    setDepartments(college.departments ?? []);
    setCourses(college.courses ?? []);
    setBatches(college.batches ?? []);
  }, [college]);

  const savePolicyMutation = useMutation({
    mutationFn: () =>
      apiRequest(`/colleges/${college._id}`, {
        method: "PUT",
        body: JSON.stringify({
          placementPolicy: {
            maxOffersPerStudent: maxOffers,
            requireProfileVerification: requireVerified,
            allowOffCampus,
          },
        }),
      }),
    onSuccess: () => {
      pushToast("success", "Placement policy saved.");
      onSaved();
    },
    onError: (err: Error) => pushToast("error", err.message),
  });

  const saveAcademicsMutation = useMutation({
    mutationFn: () =>
      apiRequest(`/colleges/${college._id}/academics`, {
        method: "PUT",
        body: JSON.stringify({ departments, courses, batches }),
      }),
    onSuccess: () => {
      pushToast("success", "Academic setup saved.");
      onSaved();
    },
    onError: (err: Error) => pushToast("error", err.message),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">
          College Setup • {college.name} ({college.code})
        </h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Configure placement policies, departments, courses, and academic batches.
        </p>
      </div>

      <div className="aurora-glass rounded-xl p-5 space-y-4">
        <h2 className="text-sm font-semibold">Placement Policy</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
          <div>
            <label className="block text-xs font-medium mb-1">
              Max Offers Per Student
            </label>
            <input
              type="number"
              min={1}
              max={10}
              value={maxOffers}
              onChange={(e) => setMaxOffers(Number(e.target.value))}
              className="aurora-input w-full"
            />
          </div>
          <label className="flex items-center gap-2 text-xs pt-4 cursor-pointer">
            <input
              type="checkbox"
              checked={requireVerified}
              onChange={(e) => setRequireVerified(e.target.checked)}
            />
            Require verified profile before applying
          </label>
          <label className="flex items-center gap-2 text-xs pt-4 cursor-pointer">
            <input
              type="checkbox"
              checked={allowOffCampus}
              onChange={(e) => setAllowOffCampus(e.target.checked)}
            />
            Allow off-campus drives
          </label>
        </div>
        <button
          type="button"
          onClick={() => savePolicyMutation.mutate()}
          disabled={savePolicyMutation.isPending}
          className="aurora-btn-primary"
        >
          Save Policy
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Departments */}
        <div className="aurora-glass rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold">Departments</h2>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Name (e.g. CSE)"
              value={deptName}
              onChange={(e) => setDeptName(e.target.value)}
              className="aurora-input flex-1 text-xs"
            />
            <input
              type="text"
              placeholder="Code"
              value={deptCode}
              onChange={(e) => setDeptCode(e.target.value.toUpperCase())}
              className="aurora-input w-20 text-xs uppercase"
            />
            <button
              type="button"
              onClick={() => {
                if (!deptName.trim() || !deptCode.trim()) return;
                setDepartments((d) => [
                  ...d,
                  { name: deptName.trim(), code: deptCode.trim() },
                ]);
                setDeptName("");
                setDeptCode("");
              }}
              className="aurora-btn-secondary px-2.5"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
          <div className="space-y-1.5">
            {departments.map((d, idx) => (
              <div
                key={`${d.code}-${idx}`}
                className="flex items-center justify-between text-xs p-2 rounded-lg bg-[var(--bg-elevated)]"
              >
                <span>
                  {d.name} ({d.code})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setDepartments((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="text-rose-400 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Courses */}
        <div className="aurora-glass rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold">Courses</h2>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Course (e.g. B.Tech)"
              value={courseName}
              onChange={(e) => setCourseName(e.target.value)}
              className="aurora-input flex-1 text-xs"
            />
            <input
              type="text"
              placeholder="Code"
              value={courseCode}
              onChange={(e) => setCourseCode(e.target.value.toUpperCase())}
              className="aurora-input w-20 text-xs uppercase"
            />
            <button
              type="button"
              onClick={() => {
                if (!courseName.trim() || !courseCode.trim()) return;
                setCourses((c) => [
                  ...c,
                  {
                    name: courseName.trim(),
                    code: courseCode.trim(),
                    durationYears: 4,
                  },
                ]);
                setCourseName("");
                setCourseCode("");
              }}
              className="aurora-btn-secondary px-2.5"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
          <div className="space-y-1.5">
            {courses.map((c, idx) => (
              <div
                key={`${c.code}-${idx}`}
                className="flex items-center justify-between text-xs p-2 rounded-lg bg-[var(--bg-elevated)]"
              >
                <span>
                  {c.name} ({c.code})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setCourses((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="text-rose-400 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Batches */}
        <div className="aurora-glass rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold">Academic Batches</h2>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Label (e.g. 2026)"
              value={batchLabel}
              onChange={(e) => setBatchLabel(e.target.value)}
              className="aurora-input flex-1 text-xs"
            />
            <input
              type="number"
              value={batchYear}
              onChange={(e) => setBatchYear(Number(e.target.value))}
              className="aurora-input w-20 text-xs"
            />
            <button
              type="button"
              onClick={() => {
                if (!batchLabel.trim()) return;
                setBatches((b) => [
                  ...b,
                  {
                    label: batchLabel.trim(),
                    passingYear: batchYear,
                    isActive: true,
                  },
                ]);
                setBatchLabel("");
              }}
              className="aurora-btn-secondary px-2.5"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
          <div className="space-y-1.5">
            {batches.map((b, idx) => (
              <div
                key={`${b.label}-${idx}`}
                className="flex items-center justify-between text-xs p-2 rounded-lg bg-[var(--bg-elevated)]"
              >
                <span>
                  {b.label} ({b.passingYear})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setBatches((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="text-rose-400 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div>
        <button
          type="button"
          onClick={() => saveAcademicsMutation.mutate()}
          disabled={saveAcademicsMutation.isPending}
          className="aurora-btn-primary"
        >
          Save Academic Structure
        </button>
      </div>
    </div>
  );
}
