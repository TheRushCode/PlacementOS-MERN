# Legacy Feature Parity Map (`A:\PlacementOS` -> `A:\PlacementOS-MERN`)

This document maps every verified and pending feature, data entity, business rule, permission policy, API endpoint, report, and edge case from `A:\PlacementOS` (Core + Pro) to **PlacementOS-MERN**, plus the multi-tenant SaaS enhancements.

---

## 1. Core & Pro Entity Inventory

| Legacy Table (`A:\PlacementOS`) | MERN Collection (`PlacementOS-MERN`) | Key Fields & Constraints | Multi-Tenant & SaaS Enhancements |
| --- | --- | --- | --- |
| `roles` + `users` | `User` | `username`, `email` (unique per tenant/global), `passwordHash` (bcrypt), `fullName`, `role`, `status` (`ACTIVE`/`INACTIVE`), `lastLoginAt`, `collegeId` | 6 RBAC roles: `SUPER_ADMIN`, `COLLEGE_ADMIN`, `PLACEMENT_OFFICER`, `DEPARTMENT_STAFF`, `RECRUITER`, `STUDENT`; email OTP verification, password reset, JWT + HTTP-only refresh token |
| *(New)* | `College` | `code`, `name`, `university`, `domain`, `departments[]`, `courses[]`, `batches[]`, `placementPolicy`, `status` | Multi-tenant root (`collegeId` scoping across all tenant-owned collections) |
| `candidates` | `Candidate` | `collegeId`, `userId` (optional link for self-service), `candidateCode` (unique per college), `fullName`, `email` (unique), `mobile` (unique), `dateOfBirth`, `gender`, `qualification`, `department`, `course`, `passingYear`, `percentage`, `cgpa` (0-10), `backlogCount`, `historyBacklogCount`, `experienceYears`, `primaryTechnology`, `currentLocation`, `preferredLocation`, `profileStatus` (`ACTIVE`/`INACTIVE`), `verificationStatus` (`PENDING`/`VERIFIED`/`REJECTED`), `placementStatus` (`NOT_PLACED`/`PLACED`), `resumeUrl`, `documents[]` | Bulk CSV/Excel import, Cloudinary resume/document uploads, student self-service portal |
| `skills` | `Skill` | `collegeId` (or global), `skillName` (unique), `category`, `isActive` | Shared + tenant-scoped skill catalog |
| `candidate_skills` | `CandidateSkill` (embedded or ref) | `candidateId`, `skillId`, `proficiencyLevel` (`BASIC`/`INTERMEDIATE`/`ADVANCED`), `yearsExperience`, `isPrimary`; unique `(candidateId, skillId)` | Embedded/indexed on Candidate or dedicated collection with unique `(candidateId, skillId)` |
| `qualifications` (V3) | `Qualification` | `collegeId`, `name` (unique per college), `isActive` | Managed catalog for candidate & job criteria |
| `companies` | `Company` | `collegeId`, `companyCode`, `companyName`, `industry`, `website`, `location`, `companyType`, `hrContacts[]` (`name`, `email`, `mobile`, `designation`, `isPrimary`), `status` (`ACTIVE`/`INACTIVE`) | Multiple HR contacts per company + recruitment history view |
| `jobs` | `Job` | `collegeId`, `jobCode`, `companyId`, `jobTitle`, `employmentType`, `location`, `openings`, `minPackageLpa`, `maxPackageLpa`, `minPercentage`, `minCgpa`, `minPassingYear`, `maxPassingYear`, `maxBacklogs`, `experienceMinYears`, `qualificationRule`, `acceptedBranches[]`, `requiredTechnology`, `postedDate`, `applicationDeadline`, `status` (`DRAFT`/`OPEN`/`CLOSED`/`CANCELLED`/`ARCHIVED`), `createdBy` | Draft -> Published/Open freezes criteria & skill requirements; `minCgpa` & `acceptedBranches` added alongside `minPercentage` |
| `job_skills` | `JobSkill` (embedded on `Job`) | `skillId`, `minimumLevel` (`BASIC`/`INTERMEDIATE`/`ADVANCED`), `mandatoryFlag`; unique `(jobId, skillId)` | Managed while job is `DRAFT`; frozen on `OPEN` |
| *(New)* | `PlacementDrive` | `collegeId`, `driveCode`, `title`, `companyId`, `jobIds[]`, `driveType` (`ON_CAMPUS`/`OFF_CAMPUS`/`VIRTUAL`), `startDate`, `endDate`, `venueOrLink`, `status` | Groups jobs into campus/virtual/off-campus drives |
| `applications` | `Application` | `collegeId`, `applicationCode`, `candidateId`, `jobId`, `driveId` (optional), `appliedAt`, `eligibilityStatus` (`PENDING`/`ELIGIBLE`/`INELIGIBLE`), `eligibilityReason`, `applicationStatus` (`APPLIED`/`ELIGIBILITY_VERIFIED`/`SHORTLISTED`/`INTERVIEW_SCHEDULED`/`INTERVIEWED`/`SELECTED`/`OFFERED`/`JOINED`/`REJECTED`/`WITHDRAWN`), `source`, `assignedRecruiterId` | Unique `(candidateId, jobId)` index prevents concurrent duplicates |
| `application_history` | `ApplicationHistory` | `collegeId`, `applicationId`, `oldStatus`, `newStatus`, `remarks`, `changedBy`, `changedAt` | Immutable transition log written in same transaction as status changes |
| `interview_rounds` | `InterviewRound` | `collegeId`, `applicationId`, `roundNumber`, `roundType` (`APTITUDE`/`TECHNICAL`/`HR`/`GROUP_DISCUSSION`/`MANAGERIAL`), `scheduledDate`, `scheduledTime`, `mode` (`ONLINE`/`OFFLINE`/`PHONE`), `interviewerName`, `meetingOrLocation`, `status` (`SCHEDULED`/`RESCHEDULED`/`COMPLETED`/`CANCELLED`/`NO_SHOW`) | Unique `(applicationId, roundNumber)` |
| `interview_feedback` | `InterviewFeedback` | `collegeId`, `interviewId` (unique), `technicalRating` (1-5 or null), `communicationRating` (1-5 or null), `problemSolvingRating` (1-5 or null), `overallRating` (1-5 or null), `recommendation` (`SELECT`/`HOLD`/`REJECT`/`NEXT_ROUND`), `remarks`, `submittedBy`, `submittedAt` | Committed atomically with interview completion & application transition to `INTERVIEWED` |
| `offers` | `Offer` | `collegeId`, `offerCode`, `applicationId` (unique), `designation`, `offeredPackageLpa`, `offerDate`, `expectedJoiningDate`, `offerLetterUrl`, `offerStatus` (`OFFERED`/`ACCEPTED`/`DECLINED`/`REVOKED`), `remarks` | Unique per application; `expectedJoiningDate >= offerDate` |
| `placements` | `Placement` | `collegeId`, `candidateId`, `companyId`, `jobId`, `offerId` (unique), `designation`, `finalPackageLpa`, `expectedJoiningDate`, `actualJoiningDate`, `joiningStatus` (`PENDING`/`JOINED`/`NO_SHOW`), `placementStatus` (`ACTIVE`/`INACTIVE`) | Joining requires `ACCEPTED` offer and `actualJoiningDate` between `offerDate` and today |
| `activity_logs` | `AuditLog` | `collegeId`, `userId`, `moduleName`, `actionName`, `entityType`, `entityId`, `details`, `ipAddress`, `createdAt` | Paginated audit trail for candidates, jobs, applications, and admin actions |
| *(Pending in Pro)* | `Notification` | `collegeId`, `userId`, `title`, `message`, `type`, `isRead`, `channel` (`IN_APP`/`EMAIL`), `createdAt` | In-app notifications + Brevo transactional email |

