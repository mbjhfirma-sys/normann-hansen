"use client";

import { useState } from "react";
import { loginAction } from "./actions";

export default function LoginPage() {
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-container-padding">
      <form
        className="w-full max-w-sm bg-surface-container-lowest border border-outline-variant rounded-xl p-container-padding space-y-4"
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
    </div>
  );
}
