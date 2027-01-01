import React from "react";
import { CircleCheck, CircleX, Info, TriangleAlert } from "lucide-react";
import { Toaster } from "sonner";

// The bar height is only defined at the widths where the bottom tab bar shows.
const offset = {
  bottom: "calc(var(--mobile-bottom-bar-height, 0px) + var(--mobile-safe-area-bottom, 0px) + 16px)",
};

const AlertDialog: React.FC = () => {
  return (
    <Toaster
      position="bottom-center"
      offset={offset}
      mobileOffset={offset}
      containerAriaLabel="การแจ้งเตือน"
      icons={{
        success: <CircleCheck className="h-4 w-4 text-success" />,
        error: <CircleX className="h-4 w-4 text-error" />,
        warning: <TriangleAlert className="h-4 w-4 text-warning" />,
        info: <Info className="h-4 w-4 text-info" />,
      }}
      style={
        {
          "--normal-bg": "var(--color-surface-raised)",
          "--normal-text": "var(--color-ink)",
          "--normal-border": "var(--color-border)",
          "--border-radius": "var(--rounded-md)",
          fontFamily: "inherit",
        } as React.CSSProperties
      }
    />
  );
};

export default AlertDialog;
