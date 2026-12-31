import React from "react";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "danger" | "ghost";
  size?: "sm" | "md" | "lg";
  isLoading?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = "primary",
  size = "md",
  isLoading = false,
  className = "",
  disabled,
  ...props
}) => {
  const baseClasses =
    "relative inline-flex items-center justify-center font-sans font-medium rounded-md transition-all duration-150 focus-visible:outline-none focus-visible:ring-focus focus-visible:ring-2 active:scale-95 disabled:opacity-40 disabled:pointer-events-none";

  const sizeClasses = {
    sm: "px-3 py-1.5 text-xs max-lg:py-2 max-lg:px-4 max-lg:text-sm",
    md: "px-5 py-2.5 text-sm max-lg:py-3.5 max-lg:px-6 max-lg:text-sm max-lg:min-h-[44px]",
    lg: "px-6 py-3.5 text-base max-lg:py-4 max-lg:px-8 max-lg:text-base max-lg:min-h-[48px]",
  };

  const variantClasses = {
    primary:
      "bg-primary text-white hover:bg-primary-hover hover:-translate-y-0.5 hover:shadow-medium active:translate-y-0 active:bg-primary-active focus-visible:ring-primary/20",
    secondary:
      "bg-surface text-ink border border-border hover:border-ink/20 hover:bg-surface/80 focus-visible:ring-primary/20",
    danger:
      "bg-error text-white hover:bg-error-light hover:opacity-90 active:bg-error focus-visible:ring-error/25",
    ghost:
      "bg-transparent text-primary hover:bg-surface active:bg-surface/80 focus-visible:ring-primary/20",
  };

  const isDisabled = disabled || isLoading;

  return (
    <button
      className={`${baseClasses} ${sizeClasses[size]} ${variantClasses[variant]} ${className}`}
      disabled={isDisabled}
      aria-busy={isLoading}
      aria-disabled={isDisabled}
      {...props}
    >
      {isLoading ? (
        <>
          <svg
            aria-hidden="true"
            className="animate-spin absolute left-1/2 top-1/2 -ml-2 -mt-2 h-4 w-4 text-current"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
          {/* Hidden, not removed: the label keeps the button at its size. */}
          <span className="contents invisible">{children}</span>
          <span className="sr-only">กำลังโหลด...</span>
        </>
      ) : (
        children
      )}
    </button>
  );
};
export default Button;
