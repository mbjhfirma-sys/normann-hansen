"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Baloo_2, Nunito_Sans } from "next/font/google";
import { LoginLoader } from "@/components/login-loader";
import { loginAction } from "./actions";

const baloo = Baloo_2({ subsets: ["latin"], weight: ["600", "700"], variable: "--font-baloo" });
const nunito = Nunito_Sans({ subsets: ["latin"], weight: ["400", "600", "700"], variable: "--font-nunito" });

const DEV_ACCOUNTS = [
  { label: "Micheal (ejer)", email: "martin@normann-hansen.dk", password: "owner123" },
  { label: "Mads Jensen (tømrer)", email: "mads.jensen@normann-hansen.dk", password: "carpenter123" },
  { label: "Peter Hansen (tømrer)", email: "peter.hansen@normann-hansen.dk", password: "carpenter123" },
  { label: "Jonas Nielsen (tømrer)", email: "jonas.nielsen@normann-hansen.dk", password: "carpenter123" },
  { label: "Anders Larsen (tømrer)", email: "anders.larsen@normann-hansen.dk", password: "carpenter123" },
  { label: "Thomas Berg (tømrer)", email: "thomas.berg@normann-hansen.dk", password: "carpenter123" },
  { label: "Lars Moller (tømrer)", email: "lars.moller@normann-hansen.dk", password: "carpenter123" },
];

const inputClasses =
  "h-[52px] w-full rounded-2xl border-2 border-[#FBE4CE] bg-[#FFFAF3] px-[18px] text-[15px] text-[#3A2A1E] outline-none placeholder:text-[#C9B49C] focus:border-[#F6A309]";

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loggedIn, setLoggedIn] = useState(false);

  async function handleQuickLogin(email: string, password: string) {
    const formData = new FormData();
    formData.set("email", email);
    formData.set("password", password);
    const result = await loginAction(formData);
    if (result.error) setError(result.error);
    else setLoggedIn(true);
  }

  if (loggedIn) {
    return <LoginLoader onFinished={() => router.push("/")} />;
  }

  return (
    <div
      className={`${baloo.variable} ${nunito.variable} relative flex min-h-screen items-center justify-center overflow-hidden px-6 py-12`}
      style={{
        background: "linear-gradient(160deg, #FFF3DC 0%, #FDE0C8 45%, #FBCDBE 100%)",
        fontFamily: "var(--font-nunito)",
      }}
    >
      <div
        className="pointer-events-none absolute rounded-full"
        style={{ width: 440, height: 440, right: -120, top: -140, background: "#F6A309", opacity: 0.14 }}
      />
      <div
        className="pointer-events-none absolute rounded-full"
        style={{ width: 520, height: 520, left: -180, bottom: -220, background: "#ED0913", opacity: 0.08 }}
      />

      <div className="relative flex w-full max-w-[420px] flex-col items-center gap-6">
      <div className="flex w-full flex-col items-center gap-8 rounded-[32px] bg-white px-11 py-12 shadow-[0_30px_60px_-20px_rgba(214,72,15,0.25)]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.svg" alt="Normann & Hansen" className="h-16 w-auto" />

        <div className="text-center">
          <h1
            className="mb-2 text-[30px] leading-tight font-bold text-[#3A2A1E]"
            style={{ fontFamily: "var(--font-baloo)" }}
          >
            Hej Gutter!
          </h1>
          <p className="text-[15px] leading-relaxed text-[#8A7A6C]">Log ind for at komme i gang med dagen.</p>
        </div>

        <form
          className="flex w-full flex-col gap-[18px]"
          action={async (formData) => {
            const result = await loginAction(formData);
            if (result.error) setError(result.error);
            else setLoggedIn(true);
          }}
        >
          <div className="flex flex-col gap-1.5">
            <label className="text-[13px] font-bold text-[#3A2A1E]">Email</label>
            <input name="email" type="email" required placeholder="dig@normann-hansen.dk" className={inputClasses} />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-[13px] font-bold text-[#3A2A1E]">Adgangskode</label>
            <input name="password" type="password" required placeholder="••••••••" className={inputClasses} />
          </div>
          {error && <p className="text-[14px] text-[#C4160D]">{error}</p>}
          <button
            type="submit"
            className="mt-2 h-14 rounded-[18px] bg-[#ED0913] text-[16px] font-semibold text-white shadow-[0_14px_24px_-10px_rgba(237,9,19,0.55)] transition-opacity hover:opacity-90"
            style={{ fontFamily: "var(--font-baloo)" }}
          >
            Log ind
          </button>
        </form>
      </div>

      {process.env.NODE_ENV === "development" && (
        <div className="w-full rounded-2xl bg-white/90 p-5 shadow-[0_20px_40px_-20px_rgba(214,72,15,0.25)] backdrop-blur-sm">
          <p className="mb-2 text-[11px] font-bold tracking-wide text-[#8A7A6C] uppercase">Dev: hurtig login</p>
          <div className="grid grid-cols-1 gap-1">
            {DEV_ACCOUNTS.map((account) => (
              <button
                key={account.email}
                type="button"
                onClick={() => handleQuickLogin(account.email, account.password)}
                className="rounded-xl border border-[#FBE4CE] px-3 py-2 text-left text-[14px] text-[#3A2A1E] hover:bg-[#FFFAF3]"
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
