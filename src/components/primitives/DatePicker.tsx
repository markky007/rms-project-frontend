import React, { lazy, Suspense } from "react";

export interface DatePickerProps {
  id: string;
  value: string; // "YYYY-MM-DD" or ""
  onChange: (value: string) => void;
  required?: boolean;
  /** Month to open on while no date is picked, "YYYY-MM-DD". */
  openOn?: string;
  className?: string;
}

// The calendar is large and only two screens need it, so it loads when one of them shows the field.
// A failed load (offline, or renamed by a deploy) falls back to the browser's own date field.
const DatePickerPopover = lazy(() =>
  import("./DatePickerPopover").catch(() => ({
    default: ({ onChange, openOn, ...props }: DatePickerProps) => (
      <input type="date" {...props} onChange={(e) => onChange(e.target.value)} />
    ),
  })),
);

export const DatePicker: React.FC<DatePickerProps> = (props) => (
  <Suspense fallback={<div className={`skeleton ${props.className ?? ""}`}>0</div>}>
    <DatePickerPopover {...props} />
  </Suspense>
);

export default DatePicker;
