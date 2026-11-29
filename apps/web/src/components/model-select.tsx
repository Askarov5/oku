"use client";

import { Notice, fieldClass } from "@oku/ui";
import type { ReactElement } from "react";
import {
  providerLabel,
  PROVIDERS,
  type ModelOption,
  type ProviderId,
} from "@/lib/extraction-model";

export interface ModelSelectProps {
  options: ModelOption[];
  value: string;
  loading?: boolean;
  listed?: boolean;
  disabled?: boolean;
  /** When true and value is empty, show a disabled "Choose a model" option. */
  requireChoice?: boolean;
  /** Class on the wrapping label. Default matches dialog forms. */
  className?: string;
  selectClassName?: string;
  onChange: (value: string) => void;
}

const groupsFor = (
  options: ModelOption[],
): Array<{ provider: ProviderId; options: ModelOption[] }> =>
  PROVIDERS.flatMap((provider) => {
    const group = options.filter((option) => option.provider === provider);
    return group.length === 0 ? [] : [{ provider, options: group }];
  });

/** Provider-grouped model picker shared by extraction and lesson generate flows. */
export const ModelSelect = ({
  options,
  value,
  loading = false,
  listed = true,
  disabled = false,
  requireChoice = true,
  className = "block text-sm",
  selectClassName = `${fieldClass} mt-1.5 font-mono`,
  onChange,
}: ModelSelectProps): ReactElement => (
  <>
    <label className={className}>
      <span className="font-medium">Model</span>
      <select
        className={selectClassName}
        value={value}
        disabled={disabled || loading}
        required
        onChange={(event) => onChange(event.target.value)}
      >
        {loading ? <option value="">Loading…</option> : null}
        {!loading && requireChoice ? (
          <option value="" disabled>
            Choose a model
          </option>
        ) : null}
        {groupsFor(options).map((group) => (
          <optgroup key={group.provider} label={providerLabel(group.provider)}>
            {group.options.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </label>
    {!loading && !listed ? (
      <Notice>
        Google&apos;s model list could not be loaded, so only a few known models
        are shown.
      </Notice>
    ) : null}
  </>
);
