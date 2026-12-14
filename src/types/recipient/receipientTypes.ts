export interface RecipientRequestInput {
  patientName: string;
  mobileNumber: string;
  bloodGroupId: number | "";
  bloodComponentId: number | "";
  requiredUnits: string;
  // Whole years, as typed. Sent to the API as-is.
  age: string;
  hospitalName: string;
  // address / district / city are the hospital's, not the patient's.
  address: string;
  district: string;
  city: string;
  pincode: string;
  // Consent checkbox, required when submitting a new request (public form and
  // super-admin "Log Request"; see makePublicRecipientRequestSchema). Optional
  // so the shared type still fits the super-admin edit form, which has no
  // checkbox.
  consentAccepted?: boolean;
}

// Sent to POST /public/blood-requests (bloodbuddy.backend.dto.request.BloodRequestSubmission).
export interface BloodRequestPayload {
  recipientName: string;
  mobileNumber: string;
  bloodGroupId: number;
  bloodComponentId: number;
  requiredUnits: number;
  age?: number;
  // A listed hospital (GET /public/masters/hospitals); omitted for one typed in.
  hospitalId?: number;
  hospitalName?: string;
  address?: string;
  city: string;
  district: string;
  pincode?: string;
  // Must be true; the backend rejects the request otherwise.
  consentAccepted: boolean;
  // Version of the consent wording shown (GET /public/blood-requests/consent).
  consentVersion: string;
  // Keys of the prescription files already uploaded (see uploadPrescriptions);
  // 1 to 5 required.
  prescriptionKeys: string[];
}

// bloodbuddy.backend.dto.request.PrescriptionUploadResponse: where to PUT one
// prescription file, and the headers that PUT must carry.
export interface PrescriptionUploadResponse {
  key: string;
  uploadUrl: string;
  headers: Record<string, string>;
  expiresAt: string;
}

// bloodbuddy.backend.dto.request.BloodRequestResponse
export interface BloodRequestResponse {
  bloodRequestId: number;
  matched: boolean;
  matchedCentreCount: number;
  // True when the chosen hospital only uses its own blood bank, so no blood
  // centre details are sent.
  hospitalUsesOwnBloodBank?: boolean;
  message: string;
}

// Local-only search stand-ins — the backend has no search endpoint yet
// (see recipientSearchService.ts).
export interface NearbyBloodBank {
  id: number;
  name: string;
  bloodGroup: string;
  unitsAvailable: number;
  address: string;
  mobileNumber: string;
  pincode: string;
}

export interface NearbyDonor {
  id: number;
  fullName: string;
  bloodGroup: string;
  mobileNumber: string;
  pincode: string;
  available: boolean;
}
