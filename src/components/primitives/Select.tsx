import { lazy, Suspense } from "react";
import { ChevronDown } from "lucide-react";
import { dotClass, type Tone } from "./tone";

export interface SelectOption<T> {
  value: T;
  label: string;
  dot?: Tone;
}

export interface SelectProps<T> {
  value: T;
  onChange: (value: T) => void;
  options: SelectOption<T>[];
  /** Shown while `value` matches no option, which also fails `required`. */
  placeholder?: string;
  id?: string;
  required?: boolean;
  disabled?: boolean;
  size?: "md" | "sm";
  className?: string;
  "aria-label"?: string;
}

export const selectTriggerClass = ({ size = "md", className = "" }: { size?: "md" | "sm"; className?: string }) =>
  `inline-flex items-center justify-between gap-2 rounded-md border border-border bg-white text-left font-sans text-ink cursor-pointer transition-colors duration-150 hover:bg-surface focus:outline-none focus-visible:shadow-focus data-[disabled]:cursor-not-allowed data-[disabled]:opacity-60 ${
    size === "sm" ? "h-9 lg:h-8 px-2.5 text-xs font-medium" : "min-h-[44px] lg:min-h-[38px] px-3 text-base lg:text-sm"
  } ${className}`;

export const Dot = ({ tone }: { tone: Tone }) => (
  <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${dotClass[tone]}`} />
);

export function SelectTriggerContent({ selected, placeholder }: { selected?: SelectOption<unknown>; placeholder?: string }) {
  return (
    <>
      <span className="flex min-w-0 items-center gap-2">
        {selected?.dot && <Dot tone={selected.dot} />}
        <span className={`truncate ${selected ? "" : "text-muted"}`}>{selected?.label ?? placeholder}</span>
      </span>
      <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 text-muted" />
    </>
  );
}

// The popup library loads after the page does. A failed load (offline, or renamed by a deploy)
// falls back to the browser's own select.
const SelectPopover = lazy(() =>
  import("./SelectPopover").catch(() => ({
    default: ({ options, value, onChange, placeholder, size: _size, className, ...props }: SelectProps<any>) => (
      <select
        {...props}
        value={String(value ?? "")}
        onChange={(e) => onChange(options.find((o) => String(o.value ?? "") === e.target.value)?.value)}
        className={selectTriggerClass({ className })}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={String(o.value)} value={String(o.value ?? "")}>
            {o.label}
          </option>
        ))}
      </select>
    ),
  })),
);

export default function Select<T extends string | number | null>(props: SelectProps<T>) {
  const selected = props.options.find((option) => option.value === props.value);
  return (
    <Suspense
      fallback={
        <button type="button" aria-label={props["aria-label"]} className={selectTriggerClass(props)}>
          <SelectTriggerContent selected={selected} placeholder={props.placeholder} />
        </button>
      }
    >
      <SelectPopover {...(props as unknown as SelectProps<any>)} />
    </Suspense>
  );
}
