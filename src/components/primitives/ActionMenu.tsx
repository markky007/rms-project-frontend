import { lazy, Suspense } from "react";
import { Ellipsis, Loader2, type LucideIcon } from "lucide-react";

export interface Action {
  label: string;
  icon: LucideIcon;
  onSelect: () => void;
  danger?: boolean;
}

export interface ActionMenuProps {
  /** Names the row for screen readers, e.g. "ตัวเลือกของห้อง 12". */
  label: string;
  actions: (Action | false | null | undefined)[];
  busy?: boolean;
  className?: string;
}

export const menuTriggerClass = (className = "") =>
  `inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-transparent text-muted cursor-pointer transition-colors duration-150 hover:bg-surface hover:text-ink data-[popup-open]:border-border data-[popup-open]:bg-surface data-[popup-open]:text-ink focus:outline-none focus-visible:shadow-focus max-lg:h-11 max-lg:w-11 ${className}`;

export const MenuTriggerIcon = ({ busy }: { busy?: boolean }) =>
  busy ? (
    <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
  ) : (
    <Ellipsis aria-hidden="true" className="h-4 w-4" />
  );

// The popup library loads after the page does. A failed load falls back to a native select of the
// same actions, so no row loses them.
const ActionMenuPopover = lazy(() =>
  import("./ActionMenuPopover").catch(() => ({
    default: ({ label, actions, busy, className }: ActionMenuProps) => (
      <select
        aria-label={label}
        disabled={busy}
        value=""
        onChange={(e) => {
          const chosen = actions.find((a): a is Action => Boolean(a) && (a as Action).label === e.target.value);
          chosen?.onSelect();
        }}
        className={menuTriggerClass(className)}
      >
        <option value="">…</option>
        {actions.map((a) => a && <option key={a.label}>{a.label}</option>)}
      </select>
    ),
  })),
);

/** The "…" button at the end of a row, opening an icon + label menu. */
export default function ActionMenu(props: ActionMenuProps) {
  return (
    <Suspense
      fallback={
        <button type="button" aria-label={props.label} className={menuTriggerClass(props.className)}>
          <MenuTriggerIcon busy={props.busy} />
        </button>
      }
    >
      <ActionMenuPopover {...props} />
    </Suspense>
  );
}
