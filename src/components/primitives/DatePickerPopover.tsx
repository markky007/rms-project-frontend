import React, { useState } from "react";
import { Popover } from "@base-ui/react/popover";
import { DayPicker, th } from "@daypicker/buddhist";
import { CalendarDays } from "lucide-react";
import { fromIsoDate, toIsoDate } from "../../utils/isoDate";
import type { DatePickerProps } from "./DatePicker";
import Select from "./Select";

type DropdownProps = React.ComponentProps<
  NonNullable<NonNullable<React.ComponentProps<typeof DayPicker>["components"]>["Dropdown"]>
>;

// DayPicker expects a <select> change event and only reads `target.value` from it.
const CaptionDropdown = ({ options = [], value, onChange, "aria-label": ariaLabel }: DropdownProps) => (
  <Select
    aria-label={ariaLabel}
    size="sm"
    className="max-lg:h-11"
    value={Number(value)}
    options={options.filter((option) => !option.disabled)}
    onChange={(next) => onChange?.({ target: { value: String(next) } } as React.ChangeEvent<HTMLSelectElement>)}
  />
);

export const DatePickerPopover: React.FC<DatePickerProps> = ({
  id,
  value,
  onChange,
  required,
  openOn,
  className = "",
}) => {
  const [open, setOpen] = useState(false);
  const selected = fromIsoDate(value);
  const thisYear = new Date().getFullYear();

  return (
    <div className="relative">
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger
          id={id}
          type="button"
          className={`flex items-center justify-between gap-2 text-left bg-white cursor-pointer ${className}`}
        >
          <span className={selected ? "" : "text-muted"}>
            {selected
              ? selected.toLocaleDateString("th-TH", { day: "numeric", month: "long", year: "numeric" })
              : "เลือกวันที่"}
          </span>
          <CalendarDays aria-hidden="true" className="h-4 w-4 flex-shrink-0 text-muted" />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner
            sideOffset={6}
            align="start"
            collisionPadding={8}
            // Above or below the field, never beside it where it would cover the next one.
            collisionAvoidance={{ side: "flip", align: "shift", fallbackAxisSide: "none" }}
            className="z-tooltip"
          >
            <Popover.Popup className="rms-calendar max-h-[var(--available-height)] overflow-y-auto rounded-lg border border-border bg-white p-3 shadow-elevated font-sans text-sm text-ink focus:outline-none">
              <DayPicker
                mode="single"
                required
                autoFocus
                captionLayout="dropdown"
                components={{ Dropdown: CaptionDropdown }}
                numerals="latn"
                locale={th}
                startMonth={new Date(thisYear - 10, 0)}
                endMonth={new Date(thisYear + 10, 11)}
                defaultMonth={selected ?? fromIsoDate(openOn ?? "")}
                selected={selected}
                onSelect={(date: Date) => {
                  onChange(toIsoDate(date));
                  setOpen(false);
                }}
              />
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
      {/* The browser only enforces "required" on a real field; this one is invisible. */}
      {required && (
        <input
          tabIndex={-1}
          aria-hidden="true"
          required
          value={value}
          onChange={() => {}}
          className="absolute bottom-0 left-4 h-px w-px opacity-0 pointer-events-none"
        />
      )}
    </div>
  );
};

export default DatePickerPopover;
