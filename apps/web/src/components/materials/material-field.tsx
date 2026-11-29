import type { ReactElement, ReactNode } from "react";

export interface MaterialFieldProps {
  label: string;
  className?: string;
  children: ReactNode;
}

/** Label and control used by the upload form and the generate studio. */
export const MaterialField = ({
  label,
  className = "",
  children,
}: MaterialFieldProps): ReactElement => (
  <label className={`grid gap-1.5 text-sm ${className}`.trim()}>
    <span className="font-medium">{label}</span>
    {children}
  </label>
);
