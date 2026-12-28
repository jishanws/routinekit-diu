"use client";

import React, { useState } from "react";

interface TeacherAvatarProps {
  photoUrl?: string;
  initials: string;
  name: string;
  size?: "sm" | "md" | "lg";
}

const SIZE_CLASSES = {
  sm: "w-9 h-9 rounded-lg text-[11px]",
  md: "w-10 h-10 rounded-xl text-xs",
  lg: "w-14 h-14 rounded-2xl text-base",
};

export default function TeacherAvatar({
  photoUrl,
  initials,
  name,
  size = "md",
}: TeacherAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const showPhoto = Boolean(photoUrl && !imgFailed);

  return (
    <div
      className={`${SIZE_CLASSES[size]} shrink-0 overflow-hidden border border-[var(--surface-border)] bg-[var(--surface-elevated)] flex items-center justify-center select-none`}
    >
      {showPhoto ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={photoUrl}
          alt={name}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover object-top"
        />
      ) : (
        <span className="font-mono font-semibold text-[var(--accent-text)] tracking-tight">
          {initials}
        </span>
      )}
    </div>
  );
}
