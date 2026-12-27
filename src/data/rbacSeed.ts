import type {
  DestinationSubmission,
  GovtAdminRequest,
  ReviewSubmission,
  RoleCategoryMeta,
  UserAccount,
} from '../types/rbac';

/**
 * Fixed, clearly labelled demo-only Super Admin sandbox identity.
 * Used exclusively to demonstrate moderation workflows in this frontend prototype.
 * It is NOT real authentication and confers zero backend privilege.
 */
export const DEMO_SANDBOX_ADMIN: UserAccount = {
  id: 'demo-sandbox-super-admin',
  name: 'Demo Moderator (Sandbox Only)',
  email: 'demo-sandbox@local.invalid',
  roles: {
    student: 'none',
    traveller: 'general',
    contributor: false,
    reviewer: 'none',
    admin: 'super_admin',
  },
  verifications: {
    emailVerified: false,
    phoneVerified: false,
    studentInstitutionalVerified: false,
    identityVerified: false,
    faceAuthVerified: false,
    visitEvidenceCount: 0,
  },
  createdAt: 'Local Sandbox',
  isDemo: true,
};

export const ROLE_CATEGORIES: RoleCategoryMeta[] = [
  {
    id: 'student',
    title: 'Students / Learners',
    shortLabel: 'Student',
    summary:
      'Explore India’s cultural history through quizzes, field flashcards, and guided study tracks. Verify your school or college for student perks.',
    levels: 'Basic Student · Verified Student',
    ctaLabel: 'Get Started',
    requirementHint: 'Simulated email check · No Aadhaar or passport needed',
  },
  {
    id: 'traveller',
    title: 'Travellers / Visitors',
    shortLabel: 'Traveller',
    summary:
      'Browse sample destinations, maps, and safety status notes immediately—or complete simulated identity verification for Verified Visitor status.',
    levels: 'General Visitor · Verified Visitor',
    ctaLabel: 'Explore & Continue',
    requirementHint: 'Browse free · Visit evidence required for verified reviews',
  },
  {
    id: 'contributor',
    title: 'Destination Contributors',
    shortLabel: 'Contributor',
    summary:
      'Document lesser-known landmarks with state, district, GPS coordinates, original photography details, historical notes, and cited sources.',
    levels: 'Verified Contributor (Auto-Unlocked)',
    ctaLabel: 'Become a Contributor',
    requirementHint: 'Contact + simulated identity check · Submissions moderated',
  },
  {
    id: 'reviewer',
    title: 'Reviewers / Verifiers',
    shortLabel: 'Reviewer',
    summary:
      'Share grounded field notes and visit-evidenced reviews. All submissions remain subject to moderation regardless of identity status.',
    levels: 'Basic Reviewer · Verified Reviewer',
    ctaLabel: 'Continue as Reviewer',
    requirementHint: 'Contact check · Visit evidence for Verified tier',
  },
  {
    id: 'admin',
    title: 'Admins / Moderators',
    shortLabel: 'Admin',
    summary:
      'Protected workspace for the project owner and Super Admin-approved government tourism officers managing moderation and role requests.',
    levels: 'Demo Moderator Sandbox · Approved Govt Admin',
    ctaLabel: 'Protected Access',
    requirementHint: 'Demo sandbox only · Real admin requires trusted backend',
  },
];

export const INITIAL_SUBMISSIONS: DestinationSubmission[] = [
  {
    id: 'sub-belum-caves',
    name: 'Belum Karst Caves',
    state: 'Andhra Pradesh',
    district: 'Nandyal',
    region: 'South',
    category: 'Natural Wonders',
    era: 'Prehistoric Geological Formation',
    description:
      'Extensive subterranean limestone cave system featuring stalactite chambers formed by ancient underground water channels.',
    historicalContext:
      'Archaeological findings suggest historical monastic use of cooler cave passages.',
    lat: 15.1024,
    lon: 78.1112,
    bestSeason: 'October – February',
    nearestTransit: 'Tadipatri Railway (verify locally)',
    photoLabel: 'Main stalactite passage sample metadata (not yet authenticated)',
    photoCount: 4,
    references: 'Geological Survey of India reference bulletin (verify edition)',
    safetyNotes: 'Verify guided walkway hours and ventilation locally before visiting.',
    submittedById: 'sample-contrib-1',
    submittedByName: 'Sample Contributor (Demo)',
    submittedAt: 'Demo entry',
    status: 'Pending Review',
    mediaAuthenticated: false,
    history: [
      {
        id: 'h-belum-1',
        status: 'Pending Review',
        note: 'Initial sample submission queued for moderation.',
        actor: 'Sample Contributor (Demo)',
        timestamp: 'Demo entry',
      },
    ],
  },
  {
    id: 'sub-toorji-baori',
    name: 'Toorji Ka Jhalra Stepwell',
    state: 'Rajasthan',
    district: 'Jodhpur',
    region: 'North',
    category: 'Stepwells & Architecture',
    era: '1740s CE (approx.)',
    description:
      'Carved red sandstone stepwell located in Jodhpur’s old city lanes, highlighting traditional Marwar water-harvesting architecture.',
    historicalContext:
      'Historically attributed to 18th-century Marwar royal patronage.',
    lat: 26.2981,
    lon: 73.0226,
    bestSeason: 'November – February',
    nearestTransit: 'Jodhpur Junction (verify locally)',
    photoLabel: 'West stairwell sample metadata (not yet authenticated)',
    photoCount: 3,
    references: 'Marwar civic water archive (incomplete citation)',
    safetyNotes: 'Narrow upper steps have low stone ledges; daylight hours recommended.',
    submittedById: 'sample-contrib-2',
    submittedByName: 'Sample Contributor (Demo)',
    submittedAt: 'Demo entry',
    status: 'Changes Requested',
    moderatorNote: 'Add a verifiable archival citation confirming restoration dates before approval.',
    moderatedBy: 'Sample Moderator',
    mediaAuthenticated: false,
    history: [
      {
        id: 'h-toorji-1',
        status: 'Pending Review',
        note: 'Initial submission received.',
        actor: 'Sample Contributor (Demo)',
        timestamp: 'Demo entry',
      },
      {
        id: 'h-toorji-2',
        status: 'Changes Requested',
        note: 'Add a verifiable archival citation confirming restoration dates before approval.',
        actor: 'Sample Moderator',
        timestamp: 'Demo entry',
      },
    ],
  },
];

