"use client";

import React, { useState, useEffect } from "react";
import QRCode from "qrcode";
import { toast } from "sonner";
import { StudentSetup, ScheduleItem } from "@/types/routine";
import { generateShareUrl } from "@/lib/routine/shareUrl";
import { getScheduleHeadline } from "@/lib/routine/schedule";
import {
  ShareIcon,
  CopyIcon,
  CheckIcon,
  XIcon,
} from "@/components/ui/Icons";
import ResponsiveSheet from "@/components/ui/ResponsiveSheet";

interface ShareModalProps {
  setup: StudentSetup;
  items: ScheduleItem[];
  isOpen: boolean;
  onClose: () => void;
}

export default function ShareModal({
  setup,
  items,
  isOpen,
  onClose,
}: ShareModalProps) {
  const [copied, setCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [canWebShare] = useState<boolean>(() => {
    return typeof navigator !== "undefined" && typeof navigator.share === "function";
  });

  const headline = getScheduleHeadline(setup, items);
  const shareUrl = typeof window !== "undefined" ? generateShareUrl(setup) : "";

  // Generate QR Code data URL dynamically
  useEffect(() => {
    if (!isOpen || !shareUrl) return;

    let isCancelled = false;
    QRCode.toDataURL(shareUrl, {
      width: 280,
      margin: 1.5,
      color: {
        dark: "#09090b",
        light: "#ffffff",
      },
      errorCorrectionLevel: "M",
    })
      .then((url) => {
        if (!isCancelled) {
          setQrDataUrl(url);
        }
      })
      .catch((err) => {
        console.error("Failed to generate QR code:", err);
      });

    return () => {
      isCancelled = true;
    };
  }, [isOpen, shareUrl]);

  if (!isOpen) return null;

  const handleCopy = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const input = document.createElement("input");
        input.value = shareUrl;
        document.body.appendChild(input);
        input.select();
        document.execCommand("copy");
        document.body.removeChild(input);
      }

      setCopied(true);
      toast.success("Share link copied to clipboard!");
      setTimeout(() => setCopied(false), 2500);
    } catch (err) {
      console.error("Copy failed:", err);
      toast.error("Failed to copy link. Please select and copy manually.");
    }
  };

  const handleNativeShare = async () => {
    try {
      await navigator.share({
        title: `RoutineKit · ${headline}`,
        text: `Here is my DIU CSE timetable (${headline}) on RoutineKit:`,
        url: shareUrl,
      });
      toast.success("Shared successfully!");
    } catch (err: unknown) {
      if ((err as Error)?.name !== "AbortError") {
        console.error("Share failed:", err);
        handleCopy();
      }
    }
  };

  return (
    <ResponsiveSheet
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Share Timetable"
      maxWidthClass="max-w-md"
    >
      {/* Modal Header */}
      <div className="px-5 py-3.5 sm:py-4 border-b border-[var(--surface-border)] flex items-start justify-between gap-3 shrink-0">
          <div className="space-y-0.5 min-w-0">
            <h2 className="text-base font-semibold font-sans text-[var(--ink-primary)] tracking-tight">
              Share Timetable
            </h2>
            <p className="text-xs text-[var(--ink-muted)] truncate">
              {headline} · {items.length} {items.length === 1 ? "class" : "classes"} / week
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl hover:bg-[var(--surface-elevated)] flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer active:scale-95 shrink-0"
            aria-label="Close"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:pb-5 space-y-4 overflow-y-auto">
          {/* Share Link Field with 1-Click Copy */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[var(--ink-muted)] block">
              Share link
            </label>
            <div className="flex items-center gap-2">
              <div className="flex-1 bg-[var(--surface-elevated)] border border-[var(--surface-border)] rounded-xl px-3 py-2 text-xs font-mono text-[var(--ink-primary)] truncate select-all">
                {shareUrl}
              </div>
              <button
                type="button"
                onClick={handleCopy}
                className={`h-9 px-3 rounded-xl border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer active:scale-95 shrink-0 ${
                  copied
                    ? "bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]"
                    : "bg-[var(--surface-card)] hover:bg-[var(--surface-elevated)] text-[var(--ink-primary)] border-[var(--surface-border)] hover:border-[var(--brand-border)]"
                }`}
                title="Copy share link to clipboard"
              >
                {copied ? (
                  <>
                    <CheckIcon className="w-3.5 h-3.5 shrink-0" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <CopyIcon className="w-3.5 h-3.5 shrink-0" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Native Web Share Button (if supported on mobile/tablet) */}
          {canWebShare && (
            <button
              type="button"
              onClick={handleNativeShare}
              className="w-full py-2.5 px-4 bg-[var(--accent-primary)] hover:bg-[var(--brand-accent-hover)] text-white text-xs font-medium rounded-xl active:scale-[0.99] transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <ShareIcon className="w-3.5 h-3.5 shrink-0" />
              <span>Share via WhatsApp, Messages, or Apps</span>
            </button>
          )}

          {/* QR Code Container */}
          <div className="p-4 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-elevated)]/50 flex flex-col items-center justify-center text-center space-y-2.5">
            {qrDataUrl ? (
              <div className="p-2.5 bg-white rounded-xl shadow-2xs border border-zinc-200 dark:border-zinc-800">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrDataUrl}
                  alt={`QR code for ${headline}`}
                  className="w-36 h-36 object-contain block"
                />
              </div>
            ) : (
              <div className="w-36 h-36 bg-[var(--surface-ground)] animate-pulse rounded-xl" />
            )}
            <div className="space-y-0.5">
              <span className="text-xs font-semibold text-[var(--ink-primary)] block">
                Instant Mobile Scan
              </span>
              <p className="text-[11px] text-[var(--ink-muted)] max-w-xs leading-normal">
                Scan with any phone camera to instantly open and save this timetable.
              </p>
            </div>
          </div>

          {/* Privacy Note */}
          <p className="text-[10.5px] text-[var(--ink-faint)] text-center leading-relaxed">
            Shared links contain only cohort and course selections. No personal data or accounts required.
          </p>
        </div>
    </ResponsiveSheet>
  );
}
