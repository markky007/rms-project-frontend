import React, { createContext, useContext, useCallback } from "react";
import type { ReactNode } from "react";
import { toast } from "sonner";

export type AlertType = "success" | "error" | "warning" | "info";

export interface AlertConfig {
  message: string;
  type?: AlertType;
  duration?: number;
}

interface AlertContextType {
  showAlert: (config: AlertConfig) => void;
}

const AlertContext = createContext<AlertContextType | undefined>(undefined);

export const AlertProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  const showAlert = useCallback(
    ({ message, type = "info", duration = 3000 }: AlertConfig) => {
      toast[type](message, {
        // One shared id: a new alert replaces the one on screen.
        id: "toast-alert",
        duration: duration === 0 ? Infinity : duration,
      });
    },
    [],
  );

  return (
    <AlertContext.Provider value={{ showAlert }}>
      {children}
    </AlertContext.Provider>
  );
};

export const useAlert = (): AlertContextType => {
  const context = useContext(AlertContext);
  if (!context) {
    throw new Error("useAlert must be used within an AlertProvider");
  }
  return context;
};
