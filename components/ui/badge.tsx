import { HTMLAttributes } from "react";
import { clsx } from "clsx";

type BadgeVariant = "primary" | "neutral" | "error" | "success";

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const variantClasses: Record<BadgeVariant, string> = {
  primary: "bg-primary/10 text-primary",
  neutral: "bg-surface-container-high text-on-surface-variant",
  error: "bg-error-container text-on-error-container",
  success: "bg-[#e6f4ea] text-[#137333]",
};

export function Badge({ variant = "neutral", className, ...props }: BadgeProps) {
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-label-md text-label-md",
        variantClasses[variant],
        className
      )}
      {...props}
    />
  );
}
