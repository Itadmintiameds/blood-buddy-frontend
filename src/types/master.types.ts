export interface MasterBloodGroup {
  bloodGroupId: number;
  bloodGroupName: string;
  isActive?: boolean;
}

export interface MasterBloodComponent {
  bloodComponentId: number;
  bloodComponentName: string;
  shelfLifeDays?: number;
  isActive?: boolean;
}

// GET /public/masters/hospitals (bloodbuddy.backend.dto.master.HospitalResponse).
export interface MasterHospital {
  hospitalId: number;
  hospitalName: string;
  address?: string | null;
  city: string;
  district: string;
  pincode?: string | null;
  // False when the hospital only uses its own blood bank.
  acceptsExternalBlood: boolean;
  isActive?: boolean;
}
