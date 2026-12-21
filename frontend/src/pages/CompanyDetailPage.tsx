import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Plus, Star, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { StatusBadge } from "../components/ui/StatusBadge";
import { useToast } from "../components/ui/Toast";
import { apiRequest } from "../services/api";
import type { CompanyEntity } from "../types/api";

export function CompanyDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const [hrForm, setHrForm] = useState({
    name: "",
    email: "",
    phone: "",
    designation: "",
    isPrimary: false,
  });

  const companyQuery = useQuery({
    queryKey: ["company", id],
    queryFn: () => apiRequest<{ company: CompanyEntity }>(`/companies/${id}`),
    enabled: Boolean(id),
  });

  const addHrMutation = useMutation({
    mutationFn: () =>
      apiRequest(`/companies/${id}/hr-contacts`, {
        method: "POST",
        body: JSON.stringify(hrForm),
      }),
    onSuccess: () => {
      setHrForm({ name: "", email: "", phone: "", designation: "", isPrimary: false });
      void queryClient.invalidateQueries({ queryKey: ["company", id] });
      pushToast("success", "HR contact added.");
    },
    onError: (err: Error) => pushToast("error", err.message),
  });

  const deleteHrMutation = useMutation({
    mutationFn: (contactId: string) =>
      apiRequest(`/companies/${id}/hr-contacts/${contactId}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["company", id] });
      pushToast("success", "HR contact removed.");
    },
    onError: (err: Error) => pushToast("error", err.message),
  });

  const setPrimaryMutation = useMutation({
    mutationFn: (contactId: string) =>
      apiRequest(`/companies/${id}/hr-contacts/${contactId}`, {
        method: "PUT",
        body: JSON.stringify({ isPrimary: true }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["company", id] });
      pushToast("success", "Primary HR contact updated.");
    },
  });

  const company = companyQuery.data?.company;
  if (companyQuery.isLoading) {
    return <div className="aurora-glass rounded-xl p-8 animate-pulse h-48" />;
  }
  if (!company) {
    return <p className="text-sm text-[var(--text-secondary)]">Company not found.</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/companies" className="aurora-btn-secondary p-2">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-xl font-semibold">{company.name}</h1>
            <p className="text-xs text-[var(--text-secondary)]">
              {company.companyCode} • {company.industry ?? "Industry N/A"} •{" "}
              {company.location ?? "Location N/A"}
            </p>
          </div>
        </div>
        <StatusBadge status={company.isActive ? "ACTIVE" : "INACTIVE"} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="aurora-glass rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold">Add HR Contact</h2>
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              addHrMutation.mutate();
            }}
            className="space-y-3"
          >
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                required
                placeholder="HR Name"
                value={hrForm.name}
                onChange={(e) => setHrForm({ ...hrForm, name: e.target.value })}
                className="aurora-input text-xs"
              />
              <input
                type="email"
                required
                placeholder="HR Email"
                value={hrForm.email}
                onChange={(e) => setHrForm({ ...hrForm, email: e.target.value })}
                className="aurora-input text-xs"
              />
              <input
                type="text"
                required
                placeholder="Phone"
                value={hrForm.phone}
                onChange={(e) => setHrForm({ ...hrForm, phone: e.target.value })}
                className="aurora-input text-xs"
              />
              <input
                type="text"
                placeholder="Designation"
                value={hrForm.designation}
                onChange={(e) =>
                  setHrForm({ ...hrForm, designation: e.target.value })
                }
                className="aurora-input text-xs"
              />
            </div>
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={hrForm.isPrimary}
                onChange={(e) =>
                  setHrForm({ ...hrForm, isPrimary: e.target.checked })
                }
              />
              Set as primary HR contact
            </label>
            <button
              type="submit"
              disabled={addHrMutation.isPending}
              className="aurora-btn-primary inline-flex items-center gap-1.5 text-xs"
            >
              <Plus className="h-3.5 w-3.5" /> Add Contact
            </button>
          </form>
        </div>

        <div className="aurora-glass rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold">
            HR Contacts ({company.hrContacts.length})
          </h2>
          {company.hrContacts.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">
              No HR contacts added yet.
            </p>
          ) : (
            <div className="space-y-2">
              {company.hrContacts.map((hr) => (
                <div
                  key={hr._id}
                  className="flex items-center justify-between p-3 rounded-lg bg-[var(--bg-elevated)] text-xs"
                >
                  <div>
                    <div className="font-medium flex items-center gap-2">
                      {hr.name}
                      {hr.isPrimary && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 text-[10px]">
                          Primary
                        </span>
                      )}
                    </div>
                    <div className="text-[var(--text-secondary)]">
                      {hr.email} • {hr.phone}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {!hr.isPrimary && (
                      <button
                        type="button"
                        onClick={() => setPrimaryMutation.mutate(hr._id)}
                        className="text-amber-400 cursor-pointer"
                        title="Make primary"
                      >
                        <Star className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => deleteHrMutation.mutate(hr._id)}
                      className="text-rose-400 cursor-pointer"
                      title="Delete contact"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
