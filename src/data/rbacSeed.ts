import type {
  DestinationSubmission,
  GovtAdminRequest,
  ReviewSubmission,
  RoleCategoryMeta,
  UserAccount,
} from '../types/rbac';

export const ROLE_CATEGORIES: RoleCategoryMeta[] = [
  {
    id: 'student',
    title: 'Students / Learners',
    shortLabel: 'Student',
    summary:
      'Explore India’s cultural history through quizzes, field flashcards, and guided study tracks. Verify your school or college for student perks.',
    levels: 'Basic Student · Verified Student',
    ctaLabel: 'Get Started',
    requirementHint: 'Email OTP only · No Aadhaar or passport needed',
  },
  {
    id: 'traveller',
    title: 'Travellers / Visitors',
    shortLabel: 'Traveller',
    summary:
      'Browse hidden places, interactive maps, and safety guides immediately—or verify your visitor status to leave trusted field reviews.',
    levels: 'General Visitor · Verified Visitor',
    ctaLabel: 'Explore & Continue',
    requirementHint: 'Browse free · Identity check only for Verified badge',
  },
  {
    id: 'contributor',
    title: 'Destination Contributors',
    shortLabel: 'Contributor',
    summary:
      'Document lesser-known landmarks with GPS coordinates, original photography, cultural history, and cited sources for community review.',
    levels: 'Verified Contributor (Auto-Unlocked)',
    ctaLabel: 'Become a Contributor',
    requirementHint: 'Email, phone, identity & simulated face auth · Places moderated',
  },
  {
    id: 'reviewer',
    title: 'Reviewers / Verifiers',
    shortLabel: 'Reviewer',
    summary:
      'Share on-ground updates, verify site conditions, and submit visit-evidenced reviews that help travellers plan safer journeys.',
    levels: 'Basic Reviewer · Verified Reviewer',
    ctaLabel: 'Continue as Reviewer',
    requirementHint: 'Verified email & phone · Visit evidence for Verified tier',
  },
  {
    id: 'admin',
    title: 'Admins / Moderators',
    shortLabel: 'Admin',
    summary:
      'Protected workspace for platform owners and approved government tourism officers overseeing submissions, safety, and role integrity.',
    levels: 'Super Admin · Approved Govt Admin',
    ctaLabel: 'Protected Access',
    requirementHint: 'Authorization & Super Admin approval required',
  },
];

export const DEMO_ACCOUNTS: Record<'explorer' | 'super_admin', UserAccount> = {
  explorer: {
    id: 'user-demo-explorer',
    name: 'Aarav Sharma',
    email: 'aarav.sharma@example.edu',
    age: 21,
    phone: '+91 98480 00112',
    roles: {
      student: 'basic',
      traveller: 'general',
      contributor: false,
      reviewer: 'none',
      admin: 'none',
    },
    verifications: {
      emailVerified: true,
      emailVerifiedAt: '24 Dec 2026',
      phoneVerified: false,
      studentInstitutionalVerified: false,
      identityVerified: false,
      faceAuthVerified: false,
      visitEvidenceCount: 0,
    },
    createdAt: '24 Dec 2026',
    isDemo: true,
  },
  super_admin: {
    id: 'user-super-admin',
    name: 'Chinmayi Varma',
    email: 'owner@bharathyathra.org',
    phone: '+91 98480 00999',
    roles: {
      student: 'verified',
      traveller: 'verified',
      contributor: true,
      reviewer: 'verified',
      admin: 'super_admin',
    },
    verifications: {
      emailVerified: true,
      emailVerifiedAt: '01 Dec 2026',
      phoneVerified: true,
      phoneVerifiedAt: '01 Dec 2026',
      studentInstitutionalVerified: true,
      studentInstitution: 'Bharat Yathra Editorial Board',
      identityVerified: true,
      identityMethod: 'aadhaar_face_sim',
      identityRef: 'SIM-UID-OWN01',
      identityVerifiedAt: '01 Dec 2026',
      faceAuthVerified: true,
      faceAuthRef: 'SIM-FAC-OWN01',
      faceAuthVerifiedAt: '01 Dec 2026',
      visitEvidenceCount: 12,
    },
    createdAt: '01 Dec 2026',
    isDemo: true,
  },
};

