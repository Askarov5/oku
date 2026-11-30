"use client";

import { Notice, Select, type SelectGroup } from "@oku/ui";
import type { ReactElement } from "react";
import { useId } from "react";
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

const toGroups = (
  options: ModelOption[],
): SelectGroup[] =>
  groupsFor(options).map((group) => ({
    label: providerLabel(group.provider),
    options: group.options.map((option) => ({
      value: option.id,
      label: option.label,
    })),
  }));

/** Provider-grouped model picker shared by extraction and lesson generate flows. */
export const ModelSelect = ({
  options,
  value,
  loading = false,
  listed = true,
  disabled = false,
  requireChoice = true,
  className = "block text-sm",
  selectClassName = "mt-1.5 font-mono",
  onChange,
}: ModelSelectProps): ReactElement => {
  const selectId = useId();
  return (
    <>
      <div className={className}>
        <label htmlFor={selectId} className="font-medium">
          Model
        </label>
        <Select
          id={selectId}
          className={selectClassName}
          value={value}
          disabled={disabled || loading}
          required
          placeholder={
            loading ? "Loading…" : requireChoice ? "Choose a model" : undefined
          }
          groups={loading ? undefined : toGroups(options)}
          onChange={onChange}
        />
      </div>
      {!loading && !listed ? (
        <Notice>
          Google&apos;s model list could not be loaded, so only a few known models
          are shown.
        </Notice>
      ) : null}
    </>
  );
};
