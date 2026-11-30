import {
  cloneElement,
  isValidElement,
  useId,
  type ReactElement,
  type ReactNode,
} from "react";

export interface MaterialFieldProps {
  label: string;
  className?: string;
  children: ReactNode;
}

interface MaterialControlProps {
  id?: string;
}

/** Label and control used by the upload form and the generate studio. */
export const MaterialField = ({
  label,
  className = "",
  children,
}: MaterialFieldProps): ReactElement => {
  const fieldId = useId();
  const existingId = isValidElement<MaterialControlProps>(children)
    ? children.props.id
    : undefined;
  const controlId = existingId ?? fieldId;
  const control = isValidElement<MaterialControlProps>(children)
    ? cloneElement(children, { id: controlId })
    : children;
  return (
    <div className={`grid gap-1.5 text-sm ${className}`.trim()}>
      <label htmlFor={controlId} className="font-medium">
        {label}
      </label>
      {control}
    </div>
  );
};