export const INITIAL_SUBMISSIONS: DestinationSubmission[] = [
  {
    id: 'sub-belum-caves',
    name: 'Belum Karst Caves',
    state: 'Andhra Pradesh',
    region: 'South',
    category: 'Natural Wonders',
    era: 'Prehistoric Geological Formation',
    description:
      'Second-largest subterranean limestone cave system on the Indian subcontinent, featuring stalactite chambers carved over millennia by underground streams.',
    historicalContext:
      'Archaeological vessel fragments discovered inside the main chambers indicate Buddhist monks used the cooler inner passages for meditation centuries ago.',
    lat: 15.1024,
    lon: 78.1112,
    bestSeason: 'October – February',
    nearestTransit: 'Tadipatri Railway (30 km)',
    photoLabel: 'Main stalactite passage & Patalaganga sinkhole (4 originals)',
    photoCount: 4,
    references: 'Geological Survey of India — Karst Heritage Bulletin; AP Tourism Archive',
    safetyNotes: 'Guided concrete walkways with ventilation shafts; stay hydrated in lower passages.',
    submittedById: 'user-contrib-1',
    submittedByName: 'Nandini Rao',
    submittedAt: '25 Dec 2026',
    status: 'Pending Review',
  },
  {
    id: 'sub-ranakpur-baori',
    name: 'Toorji Ka Jhalra Stepwell',
    state: 'Rajasthan',
    region: 'North',
    category: 'Stepwells & Architecture',
    era: '1740s CE',
    description:
      'Intricately carved red sandstone stepwell restored by local civic stewards in the heart of Jodhpur’s old city lanes.',
    historicalContext:
      'Commissioned in the 1740s by Rani Toorji of Marwar, showcasing rose-red sandstone craftsmanship with dancing elephants and medieval water channels.',
    lat: 26.2981,
    lon: 73.0226,
    bestSeason: 'November – February',
    nearestTransit: 'Jodhpur Junction (2.8 km)',
    photoLabel: 'Morning oblique geometry of west stairwell (3 originals)',
    photoCount: 3,
    references: 'Marwar Civic Water Archive; INTACH Rajasthan Field Report',
    safetyNotes: 'Narrow upper steps have low stone ledges; daylight hours recommended.',
    submittedById: 'user-contrib-2',
    submittedByName: 'Raghavendra Singh',
    submittedAt: '22 Dec 2026',
    status: 'Changes Requested',
    moderatorNote: 'Please attach one higher-resolution source citation confirming restoration year before publication.',
    moderatedBy: 'Super Admin',
  },
  {
    id: 'sub-gandikota-pub',
    name: 'Gandikota Gorge & Fort',
    state: 'Andhra Pradesh',
    region: 'South',
    category: 'Natural Wonders',
    era: '13th–17th Century',
    description:
      'Red sandstone cliffs carve a sweeping canyon along the Pennar River, crowned by the fortified stone ramparts of the Pemmasani Nayakas.',
    historicalContext: 'Layered Deccan military architecture overlooking the Pennar gorge bend.',
    lat: 14.8152,
    lon: 78.2856,
    bestSeason: 'October – February',
    nearestTransit: 'Muddanuru Railway (26 km)',
    photoLabel: 'Pennar River gorge rim panorama (5 originals)',
    photoCount: 5,
    references: 'ASI Kadapa District Inventory',
    safetyNotes: 'Unguarded cliff rim; visit during daylight.',
    submittedById: 'user-super-admin',
    submittedByName: 'Ananya Reddy',
    submittedAt: '10 Dec 2026',
    status: 'Approved',
    moderatedBy: 'Super Admin',
    publishedDestinationId: 'gandikota-gorge',
  },
];

