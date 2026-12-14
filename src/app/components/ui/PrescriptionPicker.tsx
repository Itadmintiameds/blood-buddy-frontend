"use client";

import { useRef, useState } from "react";
import { FileText, ImageIcon, Paperclip, X } from "lucide-react";

import { Bilingual, useBilingualText } from "@/app/components/common/Bilingual";
import {
  formatFileSize,
  MAX_PRESCRIPTION_BYTES,
  MAX_PRESCRIPTION_FILES,
  PRESCRIPTION_ACCEPT,
  PRESCRIPTION_CONTENT_TYPES,
} from "@/services/recipient/prescriptionUploadService";

interface PrescriptionPickerProps {
  id: string;
  files: File[];
  onChange: (files: File[]) => void;
  /** Translation key of an error set by the form, e.g. "recipient.prescriptionRequired". */
  errorKey?: string | null;
  disabled?: boolean;
}

// Required prescription attachment for a new blood request: up to
// MAX_PRESCRIPTION_FILES (currently 1) JPEG /
// PNG / WebP images or PDFs, 5 MB each. Files are only held here; the form
// uploads them on submit (see uploadPrescriptions).
export function PrescriptionPicker({
  id,
  files,
  onChange,
  errorKey,
  disabled = false,
}: PrescriptionPickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  // Problems with the files just picked (wrong type, too big, too many).
  const [pickErrorKey, setPickErrorKey] = useState<string | null>(null);
  const removeLabel = useBilingualText("recipient.removePrescription");

  const shownErrorKey = pickErrorKey ?? errorKey ?? null;
  const full = files.length >= MAX_PRESCRIPTION_FILES;

  const handlePick = (picked: FileList | null) => {
    if (!picked || picked.length === 0) return;

    const accepted: File[] = [];
    let problem: string | null = null;

    for (const file of Array.from(picked)) {
      if (!PRESCRIPTION_CONTENT_TYPES.includes(file.type)) {
        problem = "recipient.prescriptionBadType";
      } else if (file.size === 0 || file.size > MAX_PRESCRIPTION_BYTES) {
        problem = "recipient.prescriptionTooLarge";
      } else {
        accepted.push(file);
      }
    }

    const room = MAX_PRESCRIPTION_FILES - files.length;
    if (accepted.length > room) {
      problem = "recipient.prescriptionTooMany";
      accepted.length = Math.max(0, room);
    }

    setPickErrorKey(problem);
    if (accepted.length > 0) {
      onChange([...files, ...accepted]);
    }
  };

  const handleRemove = (index: number) => {
    setPickErrorKey(null);
    onChange(files.filter((_, i) => i !== index));
  };

  return (
    <div className="w-full">
      <label
        htmlFor={id}
        className="mb-1.5 flex items-start gap-0.5 text-[13px] font-medium leading-4 text-[var(--color-text-body)]"
      >
        <Bilingual tKey="recipient.prescription" as="span" />
        <span className="text-red-500">*</span>
      </label>

      <Bilingual
        tKey="recipient.prescriptionHint"
        params={{
          max: MAX_PRESCRIPTION_FILES,
          size: MAX_PRESCRIPTION_BYTES / (1024 * 1024),
        }}
        as="p"
        className="mb-2 text-[12px] leading-4 text-[var(--color-text-placeholder-alt)]"
      />

      {files.length > 0 && (
        <ul className="mb-2 space-y-2">
          {files.map((file, index) => {
            const Icon = file.type === "application/pdf" ? FileText : ImageIcon;
            return (
              <li
                key={`${file.name}-${file.size}-${file.lastModified}-${index}`}
                className="flex items-center gap-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-white)] px-3 py-2"
              >
                <Icon
                  size={17}
                  strokeWidth={1.6}
                  className="shrink-0 text-[var(--color-primary)]"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] text-[var(--color-text-body)]">
                    {file.name}
                  </p>
                  <p className="text-[11px] text-[var(--color-text-placeholder-alt)]">
                    {formatFileSize(file.size)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemove(index)}
                  disabled={disabled}
                  aria-label={`${removeLabel}: ${file.name}`}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--color-text-placeholder-alt)] transition hover:bg-[var(--color-surface-hover)] hover:text-red-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <X size={16} />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {!full && (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={disabled}
          className={`flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-dashed bg-[var(--color-white)] px-4 py-2.5 text-[13px] font-medium text-[var(--color-primary)] transition hover:bg-[var(--color-surface-hover)] disabled:cursor-not-allowed disabled:opacity-50 ${
            shownErrorKey ? "border-red-400" : "border-[var(--color-border)]"
          }`}
        >
          <Paperclip size={16} strokeWidth={1.8} />
          <Bilingual
            tKey={
              files.length === 0
                ? "recipient.addPrescription"
                : "recipient.addAnotherPrescription"
            }
            as="span"
          />
        </button>
      )}

      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={PRESCRIPTION_ACCEPT}
        multiple={MAX_PRESCRIPTION_FILES > 1}
        disabled={disabled}
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          handlePick(event.target.files);
          // Let the same file be picked again after removing it.
          event.target.value = "";
        }}
      />

      {shownErrorKey && (
        <Bilingual
          tKey={shownErrorKey}
          params={{
            max: MAX_PRESCRIPTION_FILES,
            size: MAX_PRESCRIPTION_BYTES / (1024 * 1024),
          }}
          as="p"
          className="mt-1.5 px-1 text-[12px] leading-4 text-red-500"
        />
      )}
    </div>
  );
}
