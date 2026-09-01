import { ButtonHTMLAttributes, forwardRef } from "react";
import { clsx } from "clsx";

type ButtonVariant = "primary" | "secondary" | "danger";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary: "bg-primary text-on-primary hover:bg-on-primary-fixed-variant",
  secondary: "bg-surface border border-outline-variant text-on-surface-variant hover:bg-surface-container",
  danger: "text-error hover:bg-error-container",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", className, ...props },
  ref
) {
  return (
    <button
      ref={ref}
      className={clsx(
        "px-4 py-2 rounded-lg font-title-lg text-title-lg transition-colors shadow-sm",
        variantClasses[variant],
        className
      )}
      {...props}
    />
  );
});
