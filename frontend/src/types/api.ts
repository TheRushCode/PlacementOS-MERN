import type {
  ApplicationStage,
  DriveStatus,
  DriveType,
  EligibilityResult,
  EmploymentType,
  InterviewMode,
  InterviewResult,
  InterviewRoundType,
  JobStatus,
  JoiningStatus,
  OfferStatus,
  PlacementStatus,
  ProficiencyLevel,
  RecordStatus,
  ReportId,
  UserRole,
  VerificationStatus,
  WorkMode,
} from "@placementos/shared";

export type { EligibilityResult };

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  collegeId: string | null;
  isEmailVerified: boolean;
  isActive: boolean;
  lastLoginAt?: string | null;
}

export interface CollegeEntity {
  _id: string;
  name: string;
  code: string;
  domain?: string;
  status: RecordStatus;
  placementPolicy: {
    maxOffersPerStudent: number;
    allowOffCampus: boolean;
    requireProfileVerification: boolean;
  };
  branding: {
    primaryColor: string;
    logoUrl?: string;
  };
  departments: Array<{ name: string; code: string; hodName?: string }>;
  courses: Array<{ name: string; code: string; durationYears: number }>;
  batches: Array<{ label: string; passingYear: number; isActive: boolean }>;
  createdAt: string;
}

export interface QualificationEntity {
  _id: string;
  collegeId: string;
  name: string;
  code: string;
  level: string;
  isActive: boolean;
}

export interface SkillEntity {
  _id: string;
  collegeId?: string | null;
  name: string;
  category?: string;
  isActive: boolean;
}

export interface CandidateSkillItem {
  skillId: SkillEntity | string;
  proficiencyLevel: ProficiencyLevel;
  yearsExperience: number;
  isPrimary: boolean;
  verified: boolean;
}

export interface CandidateEntity {
  _id: string;
  collegeId: string;
  userId?: string | null;
  candidateCode: string;
  rollNumber?: string;
  fullName: string;
  email: string;
  mobile: string;
  qualification: string;
  qualificationId?: string | null;
  branch?: string;
  course?: string;
  passingYear: number;
  tenthPercentage?: number | null;
  twelfthPercentage?: number | null;
  diplomaPercentage?: number | null;
  percentage?: number | null;
  cgpa?: number | null;
  backlogCount: number;
  historyBacklogCount: number;
  experienceYears: number;
  primaryTechnology?: string;
  currentLocation?: string;
  preferredLocation?: string;
  skills: CandidateSkillItem[];
  resumeUrl?: string;
  verificationStatus: VerificationStatus;
  verificationRemarks?: string;
  placementStatus: PlacementStatus;
  isActive: boolean;
  createdAt: string;
}

export interface HrContactEntity {
  _id: string;
  name: string;
  email: string;
  phone: string;
  designation?: string;
  isPrimary: boolean;
}

export interface CompanyEntity {
  _id: string;
  collegeId: string;
  companyCode: string;
  name: string;
  industry?: string;
  website?: string;
  location?: string;
  tier: string;
  hrContacts: HrContactEntity[];
  isActive: boolean;
  deactivatedAt?: string;
  createdAt: string;
}

export interface JobEntity {
  _id: string;
  collegeId: string;
  jobCode: string;
  companyId: CompanyEntity | string;
  title: string;
  description?: string;
  jobType: EmploymentType;
  workMode: WorkMode;
  location: string;
  ctcMin?: number | null;
  ctcMax?: number | null;
  stipend?: number | null;
  openings: number;
  postedDate: string;
  applicationDeadline: string;
  status: JobStatus;
  eligibilityCriteria: {
    minCgpa?: number | null;
    minPercentage?: number | null;
    minTenthPercentage?: number | null;
    minTwelfthPercentage?: number | null;
    minDiplomaPercentage?: number | null;
    maxActiveBacklogs: number;
    maxHistoryBacklogs?: number | null;
    allowedBranches: string[];
    allowedGraduationYears: number[];
    allowedQualificationIds: string[];
    allowedQualifications: string[];
    allowAlreadyPlaced: boolean;
    requireVerifiedProfile: boolean;
    minExperienceYears: number;
    requiredTechnology?: string | null;
  };
  requiredSkills: Array<{
    skillId: SkillEntity | string;
    mandatory: boolean;
    minProficiency?: ProficiencyLevel;
  }>;
  createdAt: string;
}

export interface DriveEntity {
  _id: string;
  collegeId: string;
  driveCode: string;
  title: string;
  jobId: { _id: string; title: string; jobCode: string; status: JobStatus } | string;
  companyId: { _id: string; name: string; companyCode: string } | string;
  driveType: DriveType;
  startDate: string;
  endDate: string;
  venueOrLink?: string;
  status: DriveStatus;
}

export interface ApplicationEntity {
  _id: string;
  collegeId: string;
  applicationCode: string;
  jobId: { _id: string; jobCode: string; title: string; status: JobStatus; location: string } | string;
  driveId?: string | null;
  candidateId: {
    _id: string;
    candidateCode: string;
    fullName: string;
    email: string;
    branch?: string;
    cgpa?: number | null;
    passingYear: number;
  } | string;
  companyId: { _id: string; name: string; companyCode: string } | string;
  status: ApplicationStage;
  eligibilitySnapshot: EligibilityResult;
  appliedAt: string;
  stageHistory: Array<{
    fromStatus: ApplicationStage | null;
    toStatus: ApplicationStage;
    remarks?: string;
    changedBy: string;
    changedAt: string;
  }>;
}

export interface InterviewEntity {
  _id: string;
  applicationId: string;
  jobId: { _id: string; title: string; jobCode: string } | string;
  candidateId: { _id: string; fullName: string; email: string; candidateCode: string } | string;
  roundNumber: number;
  roundType: InterviewRoundType;
  scheduledAt: string;
  mode: InterviewMode;
  meetingOrLocation?: string;
  interviewerName?: string;
  feedback?: string;
  score?: number | null;
  result: InterviewResult;
}

export interface OfferEntity {
  _id: string;
  offerCode: string;
  applicationId: string;
  jobId: { _id: string; title: string; jobCode: string } | string;
  companyId: { _id: string; name: string; companyCode: string } | string;
  candidateId: { _id: string; fullName: string; email: string; candidateCode: string; branch?: string } | string;
  roleTitle: string;
  ctc: number;
  stipend?: number | null;
  joiningDate?: string;
  offerLetterUrl?: string;
  status: OfferStatus;
  joiningStatus: JoiningStatus;
  remarks?: string;
  createdAt: string;
}

export interface NotificationEntity {
  _id: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
}

export interface DashboardSummaryResponse {
  summary: {
    totalCandidates: number;
    verifiedCandidates: number;
    placedCandidates: number;
    placementRate: number;
    activeCompanies: number;
    openJobs: number;
    totalApplications: number;
    totalOffers: number;
    acceptedOffers: number;
    highestCtc: number;
    averageCtc: number;
    medianCtc: number;
  };
  branchBreakdown: Array<{ branch: string; total: number; placed: number }>;
  companyBreakdown: Array<{ companyName: string; offers: number; avgCtc: number }>;
  stageFunnel: Array<{ stage: string; count: number }>;
}

export interface ReportTableResponse {
  reportId: ReportId;
  columns: string[];
  rows: Array<Array<string | number | boolean | null>>;
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}