export const INITIAL_REVIEWS: ReviewSubmission[] = [
  {
    id: 'rev-sample-1',
    destinationId: 'lonar-crater',
    destinationName: 'Lonar Crater Lake',
    authorId: 'sample-rev-1',
    authorName: 'Sample Reviewer (Demo)',
    tier: 'verified',
    rating: 4,
    visitDate: '2026-12-18',
    comment:
      'Sample review illustrating how visit-evidenced entries appear in the moderation ledger prior to publication.',
    evidenceSummary: 'Entry receipt reference (pending moderator verification)',
    evidenceStatus: 'submitted',
    evidenceAuthenticated: false,
    photoCount: 2,
    status: 'Pending Review',
    createdAt: 'Demo entry',
    history: [],
  },
  {
    id: 'rev-sample-2',
    destinationId: 'dhanushkodi',
    destinationName: 'Dhanushkodi Ruins',
    authorId: 'sample-rev-2',
    authorName: 'Sample Basic Reviewer (Demo)',
    tier: 'basic',
    rating: 5,
    visitDate: '2026-12-21',
    comment:
      'Sample basic review recommending morning arrivals and checking local coastal checkpoint hours.',
    evidenceStatus: 'none',
    evidenceAuthenticated: false,
    photoCount: 0,
    status: 'Pending Review',
    createdAt: 'Demo entry',
    history: [],
  },
];

export const INITIAL_GOVT_REQUESTS: GovtAdminRequest[] = [
  {
    id: 'gov-req-sample-1',
    userId: null,
    applicantName: 'Sample Tourism Officer Request',
    officialEmail: 'officer.example@tourism.gov.in',
    department: 'State Heritage Cell (Demo Request)',
    designation: 'Regional Officer (Sample)',
    jurisdiction: 'Andhra Pradesh',
    status: 'Pending Approval',
    requestedAt: 'Demo entry',
  },
];

export function getUnlockedRoleList(user: {
  roles: {
    student: 'none' | 'basic' | 'verified';
    traveller: 'general' | 'verified';
    contributor: boolean;
    reviewer: 'none' | 'basic' | 'verified';
    admin: 'none' | 'govt_pending' | 'govt_admin' | 'super_admin';
  };
}): Array<{
  id: 'student' | 'traveller' | 'contributor' | 'reviewer' | 'admin';
  label: string;
  badge: string;
}> {
  const list: Array<{
    id: 'student' | 'traveller' | 'contributor' | 'reviewer' | 'admin';
    label: string;
    badge: string;
  }> = [];

  if (user.roles.student !== 'none') {
    list.push({
      id: 'student',
      label: 'Student Dashboard',
      badge: user.roles.student === 'verified' ? 'Verified Student (Sim)' : 'Basic Student (Sim)',
    });
  }
  list.push({
    id: 'traveller',
    label: 'Traveller Dashboard',
    badge: user.roles.traveller === 'verified' ? 'Verified Visitor (Sim)' : 'General Visitor',
  });
  if (user.roles.contributor) {
    list.push({
      id: 'contributor',
      label: 'Contributor Dashboard',
      badge: 'Verified Contributor (Sim)',
    });
  }
  if (user.roles.reviewer !== 'none') {
    list.push({
      id: 'reviewer',
      label: 'Reviewer Dashboard',
      badge: user.roles.reviewer === 'verified' ? 'Verified Reviewer (Sim)' : 'Basic Reviewer (Sim)',
    });
  }
  if (user.roles.admin === 'super_admin' || user.roles.admin === 'govt_admin') {
    list.push({
      id: 'admin',
      label: 'Admin Dashboard',
      badge:
        user.roles.admin === 'super_admin'
          ? 'Super Admin (Prototype)'
          : 'Govt Admin (Approved)',
    });
  }
  return list;
}
