import {
  APPLICATION_STAGES,
  REPORT_IDS,
  ReportFilterSchema,
  type ReportId,
} from "@placementos/shared";
import type { Request, Response } from "express";
import mongoose, { Types } from "mongoose";
import { AppError } from "../middleware/errorHandler.js";
import { Application } from "../models/Application.js";
import { Candidate } from "../models/Candidate.js";
import { Company } from "../models/Company.js";
import { InterviewRound } from "../models/InterviewRound.js";
import { Job } from "../models/Job.js";
import { Offer } from "../models/Offer.js";
import { escapeRegex, resolveTenantObjectId, trustedRegex } from "../utils/http.js";

function sanitizeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let str = String(value);
  // Neutralize spreadsheet formula injection prefixes (=, +, -, @)
  if (/^[=+\-@]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

function toCsv(columns: string[], rows: unknown[][]): string {
  const header = columns.map(sanitizeCsvCell).join(",");
  const body = rows.map((row) => row.map(sanitizeCsvCell).join(",")).join("\n");
  return body ? `${header}\n${body}\n` : `${header}\n`;
}

function computeMedian(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return Number((((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2).toFixed(2));
  }
  return Number((sorted[mid] ?? 0).toFixed(2));
}

export async function getDashboardSummary(
  req: Request,
  res: Response
): Promise<void> {
  const collegeId = resolveTenantObjectId(req);

  const [
    totalCandidates,
    verifiedCandidates,
    placedCandidates,
    activeCompanies,
    openJobs,
    totalApplications,
    acceptedOffers,
    allOffersCount,
    candidates,
    applications,
  ] = await Promise.all([
    Candidate.countDocuments({ collegeId, isActive: true }),
    Candidate.countDocuments({
      collegeId,
      isActive: true,
      verificationStatus: "VERIFIED",
    }),
    Candidate.countDocuments({
      collegeId,
      isActive: true,
      placementStatus: "PLACED",
    }),
    Company.countDocuments({ collegeId, isActive: true }),
    Job.countDocuments({ collegeId, status: "PUBLISHED" }),
    Application.countDocuments({ collegeId }),
    Offer.find({ collegeId, status: "ACCEPTED" })
      .populate("companyId", "name")
      .limit(5000)
      .lean(),
    Offer.countDocuments({ collegeId }),
    Candidate.find({ collegeId, isActive: true })
      .select("branch placementStatus")
      .limit(5000)
      .lean(),
    Application.find({ collegeId }).select("status").limit(5000).lean(),
  ]);

  const ctcs = acceptedOffers.map((o) => o.ctc).filter((c) => Number.isFinite(c));
  const highestCtc = ctcs.length > 0 ? Math.max(...ctcs) : 0;
  const averageCtc =
    ctcs.length > 0
      ? Number((ctcs.reduce((a, b) => a + b, 0) / ctcs.length).toFixed(2))
      : 0;
  const medianCtc = computeMedian(ctcs);
  const placementRate =
    totalCandidates > 0
      ? Number(((placedCandidates / totalCandidates) * 100).toFixed(2))
      : 0;

  const branchMap = new Map<string, { branch: string; total: number; placed: number }>();
  for (const cand of candidates) {
    const branch = cand.branch || "Unassigned";
    const entry = branchMap.get(branch) ?? { branch, total: 0, placed: 0 };
    entry.total += 1;
    if (cand.placementStatus === "PLACED") entry.placed += 1;
    branchMap.set(branch, entry);
  }

  const companyMap = new Map<
    string,
    { companyName: string; offers: number; avgCtc: number; totalCtc: number }
  >();
  for (const offer of acceptedOffers) {
    const comp = offer.companyId as unknown as { name?: string } | null;
    const companyName = comp?.name ?? "Unknown";
    const entry = companyMap.get(companyName) ?? {
      companyName,
      offers: 0,
      avgCtc: 0,
      totalCtc: 0,
    };
    entry.offers += 1;
    entry.totalCtc += offer.ctc;
    entry.avgCtc = Number((entry.totalCtc / entry.offers).toFixed(2));
    companyMap.set(companyName, entry);
  }

  const stageCounts = new Map<string, number>();
  for (const stage of APPLICATION_STAGES) {
    stageCounts.set(stage, 0);
  }
  for (const app of applications) {
    stageCounts.set(app.status, (stageCounts.get(app.status) ?? 0) + 1);
  }

  res.status(200).json({
    summary: {
      totalCandidates,
      verifiedCandidates,
      placedCandidates,
      placementRate,
      activeCompanies,
      openJobs,
      totalApplications,
      totalOffers: allOffersCount,
      acceptedOffers: acceptedOffers.length,
      highestCtc,
      averageCtc,
      medianCtc,
    },
    branchBreakdown: Array.from(branchMap.values()),
    companyBreakdown: Array.from(companyMap.values()).map(
      ({ companyName, offers, avgCtc }) => ({ companyName, offers, avgCtc })
    ),
    stageFunnel: Array.from(stageCounts.entries()).map(([stage, count]) => ({
      stage,
      count,
    })),
  });
}

export async function listReportCatalog(
  _req: Request,
  res: Response
): Promise<void> {
  res.status(200).json({
    reports: REPORT_IDS.map((id) => ({ id })),
  });
}

export async function runReport(req: Request, res: Response): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const reportId = String(req.params.reportId ?? "").toUpperCase() as ReportId;
  if (!REPORT_IDS.includes(reportId)) {
    throw new AppError(404, `Unknown report '${reportId}'.`, "UNKNOWN_REPORT");
  }

  const filter = ReportFilterSchema.parse(req.query);
  const dateRange: Record<string, Date> = {};
  if (filter.from) dateRange.$gte = new Date(`${filter.from}T00:00:00.000Z`);
  if (filter.to) dateRange.$lte = new Date(`${filter.to}T23:59:59.999Z`);

  let columns: string[] = [];
  let rows: unknown[][] = [];

  switch (reportId) {
    case "TECHNOLOGY_CANDIDATES": {
      const q: Record<string, unknown> = { collegeId, isActive: true };
      if (filter.technology) {
        q.primaryTechnology = trustedRegex(escapeRegex(filter.technology));
      }
      if (filter.graduationYear) q.passingYear = filter.graduationYear;
      if (filter.branch) {
        q.branch = trustedRegex(escapeRegex(filter.branch));
      }
      if (Object.keys(dateRange).length > 0) {
        q.createdAt = mongoose.trusted(dateRange);
      }

      const items = await Candidate.find(q)
        .sort({ createdAt: -1 })
        .limit(5000)
        .lean();
      columns = [
        "Candidate Code",
        "Full Name",
        "Email",
        "Branch",
        "Passing Year",
        "CGPA",
        "Primary Technology",
        "Verification",
        "Placement Status",
      ];
      rows = items.map((c) => [
        c.candidateCode,
        c.fullName,
        c.email,
        c.branch ?? "",
        c.passingYear,
        c.cgpa ?? "",
        c.primaryTechnology ?? "",
        c.verificationStatus,
        c.placementStatus,
      ]);
      break;
    }

    case "COMPANY_OPEN_JOBS":
    case "JOB_AGING": {
      const q: Record<string, unknown> = { collegeId, status: "PUBLISHED" };
      if (filter.companyId && Types.ObjectId.isValid(filter.companyId)) {
        q.companyId = new Types.ObjectId(filter.companyId);
      }
      if (Object.keys(dateRange).length > 0) q.postedDate = dateRange;

      const jobs = await Job.find(q)
        .populate("companyId", "name")
        .sort({ postedDate: 1 })
        .lean();
      const nowMs = Date.now();
      columns = [
        "Job Code",
        "Title",
        "Company",
        "Location",
        "Openings",
        "Deadline",
        "Age (Days)",
      ];
      rows = jobs.map((j) => {
        const comp = j.companyId as unknown as { name?: string } | null;
        const ageDays = Math.max(
          0,
          Math.floor((nowMs - new Date(j.postedDate).getTime()) / 86400_000)
        );
        return [
          j.jobCode,
          j.title,
          comp?.name ?? "",
          j.location,
          j.openings,
          new Date(j.applicationDeadline).toISOString().slice(0, 10),
          ageDays,
        ];
      });
      break;
    }

    case "APPLICATION_STATUS": {
      const q: Record<string, unknown> = { collegeId };
      if (filter.companyId && Types.ObjectId.isValid(filter.companyId)) {
        q.companyId = new Types.ObjectId(filter.companyId);
      }
      if (Object.keys(dateRange).length > 0) q.appliedAt = dateRange;

      const apps = await Application.find(q)
        .populate("candidateId", "candidateCode fullName branch passingYear")
        .populate("companyId", "name")
        .populate("jobId", "title")
        .sort({ appliedAt: -1 })
        .lean();
      columns = [
        "Application Code",
        "Candidate",
        "Branch",
        "Company",
        "Job Title",
        "Status",
        "Applied At",
      ];
      rows = apps.map((a) => {
        const cand = a.candidateId as unknown as {
          fullName?: string;
          branch?: string;
        } | null;
        const comp = a.companyId as unknown as { name?: string } | null;
        const job = a.jobId as unknown as { title?: string } | null;
        return [
          a.applicationCode,
          cand?.fullName ?? "",
          cand?.branch ?? "",
          comp?.name ?? "",
          job?.title ?? "",
          a.status,
          new Date(a.appliedAt).toISOString().slice(0, 10),
        ];
      });
      break;
    }

    case "FUNNEL": {
      const apps = await Application.find({ collegeId }).select("status").lean();
      const counts = new Map<string, number>();
      for (const s of APPLICATION_STAGES) counts.set(s, 0);
      for (const a of apps) counts.set(a.status, (counts.get(a.status) ?? 0) + 1);
      columns = ["Stage", "Applications"];
      rows = Array.from(counts.entries()).map(([stage, count]) => [stage, count]);
      break;
    }

    case "COMPANY_PLACEMENTS":
    case "TECHNOLOGY_PLACEMENTS": {
      const offers = await Offer.find({
        collegeId,
        status: "ACCEPTED",
      })
        .populate("candidateId", "fullName branch primaryTechnology")
        .populate("companyId", "name")
        .populate("jobId", "title")
        .lean();
      columns = [
        "Offer Code",
        "Candidate",
        "Branch",
        "Technology",
        "Company",
        "Role",
        "CTC (LPA)",
        "Joining Status",
      ];
      rows = offers.map((o) => {
        const cand = o.candidateId as unknown as {
          fullName?: string;
          branch?: string;
          primaryTechnology?: string;
        } | null;
        const comp = o.companyId as unknown as { name?: string } | null;
        return [
          o.offerCode,
          cand?.fullName ?? "",
          cand?.branch ?? "",
          cand?.primaryTechnology ?? "",
          comp?.name ?? "",
          o.roleTitle,
          o.ctc,
          o.joiningStatus,
        ];
      });
      break;
    }

    case "PENDING_INTERVIEWS": {
      const interviews = await InterviewRound.find({
        collegeId,
        result: "PENDING",
      })
        .populate("candidateId", "fullName email")
        .populate("jobId", "title")
        .sort({ scheduledAt: 1 })
        .lean();
      columns = [
        "Candidate",
        "Email",
        "Job",
        "Round",
        "Type",
        "Mode",
        "Scheduled At",
      ];
      rows = interviews.map((i) => {
        const cand = i.candidateId as unknown as {
          fullName?: string;
          email?: string;
        } | null;
        const job = i.jobId as unknown as { title?: string } | null;
        return [
          cand?.fullName ?? "",
          cand?.email ?? "",
          job?.title ?? "",
          i.roundNumber,
          i.roundType,
          i.mode,
          new Date(i.scheduledAt).toISOString(),
        ];
      });
      break;
    }

    case "OFFER_CONVERSION":
    case "RECRUITER_PERFORMANCE": {
      const offers = await Offer.find({ collegeId }).lean();
      const issued = offers.length;
      const accepted = offers.filter((o) => o.status === "ACCEPTED").length;
      const joined = offers.filter((o) => o.joiningStatus === "JOINED").length;
      const rate = issued > 0 ? Number(((joined / issued) * 100).toFixed(2)) : 0;
      columns = ["Issued Offers", "Accepted Offers", "Joined Placements", "Conversion %"];
      rows = [[issued, accepted, joined, rate]];
      break;
    }
  }

  if (filter.format === "csv") {
    const csv = toCsv(columns, rows);
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${reportId.toLowerCase()}.csv"`
    );
    res.status(200).send(csv);
    return;
  }

  const start = (filter.page - 1) * filter.limit;
  const pagedRows = rows.slice(start, start + filter.limit);
  res.status(200).json({
    reportId,
    columns,
    rows: pagedRows,
    total: rows.length,
    page: filter.page,
    limit: filter.limit,
    hasMore: start + filter.limit < rows.length,
  });
}
