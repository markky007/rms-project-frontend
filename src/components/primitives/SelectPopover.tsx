import { Select as BaseSelect } from "@base-ui/react/select";
import { Check } from "lucide-react";
import { popupClass, popupItemClass } from "./popup";
import { Dot, SelectTriggerContent, selectTriggerClass, type SelectProps } from "./Select";

export default function SelectPopover({
  value,
  onChange,
  options,
  placeholder,
  id,
  required,
  disabled,
  size,
  className,
  "aria-label": ariaLabel,
}: SelectProps<string | number | null>) {
  const selected = options.find((option) => option.value === value);

  return (
    <BaseSelect.Root<string | number | null>
      value={selected ? value : null}
      onValueChange={(next) => {
        if (next !== value) onChange(next as string | number | null);
      }}
      required={required}
      disabled={disabled}
      modal={false}
    >
      <BaseSelect.Trigger id={id} aria-label={ariaLabel} className={selectTriggerClass({ size, className })}>
        <SelectTriggerContent selected={selected} placeholder={placeholder} />
      </BaseSelect.Trigger>
      <BaseSelect.Portal>
        <BaseSelect.Positioner
          alignItemWithTrigger={false}
          sideOffset={6}
          align="start"
          collisionPadding={8}
          className="z-tooltip"
        >
          <BaseSelect.Popup className={`${popupClass} min-w-[var(--anchor-width)]`}>
            {options.map((option) => (
              <BaseSelect.Item key={String(option.value)} value={option.value} className={popupItemClass}>
                {option.dot && <Dot tone={option.dot} />}
                <BaseSelect.ItemText className="flex-1">{option.label}</BaseSelect.ItemText>
                <BaseSelect.ItemIndicator className="text-primary">
                  <Check aria-hidden="true" className="h-4 w-4" />
                </BaseSelect.ItemIndicator>
              </BaseSelect.Item>
            ))}
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  );
}
