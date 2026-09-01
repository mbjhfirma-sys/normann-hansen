import { HTMLAttributes } from "react";
import { clsx } from "clsx";

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={clsx("bg-surface-container-lowest rounded-xl shadow-sm border border-surface-variant", className)}
      {...props}
    />
  );
}
