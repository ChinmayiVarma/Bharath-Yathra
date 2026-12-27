/**
 * Verification Service Layer (Frontend Prototype Simulation ONLY)
 *
 * IMPORTANT:
 * - No real email OTP, SMS OTP, UIDAI Aadhaar, Passport, or institutional APIs are connected.
 * - Never claims real-world identity or contact ownership has been confirmed.
 * - Do NOT collect or store raw Aadhaar numbers, passport scans, or biometric data.
 * - All simulated flows require exact demo code match so invalid inputs are properly rejected.
 */

export interface VerificationResult {
  success: boolean;
  referenceId: string;
  message: string;
  completedAt: string;
  simulated: true;
}

export const DEMO_EMAIL_OTP = '482910';
export const DEMO_PHONE_OTP = '639204';

function makeSimulatedRef(prefix: string): string {
  const token = Math.random().toString(36).slice(2, 6).toUpperCase();
  const stamp = Date.now().toString(36).slice(-3).toUpperCase();
  return `SIM-${prefix}-${token}${stamp}`;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function hashPrototypePassword(password: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(`by-proto-v2:${password}`);
    const buffer = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(buffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Minimal deterministic fallback only if subtle crypto is unavailable in legacy context
  let hash = 2166136261;
  const input = `by-proto-v2:${password}`;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fb-${(hash >>> 0).toString(16)}`;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function isValidPhone(phone: string): boolean {
  const digits = phone.replace(/[^\d]/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

/**
 * Future backend endpoint: POST /api/auth/email-otp/verify
 */
export async function simulateEmailOtpVerification(
  email: string,
  otp: string,
): Promise<VerificationResult> {
  await delay(500);
  if (!isValidEmail(email)) {
    return {
      success: false,
      referenceId: '',
      message: 'Please enter a valid email address.',
      completedAt: '',
      simulated: true,
    };
  }
  if (otp.trim() !== DEMO_EMAIL_OTP) {
    return {
      success: false,
      referenceId: '',
      message: `Invalid verification code. In prototype simulation, enter ${DEMO_EMAIL_OTP}.`,
      completedAt: '',
      simulated: true,
    };
  }
  return {
    success: true,
    referenceId: makeSimulatedRef('EML'),
    message: `Simulated email check passed for ${email.trim()} (real email OTP is not yet connected).`,
    completedAt: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
    simulated: true,
  };
}

/**
 * Future backend endpoint: POST /api/auth/phone-otp/verify
 */
export async function simulatePhoneOtpVerification(
  phone: string,
  otp: string,
): Promise<VerificationResult> {
  await delay(500);
  if (!isValidPhone(phone)) {
    return {
      success: false,
      referenceId: '',
      message: 'Enter a valid phone number (10–15 digits).',
      completedAt: '',
      simulated: true,
    };
  }
  if (otp.trim() !== DEMO_PHONE_OTP) {
    return {
      success: false,
      referenceId: '',
      message: `Invalid SMS verification code. In prototype simulation, enter ${DEMO_PHONE_OTP}.`,
      completedAt: '',
      simulated: true,
    };
  }
  return {
    success: true,
    referenceId: makeSimulatedRef('PHN'),
    message: `Simulated phone check passed for ${phone.trim()} (real SMS OTP is not yet connected).`,
    completedAt: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
    simulated: true,
  };
}

/**
 * Future backend endpoint: POST /api/verify/student-institution
 * Student verification never requires Aadhaar or Passport.
 */
export async function simulateStudentVerification(
  institutionName: string,
  institutionalEmailOrId: string,
): Promise<VerificationResult> {
  await delay(650);
  if (institutionName.trim().length < 3) {
    return {
      success: false,
      referenceId: '',
      message: 'Enter the full name of your school, college, or university.',
      completedAt: '',
      simulated: true,
    };
  }
  if (institutionalEmailOrId.trim().length < 4) {
    return {
      success: false,
      referenceId: '',
      message: 'Enter your institutional email address or student ID reference.',
      completedAt: '',
      simulated: true,
    };
  }
  return {
    success: true,
    referenceId: makeSimulatedRef('STU'),
    message: `Simulated institutional check passed for ${institutionName.trim()}. Real institutional verification is planned for backend integration.`,
    completedAt: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
    simulated: true,
  };
}

/**
 * Future backend endpoint: POST /api/verify/identity/initiate
 * Production flow requires an authorized UIDAI verification partner (for eligible Indian residents)
 * or authorized passport KYC provider (for foreign visitors).
 */
export async function simulateIdentityVerification(
  method: 'aadhaar_face_sim' | 'passport_sim',
  consentAccepted: boolean,
): Promise<VerificationResult> {
  await delay(750);
  if (!consentAccepted) {
    return {
      success: false,
      referenceId: '',
      message: 'Explicit consent is required before running the simulated identity flow.',
      completedAt: '',
      simulated: true,
    };
  }
  const label =
    method === 'aadhaar_face_sim'
      ? 'Planned UIDAI Aadhaar Face Auth pathway (simulated only)'
      : 'Planned passport KYC pathway (simulated only)';
  return {
    success: true,
    referenceId: makeSimulatedRef(method === 'aadhaar_face_sim' ? 'UID' : 'PSP'),
    message: `${label} succeeded in prototype mode. No real identity verification occurred and no raw ID data was collected.`,
    completedAt: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
    simulated: true,
  };
}

/**
 * Future backend endpoint: POST /api/verify/contributor-face-auth
 */
export async function simulateFaceAuthVerification(
  consentAccepted: boolean,
): Promise<VerificationResult> {
  await delay(850);
  if (!consentAccepted) {
    return {
      success: false,
      referenceId: '',
      message: 'Please confirm consent to simulate face-matching verification.',
      completedAt: '',
      simulated: true,
    };
  }
  return {
    success: true,
    referenceId: makeSimulatedRef('FAC'),
    message:
      'Simulated face authentication completed (prototype only — real UIDAI integration pending). Contributor role unlocked automatically.',
    completedAt: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
    simulated: true,
  };
}
