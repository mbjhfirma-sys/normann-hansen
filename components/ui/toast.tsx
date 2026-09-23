"use client";

import { createContext, useCallback, useContext, useState, ReactNode } from "react";

type ToastVariant = "success" | "error";
type Toast = { id: string; message: string; variant: ToastVariant };

const ToastContext = createContext<{ showToast: (message: string, variant?: ToastVariant) => void } | null>(null);

// crypto.randomUUID() is only available in secure contexts (HTTPS or
// localhost) - carpenters reach this app over plain HTTP via a LAN IP on
// their phones, where it's undefined and throws. A toast id only needs to be
// unique within this tab's lifetime, not cryptographically random.
let toastIdCounter = 0;
function nextToastId(): string {
  toastIdCounter += 1;
  return `${Date.now()}-${toastIdCounter}`;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const showToast = useCallback((message: string, variant: ToastVariant = "success") => {
    const id = nextToastId();
    setToasts((prev) => [...prev, { id, message, variant }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className="fixed bottom-4 right-4 flex flex-col gap-2 z-50">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={
              toast.variant === "success"
                ? "bg-primary text-on-primary px-6 py-3 rounded-lg shadow-lg font-title-lg text-title-lg"
                : "bg-error text-on-error px-6 py-3 rounded-lg shadow-lg font-title-lg text-title-lg"
            }
          >
            {toast.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within a ToastProvider");
  return ctx;
}
