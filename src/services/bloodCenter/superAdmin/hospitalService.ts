import { api } from "@/services/api/client";
import type { ApiEnvelope, PagedResponse } from "@/types/api.types";
import type { MasterHospital } from "@/types/master.types";
import type { PageRequest } from "@/services/bloodCenter/superAdmin/dashboardService";

// Sent to POST /hospitals and PUT /hospitals/{id}
// (bloodbuddy.backend.dto.master.HospitalRequest).
export interface HospitalInput {
  hospitalName: string;
  address?: string;
  city: string;
  district: string;
  pincode?: string;
  // False for a hospital that only uses its own blood bank: requests for it are
  // never sent blood centre details.
  acceptsExternalBlood: boolean;
  isActive: boolean;
}

// Sent as query params to GET /hospitals/paginated
// (bloodbuddy.backend.dto.master.HospitalFilterRequest). Unset = no filter.
export interface HospitalFilter {
  isActive?: boolean;
  acceptsExternalBlood?: boolean;
  /** Match hospitals in any of these cities (exact, case-insensitive). */
  cities?: string[];
  /** Match hospitals in any of these districts (exact, case-insensitive). */
  districts?: string[];
  /** Free-text search across name, address, city, district and pincode. */
  search?: string;
}

// One page of hospitals, including inactive ones (SUPERADMIN only). Sorted by
// name unless `sort` is given.
export async function getHospitalsPage(
  filter: HospitalFilter,
  pageRequest: PageRequest,
): Promise<PagedResponse<MasterHospital>> {
  // Lists go as repeated keys (cities=A&cities=B), which is what Spring's
  // @ModelAttribute List<> binding expects.
  const params = new URLSearchParams();
  params.set("page", String(pageRequest.page));
  params.set("size", String(pageRequest.size));
  if (pageRequest.sort) params.set("sort", pageRequest.sort);
  if (filter.isActive !== undefined) {
    params.set("isActive", String(filter.isActive));
  }
  if (filter.acceptsExternalBlood !== undefined) {
    params.set("acceptsExternalBlood", String(filter.acceptsExternalBlood));
  }
  filter.cities?.forEach((city) => params.append("cities", city));
  filter.districts?.forEach((district) => params.append("districts", district));
  if (filter.search?.trim()) params.set("search", filter.search.trim());

  const { data } = await api.get<ApiEnvelope<PagedResponse<MasterHospital>>>(
    "/hospitals/paginated",
    { params },
  );
  return data.data;
}

// Distinct hospital cities and districts, for the filter dropdowns.
export async function getHospitalLocations(): Promise<{
  cities: string[];
  districts: string[];
}> {
  const { data } = await api.get<
    ApiEnvelope<{ cities: string[]; districts: string[] }>
  >("/hospitals/locations");
  return {
    cities: data.data?.cities ?? [],
    districts: data.data?.districts ?? [],
  };
}

export async function createHospital(
  input: HospitalInput,
): Promise<MasterHospital> {
  const { data } = await api.post<ApiEnvelope<MasterHospital>>(
    "/hospitals",
    input,
  );
  return data.data;
}

export async function updateHospital(
  hospitalId: number,
  input: HospitalInput,
): Promise<MasterHospital> {
  const { data } = await api.put<ApiEnvelope<MasterHospital>>(
    `/hospitals/${hospitalId}`,
    input,
  );
  return data.data;
}

// Refused (409) for a hospital linked to blood requests; deactivate it instead.
export async function deleteHospital(hospitalId: number): Promise<void> {
  await api.delete(`/hospitals/${hospitalId}`);
}
