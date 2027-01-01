export type Tone = "success" | "warning" | "error" | "info" | "neutral";

export const dotClass: Record<Tone, string> = {
  success: "bg-success",
  warning: "bg-warning",
  error: "bg-error",
  info: "bg-info",
  neutral: "bg-muted",
};
