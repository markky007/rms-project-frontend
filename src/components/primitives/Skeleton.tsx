import React from "react";

// Same size as the content by construction: put the real element's classes on a
// placeholder with sample text, and the `skeleton` class paints it as a bar.
export const Sk: React.FC<{ className?: string; children?: React.ReactNode }> = ({
  className = "",
  children,
}) => (
  <span aria-hidden="true" className={`skeleton ${className}`}>
    {children}
  </span>
);

export const Repeat: React.FC<{ times: number; children: React.ReactNode }> = ({
  times,
  children,
}) => (
  <>
    {Array.from({ length: times }, (_, i) => (
      <React.Fragment key={i}>{children}</React.Fragment>
    ))}
  </>
);

export const LoadingStatus: React.FC<{ label: string }> = ({ label }) => (
  <span role="status" className="sr-only">
    {label}
  </span>
);
