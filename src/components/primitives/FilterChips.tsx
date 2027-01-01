import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import type { ReactNode } from "react";
import { Dot } from "./Select";
import type { Tone } from "./tone";

export interface ChipOption<T extends string> {
  value: T;
  label: string;
  count?: ReactNode;
  tone?: Tone;
}

/** One-of-many list filter, drawn as a single segmented track. Scrolls sideways on a narrow screen. */
export function FilterChips<T extends string>({
  value,
  onChange,
  options,
  "aria-label": ariaLabel,
}: {
  value: T;
  onChange: (value: T) => void;
  options: ChipOption<T>[];
  "aria-label": string;
}) {
  return (
    // The frame is the scroller, so its rounded corners stay whole when the chips overflow.
    <div className="w-fit max-w-full overflow-x-auto rounded-lg border border-border-subtle bg-surface [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <ToggleGroup
        aria-label={ariaLabel}
        value={[value]}
        // Pressing the selected chip again reports nothing selected; a filter always has one.
        onValueChange={(next) => {
          if (next[0] !== undefined) onChange(next[0] as T);
        }}
        className="flex w-max gap-1 p-1"
      >
        {options.map((option) => (
          <Toggle
            key={option.value}
            value={option.value}
            className="inline-flex min-h-[44px] shrink-0 cursor-pointer select-none items-center gap-2 whitespace-nowrap rounded-md px-3 font-sans text-sm font-medium text-muted transition-colors duration-150 hover:text-ink focus:outline-none focus-visible:shadow-focus data-[pressed]:bg-white data-[pressed]:text-ink data-[pressed]:shadow-low lg:min-h-8"
          >
            {option.tone && <Dot tone={option.tone} />}
            {option.label}
            {option.count !== undefined && (
              <span className="text-xs font-normal tabular-nums text-muted">{option.count}</span>
            )}
          </Toggle>
        ))}
      </ToggleGroup>
    </div>
  );
}