---

## 2. Business Rules & Eligibility Engine Parity

### Eligibility Engine (`EligibilityEngine.java` -> `eligibility.service.ts`)
Must evaluate all rules and return `{ eligible: boolean, passed: string[], failed: string[], evaluatedAt: Date }`:
1. **Candidate active**: `candidate.profileStatus === 'ACTIVE'`
2. **Job & company active**: `job.status === 'OPEN'` and `company.status === 'ACTIVE'`
3. **Application window (UTC)**: `todayUTC >= job.postedDate` and `todayUTC <= job.applicationDeadline`
4. **Qualification**: `job.qualificationRule` empty OR case-insensitive match against `candidate.qualification`
5. **Verified percentage cutoff**: if `job.minPercentage != null`, `candidate.percentage != null && candidate.percentage >= job.minPercentage` (NO inferred conversion from CGPA!)
6. **CGPA cutoff (enhancement)**: if `job.minCgpa != null`, `candidate.cgpa != null && candidate.cgpa >= job.minCgpa`
7. **Passing year range**: `(job.minPassingYear == null || candidate.passingYear >= job.minPassingYear)` AND `(job.maxPassingYear == null || candidate.passingYear <= job.maxPassingYear)`
8. **Backlog limit**: `candidate.backlogCount <= job.maxBacklogs`
9. **Required technology**: `job.requiredTechnology == null` OR case-insensitive match with `candidate.primaryTechnology`
10. **Minimum experience**: `candidate.experienceYears >= job.experienceMinYears`
11. **Mandatory skills & proficiency**: For every mandatory skill on the job, candidate must possess the skill with `proficiencyLevel >= minimumLevel` (`BASIC < INTERMEDIATE < ADVANCED`)
12. **No duplicate application**: Candidate has no existing application for the job

