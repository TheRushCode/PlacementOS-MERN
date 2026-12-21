import { useQuery } from "@tanstack/react-query";
import { REPORT_IDS, type ReportId } from "@placementos/shared";
import { Download } from "lucide-react";
import { useState } from "react";
import { useToast } from "../components/ui/Toast";
import { apiRequest, downloadCsvReport } from "../services/api";
import type { CompanyEntity, PaginatedResponse, ReportTableResponse } from "../types/api";

export function ReportsPage() {
  const { pushToast } = useToast();
  const [selectedReport, setSelectedReport] = useState<ReportId>("FUNNEL");
  const [branch, setBranch] = useState("");
  const [graduationYear, setGraduationYear] = useState("");
  const [companyId, setCompanyId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [downloading, setDownloading] = useState(false);

  const companiesQuery = useQuery({
    queryKey: ["companies-for-reports"],
    queryFn: () =>
      apiRequest<PaginatedResponse<CompanyEntity>>("/companies?limit=100"),
  });

  const queryParams = new URLSearchParams({
    format: "json",
    page: "1",
    limit: "50",
    ...(branch.trim() ? { branch: branch.trim() } : {}),
    ...(graduationYear.trim() ? { graduationYear: graduationYear.trim() } : {}),
    ...(companyId ? { companyId } : {}),
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
  }).toString();

  const reportQuery = useQuery({
    queryKey: ["report-preview", selectedReport, queryParams],
    queryFn: () =>
      apiRequest<ReportTableResponse>(`/reports/${selectedReport}?${queryParams}`),
  });

  async function handleDownloadCsv() {
    setDownloading(true);
    try {
      const csvParams = new URLSearchParams({
        format: "csv",
        ...(branch.trim() ? { branch: branch.trim() } : {}),
        ...(graduationYear.trim() ? { graduationYear: graduationYear.trim() } : {}),
        ...(companyId ? { companyId } : {}),
        ...(from ? { from } : {}),
        ...(to ? { to } : {}),
      }).toString();
      await downloadCsvReport(
        `/reports/${selectedReport}?${csvParams}`,
        `${selectedReport.toLowerCase()}.csv`
      );
      pushToast("success", "CSV report downloaded.");
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "Download failed.");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Placement Reports & Exports</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            All 10 standard placement reports with live filtering and formula-safe CSV export.
          </p>
        </div>
        <button
          type="button"
          disabled={downloading}
          onClick={() => void handleDownloadCsv()}
          className="aurora-btn-primary inline-flex items-center gap-1.5"
        >
          <Download className="h-4 w-4" />
          {downloading ? "Exporting..." : "Download CSV"}
        </button>
      </div>

      {/* Report Selector Tabs */}
      <div className="flex flex-wrap gap-2">
        {REPORT_IDS.map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => setSelectedReport(id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
              selectedReport === id
                ? "bg-blue-600 text-white"
                : "aurora-glass text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            {id.replaceAll("_", " ")}
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="aurora-glass rounded-xl p-4 grid grid-cols-1 sm:grid-cols-5 gap-3 text-xs">
        <input
          type="text"
          placeholder="Branch (e.g. CSE)"
          value={branch}
          onChange={(e) => setBranch(e.target.value)}
          className="aurora-input"
        />
        <input
          type="number"
          placeholder="Graduation Year"
          value={graduationYear}
          onChange={(e) => setGraduationYear(e.target.value)}
          className="aurora-input"
        />
        <select
          value={companyId}
          onChange={(e) => setCompanyId(e.target.value)}
          className="aurora-input"
        >
          <option value="">All Companies</option>
          {(companiesQuery.data?.items ?? []).map((c) => (
            <option key={c._id} value={c._id}>
              {c.name}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          className="aurora-input"
        />
        <input
          type="date"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          className="aurora-input"
        />
      </div>

      {/* Table Preview */}
      <div className="aurora-glass rounded-xl overflow-hidden">
        {reportQuery.isLoading ? (
          <div className="p-6 animate-pulse h-40" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
                  {(reportQuery.data?.columns ?? []).map((col) => (
                    <th
                      key={col}
                      className="px-4 py-3 font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
                    >
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {(reportQuery.data?.rows ?? []).length === 0 ? (
                  <tr>
                    <td
                      colSpan={Math.max(1, reportQuery.data?.columns.length ?? 1)}
                      className="px-4 py-8 text-center text-[var(--text-secondary)]"
                    >
                      No rows match the selected filters.
                    </td>
                  </tr>
                ) : (
                  (reportQuery.data?.rows ?? []).map((row, idx) => (
                    <tr key={idx} className="hover:bg-[var(--bg-hover)]">
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="px-4 py-2.5">
                          {cell === null || cell === undefined ? "—" : String(cell)}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
