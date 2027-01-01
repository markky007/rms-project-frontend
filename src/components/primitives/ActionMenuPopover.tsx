import { Menu } from "@base-ui/react/menu";
import { MenuTriggerIcon, menuTriggerClass, type ActionMenuProps } from "./ActionMenu";
import { popupClass, popupItemClass } from "./popup";

export default function ActionMenuPopover({ label, actions, busy = false, className }: ActionMenuProps) {
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger aria-label={label} disabled={busy} className={menuTriggerClass(className)}>
        <MenuTriggerIcon busy={busy} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={6} align="end" collisionPadding={8} className="z-tooltip">
          <Menu.Popup className={`${popupClass} min-w-48`}>
            {actions.map(
              (action) =>
                action && (
                  <Menu.Item
                    key={action.label}
                    onClick={action.onSelect}
                    className={`${popupItemClass} ${action.danger ? "text-error" : ""}`}
                  >
                    <action.icon aria-hidden="true" className="h-4 w-4 shrink-0" />
                    {action.label}
                  </Menu.Item>
                ),
            )}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
