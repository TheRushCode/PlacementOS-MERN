export const USER_ROLES = [
  "SUPER_ADMIN",
  "COLLEGE_ADMIN",
  "PLACEMENT_OFFICER",
  "DEPARTMENT_STAFF",
  "RECRUITER",
  "STUDENT",
] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const RECORD_STATUSES = ["ACTIVE", "INACTIVE"] as const;
export type RecordStatus = (typeof RECORD_STATUSES)[number];

export const VERIFICATION_STATUSES = ["PENDING", "VERIFIED", "REJECTED"] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const PLACEMENT_STATUSES = ["NOT_PLACED", "PLACED"] as const;
export type PlacementStatus = (typeof PLACEMENT_STATUSES)[number];

export const PROFICIENCY_LEVELS = ["BASIC", "INTERMEDIATE", "ADVANCED"] as const;
export type ProficiencyLevel = (typeof PROFICIENCY_LEVELS)[number];

export const JOB_STATUSES = ["DRAFT", "PUBLISHED", "CLOSED", "ARCHIVED"] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

export const WORK_MODES = ["ON_SITE", "REMOTE", "HYBRID"] as const;
export type WorkMode = (typeof WORK_MODES)[number];

export const EMPLOYMENT_TYPES = ["FULL_TIME", "INTERNSHIP", "INTERNSHIP_PLUS_PPO", "CONTRACT"] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];

export const DRIVE_TYPES = ["ON_CAMPUS", "OFF_CAMPUS", "VIRTUAL"] as const;
export type DriveType = (typeof DRIVE_TYPES)[number];

export const DRIVE_STATUSES = [
  "SCHEDULED",
  "ONGOING",
  "COMPLETED",
  "CANCELLED",
] as const;
export type DriveStatus = (typeof DRIVE_STATUSES)[number];

export const APPLICATION_STAGES = [
  "APPLIED",
  "SHORTLISTED",
  "INTERVIEWING",
  "SELECTED",
  "OFFERED",
  "PLACED",
  "REJECTED",
  "WITHDRAWN",
] as const;
export type ApplicationStage = (typeof APPLICATION_STAGES)[number];

export const ELIGIBILITY_STATUSES = ["PENDING", "ELIGIBLE", "INELIGIBLE"] as const;
export type EligibilityStatus = (typeof ELIGIBILITY_STATUSES)[number];

export const INTERVIEW_ROUND_TYPES = [
  "APTITUDE",
  "CODING",
  "TECHNICAL",
  "MANAGERIAL",
  "HR",
] as const;
export type InterviewRoundType = (typeof INTERVIEW_ROUND_TYPES)[number];

export const INTERVIEW_MODES = ["ONLINE", "OFFLINE", "PHONE"] as const;
export type InterviewMode = (typeof INTERVIEW_MODES)[number];

export const INTERVIEW_RESULTS = [
  "PENDING",
  "PASSED",
  "FAILED",
  "NO_SHOW",
] as const;
export type InterviewResult = (typeof INTERVIEW_RESULTS)[number];

export const OFFER_STATUSES = ["ISSUED", "ACCEPTED", "DECLINED", "REVOKED"] as const;
export type OfferStatus = (typeof OFFER_STATUSES)[number];

export const JOINING_STATUSES = ["PENDING", "JOINED", "NO_SHOW", "REVOKED"] as const;
export type JoiningStatus = (typeof JOINING_STATUSES)[number];

export const REPORT_IDS = [
  "TECHNOLOGY_CANDIDATES",
  "COMPANY_OPEN_JOBS",
  "APPLICATION_STATUS",
  "FUNNEL",
  "COMPANY_PLACEMENTS",
  "TECHNOLOGY_PLACEMENTS",
  "RECRUITER_PERFORMANCE",
  "PENDING_INTERVIEWS",
  "OFFER_CONVERSION",
  "JOB_AGING",
] as const;
export type ReportId = (typeof REPORT_IDS)[number];
