import { api } from "@/services/api/client";
import type { ApiEnvelope } from "@/types/api.types";
import type { PrescriptionUploadResponse } from "@/types/recipient/receipientTypes";

// Same size limit the backend enforces (bloodbuddy.backend.service.PrescriptionService).
// The backend accepts up to 5 files; the form offers a single file for now.
export const MAX_PRESCRIPTION_FILES = 1;
export const MAX_PRESCRIPTION_BYTES = 5 * 1024 * 1024;
export const PRESCRIPTION_CONTENT_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
];
export const PRESCRIPTION_ACCEPT = PRESCRIPTION_CONTENT_TYPES.join(",");

// The backend's in-memory stand-in (dev profile with no bucket configured)
// hands out these URLs; there is nothing to PUT to, so the upload is skipped.
const STUB_URL_PREFIX = "stub-prescription-storage://";

// POST /public/blood-requests/prescriptions/upload-urls, then PUT each file
// straight to S3 with its signed URL. Returns the keys to send as
// `prescriptionKeys` when submitting the blood request.
export async function uploadPrescriptions(files: File[]): Promise<string[]> {
  const { data } = await api.post<ApiEnvelope<PrescriptionUploadResponse[]>>(
    "/public/blood-requests/prescriptions/upload-urls",
    {
      files: files.map((file) => ({
        contentType: file.type,
        sizeBytes: file.size,
      })),
    },
  );

  const uploads = data.data;

  await Promise.all(
    uploads.map(async (upload, index) => {
      if (upload.uploadUrl.startsWith(STUB_URL_PREFIX)) {
        return;
      }

      // Plain fetch, not the `api` client: S3 rejects the signed request if
      // our Authorization or JSON headers are added to it.
      const response = await fetch(upload.uploadUrl, {
        method: "PUT",
        headers: upload.headers,
        body: files[index],
      });

      if (!response.ok) {
        throw new Error(
          `Uploading "${files[index].name}" failed. Please try again.`,
        );
      }
    }),
  );

  return uploads.map((upload) => upload.key);
}

// Bytes → "850 KB" / "1.2 MB" for the file list.
export function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
