"use client";

import {
  Building2,
  ChevronDown,
  Hospital,
  Loader2,
  MapPin,
  MapPinned,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import {
  createHospital,
  deleteHospital,
  getHospitalLocations,
  getHospitalsPage,
  updateHospital,
  type HospitalFilter,
} from "@/services/bloodCenter/superAdmin/hospitalService";
import { getApiErrorMessage } from "@/services/api/client";
import type { MasterHospital } from "@/types/master.types";
import { useExitTransition } from "@/app/hooks/useExitTransition";
import { DEFAULT_PAGE_SIZE } from "@/app/hooks/usePagination";
import { FormInput } from "@/app/components/ui/FormInput";
import { ConfirmDialog } from "@/app/components/ui/ConfirmDialog";
import { SuccessModal } from "@/app/components/ui/SuccessModal";
import { Pagination } from "@/app/components/ui/Pagination";
import { useBilingualText } from "@/app/components/common/Bilingual";

const ALL = "all";

// Same place-name rule the recipient form applies to the hospital's city and
// district, since a listed hospital fills those fields in.
const PLACE_NAME = /^[A-Za-z][A-Za-z .'-]*$/;

const hospitalSchema = z.object({
  hospitalName: z
    .string()
    .trim()
    .min(2, "Hospital name is required")
    .max(150, "Hospital name must not exceed 150 characters"),
  address: z
    .string()
    .trim()
    .max(200, "Address must not exceed 200 characters"),
  district: z
    .string()
    .trim()
    .min(2, "District is required")
    .max(100, "District must not exceed 100 characters")
    .regex(PLACE_NAME, "District must contain letters only"),
  city: z
    .string()
    .trim()
    .min(2, "City is required")
    .max(100, "City must not exceed 100 characters")
    .regex(PLACE_NAME, "City must contain letters only"),
  pincode: z
    .string()
    .trim()
    .regex(/^(\d{6})?$/, "Pincode must be exactly 6 digits"),
  // "yes" / "no" from the select; kept as a string for the native control.
  acceptsExternalBlood: z.enum(["yes", "no"]),
  isActive: z.boolean(),
});

type HospitalFormInput = z.infer<typeof hospitalSchema>;

// Superadmin list of the hospitals offered on the recipient and Log Request
// forms. A hospital that only uses its own blood bank never gets blood centre
// details sent for its requests.
export function HospitalManagement() {
  const [hospitals, setHospitals] = useState<MasterHospital[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadToken, setReloadToken] = useState(0);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>(ALL);
  const [policyFilter, setPolicyFilter] = useState<string>(ALL);
  const [cityFilter, setCityFilter] = useState<string>(ALL);
  const [districtFilter, setDistrictFilter] = useState<string>(ALL);
  const [cityOptions, setCityOptions] = useState<string[]>([]);
  const [districtOptions, setDistrictOptions] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(DEFAULT_PAGE_SIZE);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  // null = closed, "new" = add, otherwise the hospital being edited.
  const [editing, setEditing] = useState<MasterHospital | "new" | null>(null);
  const [deleting, setDeleting] = useState<MasterHospital | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Debounce the search box so typing fires one request, not one per keystroke.
  useEffect(() => {
    const handle = window.setTimeout(() => setDebouncedSearch(search), 350);
    return () => window.clearTimeout(handle);
  }, [search]);

  const apiFilter = useMemo<HospitalFilter>(() => {
    const filter: HospitalFilter = {};
    if (debouncedSearch.trim()) filter.search = debouncedSearch.trim();
    if (statusFilter !== ALL) filter.isActive = statusFilter === "active";
    if (policyFilter !== ALL) filter.acceptsExternalBlood = policyFilter === "accepted";
    if (cityFilter !== ALL) filter.cities = [cityFilter];
    if (districtFilter !== ALL) filter.districts = [districtFilter];
    return filter;
  }, [debouncedSearch, statusFilter, policyFilter, cityFilter, districtFilter]);

  // Any filter (or page-size) change sends us back to page 1. Done during
  // render — not in an effect — so we never fetch a stale page first.
  const filterKey = `${debouncedSearch.trim()}|${statusFilter}|${policyFilter}|${cityFilter}|${districtFilter}|${pageSize}`;
  const [priorFilterKey, setPriorFilterKey] = useState(filterKey);

  if (filterKey !== priorFilterKey) {
    setPriorFilterKey(filterKey);
    setPage(1);
  }

  // Load the current page whenever the filters, page or reload token change.
  useEffect(() => {
    let cancelled = false;

    async function loadPage() {
      try {
        setLoading(true);
        setError("");

        const result = await getHospitalsPage(apiFilter, {
          page: page - 1,
          size: pageSize,
        });

        if (cancelled) return;

        // A delete can empty the last page; step back to the new last page.
        if (result.content.length === 0 && page > 1 && result.totalElements > 0) {
          setPage(Math.max(1, result.totalPages));
          return;
        }

        setHospitals(result.content);
        setTotalElements(result.totalElements);
        setTotalPages(Math.max(1, result.totalPages));
      } catch (err) {
        if (!cancelled) {
          setHospitals([]);
          setTotalElements(0);
          setTotalPages(1);
          setError(getApiErrorMessage(err, "Unable to load hospitals."));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadPage();

    return () => {
      cancelled = true;
    };
  }, [apiFilter, page, pageSize, reloadToken]);

  // City / district dropdown options; reloaded with the list, since adding or
  // editing a hospital can introduce a new place.
  useEffect(() => {
    let cancelled = false;

    getHospitalLocations()
      .then((locations) => {
        if (!cancelled) {
          setCityOptions(locations.cities);
          setDistrictOptions(locations.districts);
        }
      })
      .catch(() => {
        // Non-critical: the city/district filters just won't be offered.
      });

    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  // Rows before this page, for continuous S.No numbering across pages.
  const startIndex = (page - 1) * pageSize;
  const isFiltering =
    search.trim().length > 0 ||
    statusFilter !== ALL ||
    policyFilter !== ALL ||
    cityFilter !== ALL ||
    districtFilter !== ALL;

  const reload = () => setReloadToken((token) => token + 1);

  const handleRefresh = () => {
    setSearch("");
    setStatusFilter(ALL);
    setPolicyFilter(ALL);
    setCityFilter(ALL);
    setDistrictFilter(ALL);
    reload();
  };

  const handleSaved = (created: boolean) => {
    setEditing(null);
    reload();
    setSuccessMessage(created ? "Hospital added" : "Hospital updated");
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    setDeleteError("");
    try {
      await deleteHospital(deleting.hospitalId);
      setDeleting(null);
      reload();
      setSuccessMessage("Hospital deleted");
    } catch (err) {
      setDeleteError(getApiErrorMessage(err, "Unable to delete this hospital."));
    } finally {
      setDeleteBusy(false);
    }
  };

  const filterSelectClass = (active: boolean) =>
    `h-11 w-full cursor-pointer appearance-none rounded-lg border bg-white pl-3 pr-8 text-[13px] text-[var(--color-text-body)] outline-none transition-all focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary)]/15 sm:w-auto ${
      active
        ? "border-[var(--primary-200)] font-medium"
        : "border-[var(--color-border-light)]"
    }`;

  return (
    <div className="w-full min-w-0 space-y-5 sm:space-y-6">
      <div className="animate-rise rounded-2xl border border-[var(--color-border-lighter)] bg-white p-4 shadow-[0_3px_15px_rgba(0,0,0,0.025)] sm:p-5">
        <h2 className="text-[16px] font-bold text-[var(--color-text-primary)]">
          Hospitals
        </h2>
        <p className="mt-1 text-[12px] leading-5 text-[var(--color-text-placeholder-alt)]">
          Active hospitals are offered on the recipient, Log Request and Edit
          Request forms. Requests for a hospital that uses only its own blood
          bank are never sent blood centre details.
        </p>
      </div>

      {/* Search, filters + actions */}
      <div className="animate-rise space-y-3 rounded-2xl border border-[var(--color-border-lighter)] bg-white p-3 shadow-[0_3px_15px_rgba(0,0,0,0.025)] sm:p-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
          <div className="relative w-full min-w-0 sm:max-w-[480px] sm:flex-1">
            <Search
              size={18}
              strokeWidth={1.7}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--color-text-placeholder-alt)]"
            />
            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by name, address, city, pincode..."
              aria-label="Search hospitals"
              className="h-[46px] w-full rounded-xl border border-[var(--color-border-light)] bg-white pl-11 pr-10 text-[13px] text-[var(--color-text-body)] outline-none transition placeholder:text-[var(--color-text-placeholder)] focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary)]/10"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-md text-[var(--color-text-placeholder-alt)] transition hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-secondary)] sm:right-2.5 sm:h-7 sm:w-7"
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 sm:ml-auto">
            <button
              type="button"
              onClick={() => setEditing("new")}
              className="flex h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-lg bg-[var(--color-primary)] px-4 text-[13px] font-semibold text-white shadow-[0_5px_15px_rgba(255,59,63,0.18)] transition-all duration-200 hover:-translate-y-px hover:bg-[var(--color-dashboard-cta-hover)] active:translate-y-0 sm:flex-none sm:text-[14px]"
            >
              <Plus size={16} className="shrink-0" />
              Add Hospital
            </button>

            <button
              type="button"
              onClick={handleRefresh}
              disabled={loading}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[var(--color-border-light)] bg-white text-[var(--color-text-muted)] transition-all duration-150 hover:border-[var(--primary-200)] hover:bg-[var(--color-icon-bg-soft)] hover:text-[var(--color-primary)] active:scale-90 disabled:cursor-not-allowed disabled:opacity-50"
              aria-label="Refresh and clear filters"
              title="Refresh & clear filters"
            >
              <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
          <div className="relative min-w-0">
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              aria-label="Filter by status"
              className={filterSelectClass(statusFilter !== ALL)}
            >
              <option value={ALL}>All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
            <ChevronDown
              size={15}
              strokeWidth={1.8}
              className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--color-text-tertiary)]"
            />
          </div>

          <div className="relative min-w-0">
            <select
              value={policyFilter}
              onChange={(event) => setPolicyFilter(event.target.value)}
              aria-label="Filter by blood from other centres"
              className={filterSelectClass(policyFilter !== ALL)}
            >
              <option value={ALL}>Any blood policy</option>
              <option value="accepted">Accepts other centres</option>
              <option value="own">Own blood bank only</option>
            </select>
            <ChevronDown
              size={15}
              strokeWidth={1.8}
              className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--color-text-tertiary)]"
            />
          </div>

          {districtOptions.length > 0 && (
            <div className="relative min-w-0">
              <select
                value={districtFilter}
                onChange={(event) => setDistrictFilter(event.target.value)}
                aria-label="Filter by district"
                className={filterSelectClass(districtFilter !== ALL)}
              >
                <option value={ALL}>All districts</option>
                {districtOptions.map((district) => (
                  <option key={district} value={district}>
                    {district}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={15}
                strokeWidth={1.8}
                className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--color-text-tertiary)]"
              />
            </div>
          )}

          {cityOptions.length > 0 && (
            <div className="relative min-w-0">
              <select
                value={cityFilter}
                onChange={(event) => setCityFilter(event.target.value)}
                aria-label="Filter by city"
                className={filterSelectClass(cityFilter !== ALL)}
              >
                <option value={ALL}>All cities</option>
                {cityOptions.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={15}
                strokeWidth={1.8}
                className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--color-text-tertiary)]"
              />
            </div>
          )}

          {!loading && (
            <p className="col-span-2 text-[12px] text-[var(--color-text-placeholder-alt)] sm:col-span-1 sm:ml-auto">
              {totalElements} {totalElements === 1 ? "hospital" : "hospitals"}
              {isFiltering ? " found" : ""}
            </p>
          )}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-600"
        >
          {error}
        </div>
      )}

      {/* Desktop table */}
      <div className="hidden overflow-hidden rounded-2xl border border-[var(--color-border-lighter)] bg-white shadow-[0_3px_15px_rgba(0,0,0,0.025)] lg:block">
        <table className="w-full table-fixed">
          <colgroup>
            <col className="w-[5%]" />
            <col className="w-[27%]" />
            <col className="w-[18%]" />
            <col className="w-[9%]" />
            <col className="w-[17%]" />
            <col className="w-[9%]" />
            <col className="w-[15%]" />
          </colgroup>
          <thead>
            <tr className="border-b border-[var(--color-border-lighter)] bg-[var(--color-surface-alt)]">
              <HeaderCell>S.No</HeaderCell>
              <HeaderCell>Hospital</HeaderCell>
              <HeaderCell>City / District</HeaderCell>
              <HeaderCell>Pincode</HeaderCell>
              <HeaderCell>Other blood centres</HeaderCell>
              <HeaderCell>Status</HeaderCell>
              <HeaderCell>Action</HeaderCell>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7}>
                  <LoadingState />
                </td>
              </tr>
            ) : hospitals.length > 0 ? (
              hospitals.map((hospital, index) => (
                <tr
                  key={hospital.hospitalId}
                  className="border-b border-[var(--color-border-light)] last:border-b-0"
                >
                  <BodyCell>{startIndex + index + 1}</BodyCell>
                  <BodyCell>
                    <p
                      className="truncate font-semibold text-[var(--color-text-body)]"
                      title={hospital.hospitalName}
                    >
                      {hospital.hospitalName}
                    </p>
                    {hospital.address && (
                      <p
                        className="truncate text-[12px] font-normal text-[var(--color-text-placeholder-alt)]"
                        title={hospital.address}
                      >
                        {hospital.address}
                      </p>
                    )}
                  </BodyCell>
                  <BodyCell>
                    {hospital.city} / {hospital.district}
                  </BodyCell>
                  <BodyCell>{hospital.pincode || "—"}</BodyCell>
                  <BodyCell>
                    <BloodPolicyBadge hospital={hospital} />
                  </BodyCell>
                  <BodyCell>
                    <ActiveBadge active={hospital.isActive !== false} />
                  </BodyCell>
                  <BodyCell>
                    <RowActions
                      onEdit={() => setEditing(hospital)}
                      onDelete={() => {
                        setDeleteError("");
                        setDeleting(hospital);
                      }}
                    />
                  </BodyCell>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={7}>
                  <EmptyState searching={isFiltering} />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile / tablet cards */}
      <div className="space-y-3 sm:space-y-4 lg:hidden">
        {loading ? (
          <div className="rounded-2xl border border-[var(--color-border-lighter)] bg-white">
            <LoadingState />
          </div>
        ) : hospitals.length > 0 ? (
          hospitals.map((hospital) => (
            <div
              key={hospital.hospitalId}
              className="rounded-2xl border border-[var(--color-border-lighter)] bg-white p-4 shadow-[0_3px_15px_rgba(0,0,0,0.025)]"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--color-icon-bg-soft)]">
                  <Hospital size={19} className="text-[var(--color-primary)]" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="break-words text-[15px] font-bold leading-tight text-[var(--color-text-body)]">
                    {hospital.hospitalName}
                  </h3>
                  <p className="mt-1 break-words text-[12px] text-[var(--color-text-placeholder-alt)]">
                    {[hospital.address, hospital.city, hospital.district, hospital.pincode]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <BloodPolicyBadge hospital={hospital} />
                <ActiveBadge active={hospital.isActive !== false} />
                <div className="ml-auto">
                  <RowActions
                    onEdit={() => setEditing(hospital)}
                    onDelete={() => {
                      setDeleteError("");
                      setDeleting(hospital);
                    }}
                  />
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="rounded-2xl border border-[var(--color-border-lighter)] bg-white">
            <EmptyState searching={isFiltering} />
          </div>
        )}
      </div>

      {!loading && (
        <Pagination
          page={page}
          pageSize={pageSize}
          totalItems={totalElements}
          totalPages={totalPages}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          className="mt-4"
        />
      )}

      {editing !== null && (
        <HospitalFormModal
          hospital={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(_saved, created) => handleSaved(created)}
        />
      )}

      <ConfirmDialog
        open={deleting !== null}
        danger
        loading={deleteBusy}
        title={`Delete ${deleting?.hospitalName ?? "hospital"}?`}
        description={
          <>
            <span className="block">
              It will no longer be offered on the request forms. A hospital
              already linked to blood requests can&apos;t be deleted; deactivate
              it instead.
            </span>
            {deleteError && (
              <span role="alert" className="mt-2 block text-red-500">
                {deleteError}
              </span>
            )}
          </>
        }
        confirmLabel="Delete"
        onConfirm={() => void confirmDelete()}
        onCancel={() => {
          if (!deleteBusy) setDeleting(null);
        }}
      />

      <SuccessModal
        open={successMessage !== null}
        title={successMessage ?? ""}
        onConfirm={() => setSuccessMessage(null)}
      />
    </div>
  );
}

/* ============================================================
   ADD / EDIT HOSPITAL MODAL — POST /hospitals or PUT /hospitals/{id}
============================================================ */

function HospitalFormModal({
  hospital,
  onClose,
  onSaved,
}: {
  hospital: MasterHospital | null;
  onClose: () => void;
  onSaved: (saved: MasterHospital, created: boolean) => void;
}) {
  const { rendered, visible } = useExitTransition(true, 200);
  const closeLabel = useBilingualText("common.close");
  const [submitError, setSubmitError] = useState("");
  const isNew = hospital === null;

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<HospitalFormInput>({
    resolver: zodResolver(hospitalSchema) as Resolver<HospitalFormInput>,
    mode: "onBlur",
    reValidateMode: "onChange",
    defaultValues: {
      hospitalName: hospital?.hospitalName ?? "",
      address: hospital?.address ?? "",
      district: hospital?.district ?? "",
      city: hospital?.city ?? "",
      pincode: hospital?.pincode ?? "",
      acceptsExternalBlood:
        hospital?.acceptsExternalBlood === false ? "no" : "yes",
      isActive: hospital?.isActive !== false,
    },
  });

  const ownBloodBankOnly =
    useWatch({ control, name: "acceptsExternalBlood" }) === "no";

  const onSubmit = handleSubmit(async (values) => {
    setSubmitError("");
    const input = {
      hospitalName: values.hospitalName.trim().replace(/\s+/g, " "),
      address: values.address.trim() || undefined,
      district: values.district.trim(),
      city: values.city.trim(),
      pincode: values.pincode.trim() || undefined,
      acceptsExternalBlood: values.acceptsExternalBlood === "yes",
      isActive: values.isActive,
    };
    try {
      const saved = isNew
        ? await createHospital(input)
        : await updateHospital(hospital.hospitalId, input);
      onSaved(saved, isNew);
    } catch (err) {
      setSubmitError(getApiErrorMessage(err, "Unable to save this hospital."));
    }
  });

  if (!rendered) {
    return null;
  }

  return (
    <div
      className={`motion-scrim fixed inset-0 z-[100] flex items-center justify-center bg-black/45 px-4 py-4 backdrop-blur-md transition-opacity duration-200 ${
        visible ? "opacity-100" : "opacity-0"
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="hospital-form-title"
    >
      <div
        className={`motion-surface flex max-h-[calc(100dvh-2rem)] w-full max-w-[560px] flex-col overflow-hidden rounded-2xl bg-white shadow-[0_25px_70px_rgba(0,0,0,0.18)] transition-[transform,opacity] duration-200 sm:max-h-[90dvh] ${
          visible
            ? "translate-y-0 scale-100 opacity-100 [transition-timing-function:var(--ease-spring)]"
            : "translate-y-2 scale-95 opacity-0 [transition-timing-function:var(--ease-spring-out)]"
        }`}
      >
        <div className="flex shrink-0 items-start justify-between gap-2 border-b border-[var(--color-border-lighter)] px-4 py-4 sm:px-5 sm:py-5">
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--color-icon-bg-soft)]">
              <Hospital size={17} className="text-[var(--color-primary)]" />
            </div>
            <h2
              id="hospital-form-title"
              className="text-[14px] font-bold text-[var(--color-text-primary)]"
            >
              {isNew ? "Add Hospital" : "Edit Hospital"}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="-mr-1 -mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[var(--color-text-placeholder-alt)] transition hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-secondary)] disabled:cursor-not-allowed disabled:opacity-50 sm:m-0 sm:h-8 sm:w-8"
            aria-label={closeLabel}
          >
            <X size={17} />
          </button>
        </div>

        <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
          <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto overscroll-contain px-4 py-4 sm:grid-cols-2 sm:px-5 sm:py-5">
            <div className="sm:col-span-2">
              <FormInput
                icon={Hospital}
                label="Hospital Name"
                required
                maxLength={150}
                placeholder="Enter hospital name"
                error={errors.hospitalName?.message}
                {...register("hospitalName")}
              />
            </div>

            <div className="sm:col-span-2">
              <FormInput
                icon={MapPin}
                label="Address (optional)"
                maxLength={200}
                placeholder="Enter hospital address"
                error={errors.address?.message}
                {...register("address")}
              />
            </div>

            <FormInput
              icon={MapPinned}
              label="District"
              required
              maxLength={100}
              placeholder="Enter district"
              error={errors.district?.message}
              {...register("district")}
            />

            <FormInput
              icon={MapPinned}
              label="City"
              required
              maxLength={100}
              placeholder="Enter city"
              error={errors.city?.message}
              {...register("city")}
            />

            <FormInput
              icon={MapPinned}
              label="Pincode (optional)"
              inputMode="numeric"
              maxLength={6}
              placeholder="6-digit pincode"
              error={errors.pincode?.message}
              {...register("pincode", {
                onChange: (event) => {
                  event.target.value = event.target.value
                    .replace(/\D/g, "")
                    .slice(0, 6);
                },
              })}
            />

            <div className="sm:col-span-2">
              <label
                htmlFor="hospital-blood-policy"
                className="mb-1.5 block text-[13px] font-medium leading-4 text-[var(--color-text-body)]"
              >
                Blood from other blood centres<span className="text-red-500"> *</span>
              </label>
              <select
                id="hospital-blood-policy"
                aria-describedby="hospital-blood-policy-note"
                {...register("acceptsExternalBlood")}
                className="h-11 w-full appearance-none rounded-lg border border-[var(--color-border)] bg-white px-3.5 text-[14px] outline-none transition-all duration-200 focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary)]/20"
              >
                <option value="yes">Accepted</option>
                <option value="no">Not accepted (uses only its own blood bank)</option>
              </select>
              <p
                id="hospital-blood-policy-note"
                className="mt-1 text-[12px] text-[var(--color-text-placeholder-alt)]"
              >
                {ownBloodBankOnly
                  ? "Requests for this hospital are not matched with blood centres and go to donor outreach."
                  : "Requests for this hospital are matched with nearby blood centres as usual."}
              </p>
            </div>

            <label className="flex cursor-pointer items-start gap-2.5 sm:col-span-2">
              <input
                type="checkbox"
                {...register("isActive")}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-primary)]"
              />
              <span className="text-[13px] leading-5 text-[var(--color-text-body)]">
                Active
                <span className="block text-[12px] text-[var(--color-text-placeholder-alt)]">
                  Only active hospitals are offered on the request forms.
                  Existing requests keep their hospital either way.
                </span>
              </span>
            </label>

            {submitError && (
              <p role="alert" className="text-[12px] text-red-500 sm:col-span-2">
                {submitError}
              </p>
            )}
          </div>

          <div className="flex shrink-0 gap-2 border-t border-[var(--color-border-lighter)] bg-[var(--color-surface-alt)] px-4 py-3 sm:px-5 sm:py-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="min-h-[40px] flex-1 rounded-lg border border-[var(--color-border)] bg-white px-3 py-1.5 text-[12px] font-semibold text-[var(--color-text-quaternary)] transition hover:bg-[var(--color-surface-hover)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-lg bg-[var(--color-primary)] px-3 py-1.5 text-[12px] font-semibold text-white shadow-[0_5px_15px_rgba(255,59,63,0.18)] transition-all hover:bg-[var(--color-dashboard-cta-hover)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting && <Loader2 size={14} className="shrink-0 animate-spin" />}
              {isSubmitting ? "Saving..." : isNew ? "Add Hospital" : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function HeaderCell({ children }: { children: React.ReactNode }) {
  return (
    <th className="px-3 py-4 text-left text-[11px] font-bold uppercase tracking-[0.02em] text-[var(--color-text-secondary)]">
      {children}
    </th>
  );
}

function BodyCell({ children }: { children: React.ReactNode }) {
  return (
    <td className="px-3 py-4 text-left text-[13px] font-medium leading-5 text-[var(--color-text-quaternary)]">
      {children}
    </td>
  );
}

function BloodPolicyBadge({ hospital }: { hospital: MasterHospital }) {
  return hospital.acceptsExternalBlood === false ? (
    <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700">
      Own blood bank only
    </span>
  ) : (
    <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
      Accepted
    </span>
  );
}

function ActiveBadge({ active }: { active: boolean }) {
  return active ? (
    <span className="inline-flex items-center rounded-full bg-[var(--color-surface-alt)] px-2.5 py-1 text-[11px] font-semibold text-[var(--color-text-secondary)]">
      Active
    </span>
  ) : (
    <span className="inline-flex items-center rounded-full border border-[var(--color-border-light)] px-2.5 py-1 text-[11px] font-semibold text-[var(--color-text-placeholder-alt)]">
      Inactive
    </span>
  );
}

function RowActions({
  onEdit,
  onDelete,
}: {
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={onEdit}
        className="flex min-h-9 items-center gap-1.5 rounded-lg border border-[var(--color-border-lighter)] bg-white px-3 text-[12px] font-semibold text-[var(--color-primary)] shadow-sm transition hover:border-[var(--primary-200)] hover:bg-[var(--color-icon-bg-soft)]"
      >
        <Pencil size={13} />
        Edit
      </button>
      <button
        type="button"
        onClick={onDelete}
        aria-label="Delete hospital"
        title="Delete"
        className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--color-border-lighter)] bg-white text-[var(--color-text-placeholder-alt)] shadow-sm transition hover:border-red-200 hover:bg-red-50 hover:text-red-500"
      >
        <Trash2 size={14} />
      </button>
    </div>
  );
}

function LoadingState() {
  return (
    <div className="flex min-h-[180px] flex-col items-center justify-center px-5 py-10 text-center">
      <Loader2 size={22} className="animate-spin text-[var(--color-primary)]" />
      <p className="mt-3 text-[12px] text-[var(--color-text-placeholder-alt)]">
        Loading hospitals...
      </p>
    </div>
  );
}

function EmptyState({ searching }: { searching: boolean }) {
  return (
    <div className="flex min-h-[180px] items-center justify-center px-5 py-10 text-center">
      <div>
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-icon-bg-soft)]">
          <Building2 size={20} className="text-[var(--color-primary)]" />
        </div>
        <p className="mt-3 text-[13px] font-semibold text-[var(--color-text-secondary)]">
          {searching ? "No hospitals match your filters" : "No hospitals yet"}
        </p>
        <p className="mt-1 text-[11px] text-[var(--color-text-placeholder)]">
          Hospitals you add appear on the recipient and Log Request forms.
        </p>
      </div>
    </div>
  );
}
