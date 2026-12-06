"use client";

import React from "react";

interface HoverZoomFrameProps {
  src: string;
  alt: string;
  className?: string;
  caption?: string;
  reducedMotion?: boolean;
  yawDeg?: number;
  pitchDeg?: number;
}

export function HoverZoomFrame({
  src,
  alt,
  className = "",
  caption,
  reducedMotion = false,
  yawDeg = 0,
  pitchDeg = 0,
}: HoverZoomFrameProps) {
  return (
    <figure
      className={`group relative overflow-hidden rounded-xl border border-slate-300/40 bg-slate-900/10 m-0 ${className}`}
      style={{
        perspective: "900px",
      }}
    >
      <div
        style={{
          width: "100%",
          height: "100%",
          transformStyle: "preserve-3d",
          transform: `rotateX(${pitchDeg}deg) rotateY(${yawDeg}deg)`,
          transition: reducedMotion
            ? "none"
            : "transform 400ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        <img
          src={src}
          alt={alt}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            display: "block",
            transform: "scale(1.12)",
            transition: reducedMotion
              ? "none"
              : "transform 400ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
          className={reducedMotion ? "" : "group-hover:scale-[1.22]"}
        />
      </div>

      {caption ? (
        <figcaption
          style={{
            position: "absolute",
            left: 10,
            bottom: 10,
            padding: "4px 10px",
            borderRadius: 9999,
            fontSize: 11,
            fontWeight: 600,
            backgroundColor: "rgba(15, 23, 42, 0.72)",
            color: "#FFFFFF",
            backdropFilter: "blur(6px)",
            pointerEvents: "none",
          }}
        >
          {caption}
        </figcaption>
      ) : null}
    </figure>
  );
}