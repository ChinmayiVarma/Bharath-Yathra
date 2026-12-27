/**
 * Verification Service Layer (Frontend Prototype Simulation)
 *
 * IMPORTANT:
 * - No real UIDAI Aadhaar, Passport, SMS OTP, or institutional APIs are called here.
 * - Do NOT store raw Aadhaar numbers, passport scans, or biometric data anywhere on the client.
 * - Future production integration points are documented on each function below so backend APIs
 *   can replace these simulated adapters cleanly without rewriting UI components.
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

/**
 * Future backend endpoint: POST /api/auth/email-otp/verify
 */
export async function simulateEmailOtpVerification(
  email: string,
  otp: string,
): Promise<VerificationResult> {
  await delay(650);
  const valid = otp.trim() === DEMO_EMAIL_OTP || otp.trim().length === 6;
  if (!valid) {
    return {
      success: false,
      referenceId: '',
      message: `Enter the 6-digit simulated code (${DEMO_EMAIL_OTP}).`,
      completedAt: new Date().toISOString(),
      simulated: true,
    };
  }
  return {
    success: true,
    referenceId: makeSimulatedRef('EML'),
    message: `Email address ${email} marked verified in prototype mode.`,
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
  await delay(650);
  const valid = otp.trim() === DEMO_PHONE_OTP || otp.trim().length === 6;
  if (!valid) {
    return {
      success: false,
      referenceId: '',
      message: `Enter the 6-digit simulated SMS code (${DEMO_PHONE_OTP}).`,
      completedAt: new Date().toISOString(),
      simulated: true,
    };
  }
  return {
    success: true,
    referenceId: makeSimulatedRef('PHN'),
    message: `Phone number ${phone} verified via simulated OTP.`,
    completedAt: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
    simulated: true,
  };
}

/**
 * Future backend endpoint: POST /api/verify/student-institution
 * Note: Student verification never requires Aadhaar or Passport.
 */
export async function simulateStudentVerification(
  institutionName: string,
  institutionalEmailOrId: string,
): Promise<VerificationResult> {
  await delay(850);
  if (institutionName.trim().length < 3 || institutionalEmailOrId.trim().length < 4) {
    return {
      success: false,
      referenceId: '',
      message: 'Please provide your institution name and student ID or institutional email reference.',
      completedAt: new Date().toISOString(),
      simulated: true,
    };
  }
  return {
    success: true,
    referenceId: makeSimulatedRef('STU'),
    message: `Simulated student verification completed for ${institutionName.trim()}.`,
    completedAt: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
    simulated: true,
  };
}

/**
 * Future backend endpoint: POST /api/verify/identity/initiate
 * Production flow will delegate to an authorized UIDAI Aadhaar Face Authentication provider
 * (for eligible Indian residents) or an authorized passport KYC service (for foreign visitors).
 * Only an opaque verification reference and boolean status return to the frontend.
 */
export async function simulateIdentityVerification(
  method: 'aadhaar_face_sim' | 'passport_sim',
  consentAccepted: boolean,
): Promise<VerificationResult> {
  await delay(1000);
  if (!consentAccepted) {
    return {
      success: false,
      referenceId: '',
      message: 'Explicit consent is required before initiating identity verification.',
      completedAt: new Date().toISOString(),
      simulated: true,
    };
  }
  const label =
    method === 'aadhaar_face_sim'
      ? 'Authorized Aadhaar Face Auth flow (simulated)'
      : 'Foreign visitor passport flow (simulated)';
  return {
    success: true,
    referenceId: makeSimulatedRef(method === 'aadhaar_face_sim' ? 'UID' : 'PSP'),
    message: `${label} succeeded. Only a simulated reference token was saved.`,
    completedAt: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
    simulated: true,
  };
}

/**
 * Future backend endpoint: POST /api/verify/contributor-face-auth
 * Intended to connect to an authorized UIDAI Aadhaar Face Authentication service or legally
 * permitted equivalent via secure backend APIs. Never connects directly to UIDAI from browser.
 */
export async function simulateFaceAuthVerification(
  consentAccepted: boolean,
): Promise<VerificationResult> {
  await delay(1100);
  if (!consentAccepted) {
    return {
      success: false,
      referenceId: '',
      message: 'Please confirm consent to simulate face-matching verification.',
      completedAt: new Date().toISOString(),
      simulated: true,
    };
  }
  return {
    success: true,
    referenceId: makeSimulatedRef('FAC'),
    message:
      'Simulated face authentication passed. Contributor role unlocked automatically (prototype only).',
    completedAt: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
    simulated: true,
  };
}
