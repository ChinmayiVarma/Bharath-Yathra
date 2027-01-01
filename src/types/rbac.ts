import type { Category, Region } from '../types';

export type RoleCategory = 'student' | 'traveller' | 'contributor' | 'reviewer' | 'admin';

export type StudentTier = 'none' | 'basic' | 'verified';
export type TravellerTier = 'general' | 'verified';
export type ReviewerTier = 'none' | 'basic' | 'verified';
export type AdminTier = 'none' | 'govt_pending' | 'govt_admin' | 'super_admin';

export type SubmissionStatus =
  | 'Pending Review'
  | 'Approved'
  | 'Rejected'
  | 'Changes Requested';

export type VerificationFlowKind =
  | 'phone_otp'
  | 'student_institutional'
  | 'identity_visitor'
  | 'contributor_face_auth'
  | 'reviewer_verified'
  | 'govt_admin_request';

export interface VerificationRecords {
  // Never store raw Aadhaar numbers, passport images, or biometric templates in frontend state or storage.
  emailVerified: boolean;
  emailVerifiedAt?: string;
  demoOtpAcceptedAt?: string;
  phoneVerified: boolean;
  phoneVerifiedAt?: string;
  studentInstitutionalVerified: boolean;
  studentInstitution?: string;
  studentRef?: string;
  identityVerified: boolean;
  identityMethod?: 'aadhaar_face_sim' | 'passport_sim';
  identityRef?: string;
  identityVerifiedAt?: string;
  faceAuthVerified: boolean;
  faceAuthRef?: string;
  faceAuthVerifiedAt?: string;
  visitEvidenceCount: number;
}

export interface UserRoles {
  student: StudentTier;
  traveller: TravellerTier;
  contributor: boolean; // Auto-unlocked when simulated email + phone + identity + face auth succeed
  reviewer: ReviewerTier;
  admin: AdminTier;
}

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  age?: number;
  phone?: string;
  roles: UserRoles;
  verifications: VerificationRecords;
  createdAt: string;
  isDemo?: boolean;
  authProvider?: 'supabase' | 'local_prototype';
  demoSelectedRole?: 'traveller' | 'student' | 'contributor';
  govtDepartment?: string;
  govtJurisdiction?: string;
}

export interface SubmissionHistoryEntry {
  id: string;
  status: SubmissionStatus;
  note: string;
  actor: string;
  timestamp: string;
}

export interface DestinationSubmission {
  id: string;
  name: string;
  state: string;
  district: string;
  region: Region;
  category: Category;
  era: string;
  description: string;
  historicalContext: string;
  lat: number;
  lon: number;
  bestSeason: string;
  nearestTransit: string;
  photoLabel: string;
  photoCount: number;
  references: string;
  safetyNotes: string;
  submittedById: string;
  submittedByName: string;
  submittedAt: string;
  status: SubmissionStatus;
  moderatorNote?: string;
  moderatedBy?: string;
  publishedDestinationId?: string;
  mediaAuthenticated: false; // Uploaded photo metadata is never auto-authenticated
  history: SubmissionHistoryEntry[];
}

export type ReviewEvidenceStatus =
  | 'none'
  | 'submitted'
  | 'moderator_reviewed'
  | 'authenticated';

export interface ReviewModerationHistoryEntry {
  id: string;
  moderatorId: string;
  moderatorName: string;
  moderatorRole: 'super_admin' | 'govt_admin';
  previousStatus: SubmissionStatus;
  newStatus: SubmissionStatus;
  note: string;
  timestamp: string;
  destinationId: string;
}

export interface ReviewSubmission {
  id: string;
  destinationId: string;
  destinationName: string;
  authorId: string;
  authorName: string;
  tier: 'basic' | 'verified';
  rating: number;
  visitDate: string;
  comment: string;
  evidenceSummary?: string;
  evidenceStatus: ReviewEvidenceStatus;
  evidenceAuthenticated: false; // Visit evidence is never auto-authenticated in this prototype
  photoCount: number;
  status: SubmissionStatus;
  moderatorNote?: string;
  createdAt: string;
  updatedAt?: string;
  history: ReviewModerationHistoryEntry[];
}

export interface GovtAdminRequest {
  id: string;
  userId: string | null; // Bound to stable account ID only; never auto-grant by email alone
  applicantName: string;
  officialEmail: string;
  department: string;
  designation: string;
  jurisdiction: string;
  status: 'Pending Approval' | 'Approved' | 'Rejected' | 'Revoked';
  requestedAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
}

export type AppScreen =
  | 'home'
  | 'explore'
  | 'map'
  | 'safety'
  | 'learn'
  | 'dashboard';

export type CreditRewardKey =
  | 'quiz_pass'
  | 'contributor_kyc_bonus'
  | 'destination_submission'
  | 'destination_photo'
  | 'travel_review'
  | 'travel_tip'
  | 'safety_info'
  | 'info_correction';

export type CreditTxType =
  | 'quiz_reward'
  | 'contribution_reward'
  | 'kyc_bonus'
  | 'admin_reversal'
  | 'redemption';

export interface CreditRewardConfig {
  rewardKey: CreditRewardKey;
  label: string;
  credits: number;
  isActive: boolean;
}

export interface CreditWallet {
  userId: string;
  availableCredits: number;
  totalEarned: number;
  totalRedeemed: number;
  updatedAt: string;
}

export interface CreditTransaction {
  id: string;
  userId: string;
  amount: number;
  txType: CreditTxType;
  rewardKey: CreditRewardKey | null;
  description: string;
  referenceType: string | null;
  referenceId: string | null;
  actedBy: string | null;
  createdAt: string;
}

export interface QuizCreditClaim {
  id: string;
  quizKey: string;
  destinationId: number | null;
  scorePercent: number;
  creditsAwarded: number;
  createdAt: string;
}

export interface DbContributionSubmission {
  id: string;
  userId: string;
  authorRole: 'contributor' | 'traveller';
  contributionType: CreditRewardKey;
  title: string;
  state: string | null;
  destinationId: number | null;
  evidenceNotes: string | null;
  status: 'pending' | 'approved' | 'rejected';
  reviewedBy: string | null;
  reviewNote: string | null;
  reviewedAt: string | null;
  creditsAwarded: number;
  createdAt: string;
}

export interface ContributorKycStatus {
  status: 'not_started' | 'pending' | 'verified' | 'failed' | 'revoked';
  provider: string | null;
  providerReferenceId: string | null;
  verifiedAt: string | null;
  bonusAwarded: boolean;
}

export interface RoleCategoryMeta {
  id: RoleCategory;
  title: string;
  shortLabel: string;
  summary: string;
  levels: string;
  ctaLabel: string;
  requirementHint: string;
}
