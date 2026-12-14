import type { StockMovement } from "@/types/bloodCenter/bloodCenterTypes";
import type {
  DonorAvailabilityStatus,
  DonorDeactivationReason,
  DonorLockReason,
  DonorUnavailabilityReason,
} from "@/types/donor/donorTypes";

export type SuperAdminSection = "blood-bank" | "donor" | "recipient";

export interface BloodAvailability {
  id: number;
  bloodGroupId: number;
  bloodComponentId: number;
  bloodGroup: string;
  bloodComponent: string;
  units: number;
}

export interface SuperAdminBloodBank {
  id: number;
  bloodBankName: string;
  category: string;
  address: string;
  city: string;
  district: string;
  pincode: string;
  phoneNumber: string;
  email: string;
  isActive: boolean;
  licenceNumber?: string;
  licenceExpiryDate?: string;
  latitude?: number;
  longitude?: number;
  locationUrl?: string;
  availability: BloodAvailability[];
}

// Aggregate dashboard stats across all centres, from
// GET /blood-centres/stats.
export interface SuperAdminBloodCentreStats {
  totalBloodCentres: number;
  /**
   * Active centres needing attention: at least one inventory item at/below the
   * low-stock threshold (≤3 units, which includes 0/out-of-stock) OR no stock at
   * all. Inactive centres are excluded.
   */
  lowStockCentres: number;
  totalBloodUnits: number;
}

export interface UpdateBloodUnitsInput {
  bloodBankId: number;
  availabilityId: number;
  bloodGroupId: number;
  bloodComponentId: number;
  movement: StockMovement;
  changedUnits: number;
}

export interface SuperAdminDonor {
  id: number;
  donorName: string;
  mobileNumber: string;
  alternateMobileNumber: string;
  bloodGroupId: number;
  bloodGroup: string;
  dateOfBirth: string | null;
  address: string | null;
  city: string;
  district: string;
  pincode: string;
  lastBloodDonationDate: string | null;
  createdAt: string;
  // Availability management (see DonorResponse). `available` drives the badge;
  // `status`/`unavailabilityReason`/`lockedFrom`/`lockedUntil`/`remarks` drive
  // the detail view and the row actions.
  status: DonorAvailabilityStatus;
  unavailabilityReason: DonorUnavailabilityReason | null;
  remarks: string | null;
  lockedFrom: string | null;
  lockedUntil: string | null;
  available: boolean;
}

// Sent to PATCH /donors/{donorId}/lock. `lockedFrom` defaults to today on
// the server when omitted; dates are YYYY-MM-DD.
export interface LockDonorInput {
  reason: DonorLockReason;
  lockedFrom?: string;
  lockedUntil: string;
  remarks?: string;
}

// Sent to PUT /donors/{donorId} (bloodbuddy.backend.dto.donor.DonorUpdateRequest).
// A full replacement of the editable profile fields — omitted optional fields
// are cleared. Availability (lock/deactivate) is managed separately. Dates are
// YYYY-MM-DD.
export interface UpdateDonorInput {
  fullName: string;
  mobileNumber: string;
  alternativeMobileNumber?: string;
  bloodGroupId: number;
  dob?: string;
  address?: string;
  city: string;
  district: string;
  pincode: string;
  lastBloodDonationDate?: string;
}

// Sent to PATCH /donors/{donorId}/deactivate.
export interface DeactivateDonorInput {
  reason: DonorDeactivationReason;
  remarks?: string;
}

// Sent to POST /blood-centres/{id}/inventory/add-availability
// (bloodbuddy.backend.dto.inventory.AddAvailabilityRequest) — SUPERADMIN
// adding stock directly to a specific centre.
export interface AdminAddStockInput {
  bloodCentreId: number;
  bloodGroupId: number;
  bloodComponentId: number;
  units: number;
  remarks?: string;
}

/* ============================================================
   BLOOD REQUESTS (bloodbuddy.backend.controller.AdminBloodRequestController)
============================================================ */

export type BloodRequestStatus =
  | "CENTRES_FOUND"
  | "NO_CENTRES_FOUND"
  | "CLOSED"
  // Closed with fewer units fulfilled than required (set by the backend).
  | "PARTIALLY_CLOSED"
  | "CANCELLED";

// Aggregate blood-request dashboard stats across all requests, from
// GET /blood-requests/stats.
export interface SuperAdminBloodRequestStats {
  totalRequests: number;
  openRequests: number;
  closedRequests: number;
  // Total units fulfilled across all closed requests.
  closedUnits: number;
}

// bloodbuddy.backend.dto.bloodrequest.BloodRequestSummaryResponse
export interface SuperAdminBloodRequestSummary {
  id: number;
  recipientName: string;
  mobileNumber: string;
  bloodGroup: string;
  bloodComponent: string;
  units: number;
  city: string;
  district: string;
  pincode: string;
  status: BloodRequestStatus;
  createdAt: string;
  // Approximate units fulfilled, recorded when the request was closed. Null for
  // requests that are still open or were closed before this field existed.
  closedUnits: number | null;
}

// Lightweight centre reference used inside a blood request's matched
// centres list — full stock detail lives in Blood Bank Management.
export interface SuperAdminBloodRequestCentre {
  id: number;
  bloodBankName: string;
  category: string;
  address: string;
  city: string;
  phoneNumber: string;
}

// Sent to PUT /blood-requests/{bloodRequestId}
// (bloodbuddy.backend.dto.request.BloodRequestUpdateRequest). A full
// replacement — omitted optional fields are cleared. Changing the blood group,
// component or location of an open request makes the backend re-match centres
// and re-send the recipient the centre details; so does changing the hospital.
export interface UpdateBloodRequestInput {
  recipientName: string;
  mobileNumber: string;
  bloodGroupId: number;
  bloodComponentId: number;
  requiredUnits: number;
  age?: number;
  // A listed hospital; omitted for an unlisted one (unlinks any listed hospital).
  hospitalId?: number;
  hospitalName?: string;
  address?: string;
  city: string;
  district: string;
  pincode?: string;
}

// bloodbuddy.backend.dto.bloodrequest.BloodRequestDetailResponse
export interface SuperAdminBloodRequestDetail extends SuperAdminBloodRequestSummary {
  bloodGroupId: number;
  bloodComponentId: number;
  age: number | null;
  hospitalId: number | null;
  hospitalName: string | null;
  // False when the hospital only uses its own blood bank; null if unlisted.
  hospitalAcceptsExternalBlood: boolean | null;
  address: string | null;
  remarks: string | null;
  matchedCentres: SuperAdminBloodRequestCentre[];
  donatedBy: SuperAdminDonor[];
  donorCandidates: SuperAdminDonor[];
  prescriptions: SuperAdminPrescription[];
}

// bloodbuddy.backend.dto.request.PrescriptionResponse. `url` is a signed link
// that expires 15 minutes after the detail was loaded.
export interface SuperAdminPrescription {
  id: number;
  contentType: string;
  sizeBytes: number;
  url: string;
}
