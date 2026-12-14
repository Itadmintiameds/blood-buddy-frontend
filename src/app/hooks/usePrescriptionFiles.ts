"use client";

import { useRef, useState } from "react";

import { uploadPrescriptions } from "@/services/recipient/prescriptionUploadService";

// Prescription files picked on a new blood request form, plus the upload step
// run on submit. If the submit fails after the files were uploaded (e.g. the
// consent wording changed), a retry with the same files reuses the uploaded
// keys instead of uploading everything again.
export function usePrescriptionFiles() {
  const [files, setFilesState] = useState<File[]>([]);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const uploaded = useRef<{ files: File[]; keys: string[] } | null>(null);

  const setFiles = (next: File[]) => {
    setFilesState(next);
    if (next.length > 0) setErrorKey(null);
  };

  // Shows "please attach" and returns false when nothing is picked.
  const requireFiles = () => {
    if (files.length === 0) {
      setErrorKey("recipient.prescriptionRequired");
      return false;
    }
    return true;
  };

  const upload = async (): Promise<string[]> => {
    const cached = uploaded.current;
    if (
      cached &&
      cached.files.length === files.length &&
      cached.files.every((file, i) => file === files[i])
    ) {
      return cached.keys;
    }

    const keys = await uploadPrescriptions(files);
    uploaded.current = { files, keys };
    return keys;
  };

  return { files, setFiles, errorKey, requireFiles, upload };
}