export const INITIAL_REVIEWS: ReviewSubmission[] = [
  {
    id: 'rev-1',
    destinationId: 'chand-baori',
    destinationName: 'Chand Baori Stepwell',
    authorId: 'user-rev-1',
    authorName: 'Meera Kulkarni',
    tier: 'verified',
    rating: 5,
    visitDate: '18 Dec 2026',
    comment:
      'Remarkable acoustic stillness when entering at 8 AM sharp. Upper galleries are clean and well staffed.',
    evidenceSummary: 'Geotagged courtyard photograph (18 Dec 2026) & ASI entry ticket stub reference.',
    photoCount: 3,
    status: 'Approved',
    createdAt: '19 Dec 2026',
  },
  {
    id: 'rev-2',
    destinationId: 'lonar-crater',
    destinationName: 'Lonar Crater Lake',
    authorId: 'user-rev-2',
    authorName: 'Siddharth Joshi',
    tier: 'verified',
    rating: 4,
    visitDate: '23 Dec 2026',
    comment:
      'Descent past Gomukh spring offers amazing birdlife, though the final 200 m gravel bend gets slippery after morning dew.',
    evidenceSummary: 'Forest Dept register receipt ref & rim timestamp photo.',
    photoCount: 2,
    status: 'Pending Review',
    createdAt: '24 Dec 2026',
  },
  {
    id: 'rev-3',
    destinationId: 'dhanushkodi',
    destinationName: 'Dhanushkodi Ruins',
    authorId: 'user-rev-3',
    authorName: 'Harsha Vardhan',
    tier: 'basic',
    rating: 5,
    visitDate: '21 Dec 2026',
    comment:
      'Go before 8 AM to experience the quiet sandbar. Police close the final approach cleanly by 5 PM.',
    photoCount: 1,
    status: 'Pending Review',
    createdAt: '22 Dec 2026',
  },
];

export const INITIAL_GOVT_REQUESTS: GovtAdminRequest[] = [
  {
    id: 'gov-req-1',
    userId: 'user-gov-1',
    applicantName: 'Dr. Kavitha Subramanian',
    officialEmail: 'k.subramanian@tourism.tn.gov.in',
    department: 'Tamil Nadu Heritage & Coastal Cell',
    designation: 'Regional Heritage Officer',
    jurisdiction: 'Ramanathapuram & Coastal Tamil Nadu',
    status: 'Pending Approval',
    requestedAt: '24 Dec 2026',
  },
  {
    id: 'gov-req-2',
    userId: 'user-gov-2',
    applicantName: 'Prakash Deshpande',
    officialEmail: 'p.deshpande@maharashtratourism.gov.in',
    department: 'Maharashtra Geo-Heritage Directorate',
    designation: 'District Tourism Liaison',
    jurisdiction: 'Buldhana / Lonar Zone',
    status: 'Approved',
    requestedAt: '14 Dec 2026',
    reviewedBy: 'Chinmayi Varma',
    reviewedAt: '15 Dec 2026',
  },
];

export function getUnlockedRoleList(user: UserAccount): Array<{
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
      badge: user.roles.student === 'verified' ? 'Verified Student' : 'Basic Student',
    });
  }
  list.push({
    id: 'traveller',
    label: 'Traveller Dashboard',
    badge: user.roles.traveller === 'verified' ? 'Verified Visitor' : 'General Visitor',
  });
  if (user.roles.contributor) {
    list.push({
      id: 'contributor',
      label: 'Contributor Dashboard',
      badge: 'Verified Contributor',
    });
  }
  if (user.roles.reviewer !== 'none') {
    list.push({
      id: 'reviewer',
      label: 'Reviewer Dashboard',
      badge: user.roles.reviewer === 'verified' ? 'Verified Reviewer' : 'Basic Reviewer',
    });
  }
  if (user.roles.admin === 'super_admin' || user.roles.admin === 'govt_admin') {
    list.push({
      id: 'admin',
      label: 'Admin Dashboard',
      badge:
        user.roles.admin === 'super_admin'
          ? 'Super Admin'
          : 'Govt / Tourism Admin',
    });
  }
  return list;
}
