import React, { useState } from "react";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import { dotClass, type Tone } from "../primitives/tone";
import { initial, nextSort, type SortState } from "../../utils/tableSort";

/** Pair with `sortRows`; `onChange` is where a page goes back to its first page. */
export function useSort(onChange: () => void) {
  const [sort, setSort] = useState<SortState>(null);
  const toggle = (key: string) => {
    setSort(nextSort(sort, key));
    onChange();
  };
  return { sort, toggle };
}

interface SortThProps {
  label: string;
  sortKey: string;
  sort: SortState;
  onSort: (key: string) => void;
}

export function SortTh({ label, sortKey, sort, onSort }: SortThProps) {
  const dir = sort?.key === sortKey ? sort.dir : null;
  const Icon = dir === "asc" ? ArrowUp : dir === "desc" ? ArrowDown : ChevronsUpDown;
  return (
    <th aria-sort={dir === "asc" ? "ascending" : dir === "desc" ? "descending" : undefined}>
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className="flex w-full items-center justify-between gap-2 rounded-sm font-medium cursor-pointer hover:text-ink focus:outline-none focus-visible:shadow-focus"
      >
        {label}
        <Icon aria-hidden="true" className={`h-3.5 w-3.5 shrink-0 ${dir ? "text-ink" : ""}`} />
      </button>
    </th>
  );
}

/** The two-line cell: a value and the quieter detail under it. */
export function TwoLine({ primary, secondary }: { primary: React.ReactNode; secondary?: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="font-medium leading-5 text-ink">{primary}</div>
      {secondary && <div className="text-xs leading-4 text-muted">{secondary}</div>}
    </div>
  );
}

export function Avatar({ name }: { name: string }) {
  return (
    <span
      aria-hidden="true"
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-light text-sm font-semibold text-primary"
    >
      {initial(name)}
    </span>
  );
}

/** A bordered pill with a coloured dot. Pass `className="skeleton"` for its same-size placeholder. */
export function StatusPill({
  tone,
  children,
  className = "",
}: {
  tone: Tone;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex w-fit items-center gap-2 whitespace-nowrap rounded-md border border-border bg-white px-2.5 py-1 text-xs font-medium text-ink ${className}`}
    >
      <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${dotClass[tone]}`} />
      {children}
    </span>
  );
}
