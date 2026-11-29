"use client";

import { DotsIcon, PencilIcon, SparklesIcon, TrashIcon } from "@oku/ui";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@oku/ui/menu";
import type { ReactElement } from "react";
import { useState } from "react";

export interface MaterialRowMenuProps {
  name: string;
  canEditWithAi: boolean;
  onEdit: () => void;
  onEditWithAi: () => void;
  onDelete: () => void;
}

export const MaterialRowMenu = ({
  name,
  canEditWithAi,
  onEdit,
  onEditWithAi,
  onDelete,
}: MaterialRowMenuProps): ReactElement => {
  const [confirming, setConfirming] = useState(false);

  return (
    <DropdownMenu
      // The page already reserves a scrollbar gutter. A modal menu adds body
      // padding for that same gutter and the right column shrinks.
      modal={false}
      onOpenChange={(open) => {
        if (!open) setConfirming(false);
      }}
    >
      <DropdownMenuTrigger
        aria-label={`Actions for ${name}`}
        className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center self-center text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] data-[state=open]:bg-[var(--bg-hover)] data-[state=open]:text-[var(--text-primary)]"
      >
        <DotsIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" aria-label={`Actions for ${name}`}>
        {confirming ? (
          <>
            <DropdownMenuItem
              className="text-[var(--accent-primary)]"
              label={
                <span className="inline-flex items-center gap-2">
                  <TrashIcon />
                  Delete {name}
                </span>
              }
              onSelect={onDelete}
            />
            <DropdownMenuItem label="Cancel" onSelect={() => setConfirming(false)} />
          </>
        ) : (
          <>
            <DropdownMenuItem
              label={
                <span className="inline-flex items-center gap-2">
                  <PencilIcon />
                  Edit
                </span>
              }
              onSelect={onEdit}
            />
            <DropdownMenuItem
              label={
                <span className="inline-flex items-center gap-2">
                  <SparklesIcon />
                  Edit with AI
                </span>
              }
              disabled={!canEditWithAi}
              className="data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50"
              onSelect={onEditWithAi}
            />
            <DropdownMenuItem
              className="text-[var(--accent-primary)]"
              label={
                <span className="inline-flex items-center gap-2">
                  <TrashIcon />
                  Delete
                </span>
              }
              onSelect={(event) => {
                event.preventDefault();
                setConfirming(true);
              }}
            />
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
