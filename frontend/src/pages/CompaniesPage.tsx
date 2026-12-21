import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { DataTable, type ColumnDef } from "../components/ui/DataTable";
import { Modal } from "../components/ui/Modal";
import { StatusBadge } from "../components/ui/StatusBadge";
import { useToast } from "../components/ui/Toast";
import { apiRequest } from "../services/api";
import type { CompanyEntity, PaginatedResponse } from "../types/api";

export function CompaniesPage() {
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    name: "",
    industry: "",
    location: "",
    website: "",
    tier: "STANDARD",
  });

  const companiesQuery = useQuery({
    queryKey: ["companies", search, page],
    queryFn: () =>
      apiRequest<PaginatedResponse<CompanyEntity>>(
        `/companies?page=${page}&limit=15${
          search.trim() ? `&search=${encodeURIComponent(search.trim())}` : ""
        }`
      ),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiRequest("/companies", {
        method: "POST",
        body: JSON.stringify(form),
      }),
    onSuccess: () => {
      setCreateOpen(false);
      setForm({ name: "", industry: "", location: "", website: "", tier: "STANDARD" });
      void queryClient.invalidateQueries({ queryKey: ["companies"] });
      pushToast("success", "Company registered.");
    },
    onError: (err: Error) => pushToast("error", err.message),
  });

  const toggleStatusMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      apiRequest(`/companies/${id}/status`, {
        method: "PUT",
        body: JSON.stringify({ isActive }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["companies"] });
      pushToast("success", "Company status updated.");
    },
    onError: (err: Error) => pushToast("error", err.message),
  });

  const columns: ColumnDef<CompanyEntity>[] = [
    {
      key: "code",
      header: "Code",
      render: (c) => (
        <Link
          to={`/companies/${c._id}`}
          className="font-mono text-xs text-blue-400 hover:underline"
        >
          {c.companyCode}
        </Link>
      ),
    },
    {
      key: "name",
      header: "Company",
      render: (c) => (
        <div>
          <Link to={`/companies/${c._id}`} className="font-medium hover:underline">
            {c.name}
          </Link>
          <div className="text-xs text-[var(--text-secondary)]">
            {c.industry ?? "—"} • {c.location ?? "—"}
          </div>
        </div>
      ),
    },
    {
      key: "tier",
      header: "Tier",
      render: (c) => <span className="text-xs">{c.tier.replaceAll("_", " ")}</span>,
    },
    {
      key: "hr",
      header: "HR Contacts",
      render: (c) => <span className="text-xs">{c.hrContacts.length}</span>,
    },
    {
      key: "status",
      header: "Status",
      render: (c) => <StatusBadge status={c.isActive ? "ACTIVE" : "INACTIVE"} />,
    },
    {
      key: "actions",
      header: "Actions",
      render: (c) => (
        <button
          type="button"
          onClick={() =>
            toggleStatusMutation.mutate({ id: c._id, isActive: !c.isActive })
          }
          className="aurora-btn-secondary py-1 px-2.5 text-xs"
        >
          {c.isActive ? "Deactivate" : "Reactivate"}
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Companies & Recruiters</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Manage recruiting partners and HR points of contact.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="aurora-btn-primary inline-flex items-center gap-1.5"
        >
          <Plus className="h-4 w-4" /> Register Company
        </button>
      </div>

      <div className="aurora-glass rounded-xl p-3.5">
        <input
          type="search"
          placeholder="Search companies by name, code, industry..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="aurora-input w-full max-w-md text-xs"
        />
      </div>

      <DataTable
        columns={columns}
        data={companiesQuery.data?.items ?? []}
        rowKey={(c) => c._id}
        isLoading={companiesQuery.isLoading}
        page={page}
        limit={15}
        total={companiesQuery.data?.total}
        onPageChange={setPage}
      />

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Register Recruiting Company"
      >
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="space-y-3"
        >
          <input
            type="text"
            required
            placeholder="Company Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="aurora-input w-full"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="Industry"
              value={form.industry}
              onChange={(e) => setForm({ ...form, industry: e.target.value })}
              className="aurora-input"
            />
            <input
              type="text"
              placeholder="Location"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              className="aurora-input"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="Website"
              value={form.website}
              onChange={(e) => setForm({ ...form, website: e.target.value })}
              className="aurora-input"
            />
            <select
              value={form.tier}
              onChange={(e) => setForm({ ...form, tier: e.target.value })}
              className="aurora-input"
            >
              <option value="STANDARD">Standard</option>
              <option value="DREAM">Dream</option>
              <option value="SUPER_DREAM">Super Dream</option>
              <option value="STARTUP">Startup</option>
              <option value="ENTERPRISE">Enterprise</option>
            </select>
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
              Register Company
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