### Workflow & State Machine Rules
- **Job lifecycle**: New jobs start as `DRAFT`. Publishing (`OPEN`) requires an `ACTIVE` company and `applicationDeadline >= todayUTC`. Once `OPEN`, criteria and skill requirements are frozen. Jobs can be `CLOSED`, `CANCELLED`, or `ARCHIVED`.
- **Application admission**: Only eligible candidates enter the pipeline (`APPLIED` / `ELIGIBILITY_VERIFIED`). Unique `(candidateId, jobId)` handles concurrent requests (`409 Conflict`).
- **Decisions**: `SHORTLISTED`, `REJECTED`, `WITHDRAWN` validated against current stage and actor permissions. Recruiters can act on unassigned applications or applications assigned to them.
- **Interviews**: Round numbers are unique per application. Completing an interview with feedback atomically updates round to `COMPLETED`, saves feedback (ratings 1-5 or `null`), and transitions application to `INTERVIEWED`. Another round can be scheduled after `INTERVIEWED`.
- **Selection**: Requires a completed interview whose latest feedback recommends `SELECT` (or `SELECTED`).
- **Offer & Joining**:
  - Offer creation atomically transitions application to `OFFERED`.
  - Offer response records `ACCEPTED` or `DECLINED`.
  - Joining confirmation requires an `ACCEPTED` offer and `actualJoiningDate` not in the future and `>= offerDate`. Atomically creates `Placement`, updates candidate `placementStatus = 'PLACED'`, updates application `applicationStatus = 'JOINED'`, and appends `ApplicationHistory`.

---

## 3. Ten Standard Reports & Exports

All 10 reports from `StaffReport.java` / `PRO_API.md` must be supported with preview pagination (`page`, `size <= 100`) and export (`format=csv` with formula-injection neutralization, `format=xlsx`, `format=pdf`, max 25,000 rows, `Cache-Control: no-store`):
1. `TECHNOLOGY_CANDIDATES`
2. `COMPANY_OPEN_JOBS`
3. `APPLICATION_STATUS`
4. `FUNNEL`
5. `COMPANY_PLACEMENTS`
6. `TECHNOLOGY_PLACEMENTS`
7. `RECRUITER_PERFORMANCE`
8. `PENDING_INTERVIEWS`
9. `OFFER_CONVERSION`
10. `JOB_AGING`

Common filters: `from`, `to` (`YYYY-MM-DD`), `company`, `technology`, `recruiter`, `passingYear`, `qualification`.

---

## 4. Pending Features in Legacy Pro (Now Full First-Class Modules in MERN)
- Multi-tenancy (`SUPER_ADMIN` + `collegeId` isolation + College/Department/Course/Batch setup)
- `STUDENT` self-service portal (profile, resume upload, browse eligible jobs, apply, track applications, respond to offers)
- `RECRUITER` / Company portal (manage company jobs, view applicants, shortlist, schedule interviews, submit feedback)
- `DEPARTMENT_STAFF` role (department-level candidate verification & tracking)
- Brevo transactional email + OTP verification & password reset
- Cloudinary resume & document upload
- In-app + email notifications
- Placement Drives (On-campus, Off-campus, Virtual)
- Bulk CSV/Excel candidate import
- Optional, feature-flagged AI modules (`ENABLE_AI_FEATURES=false` by default)
