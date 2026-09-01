"use client";

import { useState } from "react";
import { loginAction } from "./actions";

const DEV_ACCOUNTS = [
  { label: "Martin (ejer)", email: "martin@normann-hansen.dk", password: "owner123" },
  { label: "Mads Jensen (tømrer)", email: "mads.jensen@normann-hansen.dk", password: "carpenter123" },
  { label: "Peter Hansen (tømrer)", email: "peter.hansen@normann-hansen.dk", password: "carpenter123" },
  { label: "Jonas Nielsen (tømrer)", email: "jonas.nielsen@normann-hansen.dk", password: "carpenter123" },
  { label: "Anders Larsen (tømrer)", email: "anders.larsen@normann-hansen.dk", password: "carpenter123" },
  { label: "Thomas Berg (tømrer)", email: "thomas.berg@normann-hansen.dk", password: "carpenter123" },
  { label: "Lars Moller (tømrer)", email: "lars.moller@normann-hansen.dk", password: "carpenter123" },
];

export default function LoginPage() {
  const [error, setError] = useState<string | null>(null);

  async function handleQuickLogin(email: string, password: string) {
    const formData = new FormData();
    formData.set("email", email);
    formData.set("password", password);
    const result = await loginAction(formData);
    if (result.error) setError(result.error);
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-container-padding">
      <div className="w-full max-w-sm space-y-4">
        <form
          className="bg-surface-container-lowest border border-outline-variant rounded-xl p-container-padding space-y-4"
          action={async (formData) => {
            const result = await loginAction(formData);
            if (result.error) setError(result.error);
          }}
        >
          <h1 className="font-headline-md text-headline-md text-on-surface">Normann &amp; Hansen</h1>
          <div>
            <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Email</label>
            <input
              name="email"
              type="email"
              required
              className="w-full bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-2 font-body-md text-body-md focus:outline-none focus:border-primary"
            />
          </div>
          <div>
            <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Adgangskode</label>
            <input
              name="password"
              type="password"
              required
              className="w-full bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-2 font-body-md text-body-md focus:outline-none focus:border-primary"
            />
          </div>
          {error && <p className="font-body-md text-body-md text-error">{error}</p>}
          <button
            type="submit"
            className="w-full bg-primary text-on-primary rounded-lg py-2 font-title-lg text-title-lg"
          >
            Log ind
          </button>
        </form>
        {process.env.NODE_ENV === "development" && (
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-container-padding space-y-2">
            <p className="font-label-md text-label-md text-on-surface-variant uppercase">Dev: hurtig login</p>
            <div className="grid grid-cols-1 gap-1">
              {DEV_ACCOUNTS.map((account) => (
                <button
                  key={account.email}
                  type="button"
                  onClick={() => handleQuickLogin(account.email, account.password)}
                  className="text-left px-3 py-2 rounded-lg border border-outline-variant text-on-surface-variant hover:bg-surface-container font-body-md text-body-md"
                >
                  {account.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
