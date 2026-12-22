"use client";

import { useRef, useState } from "react";
import { LoginLoader } from "@/components/login-loader";
import { loginAction } from "./actions";

const DEV_ACCOUNTS = [
  { label: "Micheal (ejer)", username: "micheal", password: "Micheal123" },
  { label: "Mads Jensen (tømrer)", username: "mads", password: "carpenter123" },
  { label: "Peter Hansen (tømrer)", username: "peter", password: "carpenter123" },
  { label: "Jonas Nielsen (tømrer)", username: "jonas", password: "carpenter123" },
  { label: "Anders Larsen (tømrer)", username: "anders", password: "carpenter123" },
  { label: "Thomas Berg (tømrer)", username: "thomas", password: "carpenter123" },
  { label: "Lars Moller (tømrer)", username: "lars", password: "carpenter123" },
];

type SubmitState = "idle" | "loading" | "success";

export default function LoginPage() {
  const [error, setError] = useState<string | null>(null);
  const [loggedIn, setLoggedIn] = useState(false);
  const [submitState, setSubmitState] = useState<SubmitState>("idle");
  const [showPassword, setShowPassword] = useState(false);
  const usernameRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  async function submit(username: string, password: string) {
    setError(null);
    setSubmitState("loading");
    const formData = new FormData();
    formData.set("username", username);
    formData.set("password", password);
    const [result] = await Promise.all([
      loginAction(formData),
      new Promise((resolve) => setTimeout(resolve, 650)),
    ]);
    if (result.error) {
      setError(result.error);
      setSubmitState("idle");
    } else {
      setSubmitState("success");
      setTimeout(() => setLoggedIn(true), 450);
    }
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    submit(usernameRef.current?.value ?? "", passwordRef.current?.value ?? "");
  }

  function handleQuickLogin(username: string, password: string) {
    if (usernameRef.current) usernameRef.current.value = username;
    if (passwordRef.current) passwordRef.current.value = password;
    submit(username, password);
  }

  if (loggedIn) {
    // A full navigation, not router.push: router.push is a soft client-side
    // navigation through Next's Router Cache, which can replay a stale
    // unauthenticated render of "/" from before login instead of reading the
    // session cookie the server action just set — producing a blank screen
    // until the user manually reloads. A hard navigation always re-fetches.
    return <LoginLoader onFinished={() => window.location.assign("/")} />;
  }

  return (
    <div className="flex min-h-screen w-full overflow-hidden">
      <style>{`
        @keyframes nh-login-rise-in {
          from { opacity: 0; transform: translateY(14px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes nh-login-fade-in { from { opacity: 0; } to { opacity: 1; } }
        @keyframes nh-login-float-slow {
          0%, 100% { transform: translateY(0) translateX(0); }
          50% { transform: translateY(-14px) translateX(6px); }
        }
        @keyframes nh-login-float-slower {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(18px); }
        }
        @keyframes nh-login-hero-shift {
          0%   { background-position: 20% 15%, 85% 85%, 0% 0%; }
          50%  { background-position: 32% 25%, 70% 72%, 0% 0%; }
          100% { background-position: 20% 15%, 85% 85%, 0% 0%; }
        }
        @keyframes nh-login-sweep {
          0%   { transform: translateX(-120%) rotate(8deg); opacity: 0; }
          15%  { opacity: .35; }
          50%  { opacity: .35; }
          85%  { opacity: 0; }
          100% { transform: translateX(120%) rotate(8deg); opacity: 0; }
        }
        @keyframes nh-login-bounce-1 {
          0%, 100%   { transform: translate(0,0) scale(1,1); }
          18%        { transform: translate(70px,46px) scale(1,1); }
          20%        { transform: translate(74px,48px) scale(1.22,0.8); }
          23%        { transform: translate(72px,46px) scale(0.92,1.1); }
          26%        { transform: translate(64px,42px) scale(1,1); }
          50%        { transform: translate(26px,64px) scale(1,1); }
          68%        { transform: translate(-34px,-22px) scale(1,1); }
          70%        { transform: translate(-40px,-26px) scale(0.82,1.2); }
          73%        { transform: translate(-37px,-24px) scale(1.1,0.9); }
          76%        { transform: translate(-28px,-18px) scale(1,1); }
        }
        @keyframes nh-login-bounce-2 {
          0%, 100%   { transform: translate(0,0) scale(1,1); }
          20%        { transform: translate(-66px,36px) scale(1,1); }
          22%        { transform: translate(-72px,39px) scale(1.2,0.82); }
          25%        { transform: translate(-69px,37px) scale(0.9,1.1); }
          28%        { transform: translate(-60px,32px) scale(1,1); }
          55%        { transform: translate(-40px,-50px) scale(1,1); }
          78%        { transform: translate(24px,40px) scale(1,1); }
          80%        { transform: translate(28px,46px) scale(0.85,1.18); }
          83%        { transform: translate(26px,43px) scale(1.08,0.92); }
          86%        { transform: translate(20px,36px) scale(1,1); }
        }
        @keyframes nh-login-bounce-3 {
          0%, 100%   { transform: translate(0,0) scale(1,1); }
          16%        { transform: translate(50px,-62px) scale(1,1); }
          18%        { transform: translate(55px,-68px) scale(1.2,0.82); }
          21%        { transform: translate(52px,-64px) scale(0.9,1.1); }
          24%        { transform: translate(44px,-56px) scale(1,1); }
          52%        { transform: translate(22px,44px) scale(1,1); }
          75%        { transform: translate(-46px,16px) scale(1,1); }
          77%        { transform: translate(-52px,22px) scale(0.84,1.2); }
          80%        { transform: translate(-49px,19px) scale(1.1,0.9); }
          83%        { transform: translate(-40px,14px) scale(1,1); }
        }
        @keyframes nh-login-bounce-4 {
          0%, 100%   { transform: translate(0,0) scale(1,1); }
          22%        { transform: translate(-56px,-44px) scale(1,1); }
          24%        { transform: translate(-62px,-50px) scale(1.2,0.82); }
          27%        { transform: translate(-59px,-47px) scale(0.9,1.1); }
          30%        { transform: translate(-50px,-40px) scale(1,1); }
          58%        { transform: translate(-16px,62px) scale(1,1); }
          82%        { transform: translate(46px,-28px) scale(1,1); }
          84%        { transform: translate(52px,-34px) scale(0.86,1.18); }
          87%        { transform: translate(49px,-31px) scale(1.08,0.92); }
          90%        { transform: translate(38px,-22px) scale(1,1); }
        }
        .nh-login-hero {
          background:
            radial-gradient(circle at 20% 15%, rgba(246,163,9,0.18), transparent 45%),
            radial-gradient(circle at 85% 85%, rgba(237,9,19,0.14), transparent 55%),
            linear-gradient(160deg, #FFF3DC 0%, #FDE0C8 45%, #FBCDBE 100%);
          background-size: 160% 160%, 160% 160%, 100% 100%;
          animation: nh-login-hero-shift 16s ease-in-out infinite;
        }
        .nh-login-field {
          transition: border-color .18s ease, box-shadow .18s ease;
        }
        .nh-login-field:focus-within {
          border-color: #ED0913;
          box-shadow: 0 0 0 4px rgba(237,9,19,0.10);
        }
        .nh-login-field-label {
          transition: transform .16s ease, color .16s ease, font-size .16s ease;
        }
        @keyframes nh-login-autofill-detect {}
        .nh-login-field input:-webkit-autofill {
          -webkit-text-fill-color: #191c1d;
          -webkit-box-shadow: 0 0 0 1000px #ffffff inset;
          box-shadow: 0 0 0 1000px #ffffff inset;
          transition: background-color 5000s ease-in-out 0s;
          animation-name: nh-login-autofill-detect;
        }
        .nh-login-btn {
          background: linear-gradient(135deg, #ED0913, #f6400f);
          transition: transform .15s ease, box-shadow .2s ease, filter .15s ease;
        }
        .nh-login-btn:hover { transform: translateY(-1px); box-shadow: 0 10px 24px -8px rgba(237,9,19,0.45); filter: brightness(1.04); }
        .nh-login-btn:active { transform: translateY(0px) scale(.99); }
        .nh-login-card-hover { transition: transform .25s cubic-bezier(.16,1,.3,1), box-shadow .25s ease; }
        .nh-login-card-hover:hover { transform: translateY(-4px); box-shadow: 0 20px 40px -16px rgba(0,0,0,0.35); }
        @keyframes nh-login-check-pop {
          0% { transform: scale(0); opacity: 0; }
          60% { transform: scale(1.15); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes nh-login-spin { to { transform: rotate(360deg); } }
        @keyframes nh-login-pulse-dot {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: .5; transform: scale(.85); }
        }
      `}</style>

      {/* LEFT: hero / brand panel */}
      <div className="relative hidden lg:flex lg:w-[46%] xl:w-[42%] flex-col justify-between nh-login-hero text-[#3A2A1E] p-12 overflow-hidden">
        {/* floating bouncing circles */}
        <div
          className="pointer-events-none absolute -top-24 -right-24 w-80 h-80 rounded-full bg-[#F6A309]/20 blur-3xl"
          style={{ animation: "nh-login-float-slow 7s ease-in-out infinite" }}
        />
        <div
          className="pointer-events-none absolute bottom-[-120px] left-[-80px] w-96 h-96 rounded-full bg-[#ED0913]/10 blur-3xl"
          style={{ animation: "nh-login-float-slower 9s ease-in-out infinite" }}
        />
        <div
          className="pointer-events-none absolute top-[10%] right-2 w-40 h-40 rounded-full bg-white/30 border border-white/40"
          style={{ animation: "nh-login-bounce-1 16s ease-in-out infinite" }}
        />
        <div
          className="pointer-events-none absolute top-[6%] right-56 w-24 h-24 rounded-full bg-white/25 border border-white/35"
          style={{ animation: "nh-login-bounce-2 19s ease-in-out infinite" }}
        />
        <div
          className="pointer-events-none absolute top-[62%] right-44 w-16 h-16 rounded-full bg-[#F6A309]/30 border border-white/30"
          style={{ animation: "nh-login-bounce-3 15s ease-in-out infinite" }}
        />
        <div
          className="pointer-events-none absolute top-[52%] -right-8 w-28 h-28 rounded-full bg-[#ED0913]/20 border border-white/30"
          style={{ animation: "nh-login-bounce-4 21s ease-in-out infinite" }}
        />
        <div
          className="pointer-events-none absolute top-10 left-1/3 w-40 h-40 rounded-full bg-white/30 blur-2xl"
          style={{ animation: "nh-login-float-slower 11s ease-in-out infinite" }}
        />

        {/* diagonal light sweep */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div
            className="absolute -inset-y-1/2 w-1/3 bg-gradient-to-r from-transparent via-white/40 to-transparent blur-xl"
            style={{ animation: "nh-login-sweep 9s ease-in-out infinite" }}
          />
        </div>

        {/* logo */}
        <div
          className="relative z-10 flex items-center gap-3"
          style={{ animation: "nh-login-rise-in .6s cubic-bezier(.16,1,.3,1) both", animationDelay: ".05s" }}
        >
          <div className="w-10 h-10 rounded-[10px] bg-white/70 backdrop-blur flex items-center justify-center ring-1 ring-black/5 p-1.5 shadow-sm">
            <svg width="22" height="22" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path
                fill="#ED0913"
                d="M4 5 L111 11 C104 15 99 20 91 26 C83 32 74 42 67 49 C60 56 52 66 45 74 C38 82 29 96 23 106 C18 114 10 98 10 98 Z"
              />
              <path
                fill="#F6A309"
                d="M25 111 C32 99 37 89 43 79 C49 69 60 59 67 51 C75 43 84 35 92 28 C100 21 105 20 112 15 L103 109 Z"
              />
              <path
                fill="none"
                stroke="#FFFFFF"
                strokeWidth={8}
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M18 108 C25 97 32 86 39 76 C47 66 58 55 67 46 C76 38 87 30 96 24 C102 20 108 16 113 13"
              />
            </svg>
          </div>
          <span className="font-semibold text-[17px] tracking-tight text-[#3A2A1E]">Normann &amp; Hansen</span>
        </div>

        {/* middle copy + floating cards */}
        <div className="relative z-10 flex-1 flex flex-col justify-center gap-10 py-10">
          <div style={{ animation: "nh-login-rise-in .6s cubic-bezier(.16,1,.3,1) both", animationDelay: ".12s" }}>
            <h1 className="text-[40px] leading-[1.1] font-bold tracking-tight max-w-md text-[#3A2A1E]">
              Styr dagens opgaver,
              <br />
              ét sted.
            </h1>
            <p className="mt-4 text-[16px] text-[#8A7A6C] max-w-sm leading-relaxed">
              Timer, projekter og materialer — samlet til dig og dit team, opdateret i realtid.
            </p>
          </div>

          <div className="relative h-[190px]" style={{ animation: "nh-login-rise-in .6s cubic-bezier(.16,1,.3,1) both", animationDelay: ".2s" }}>
            <div
              className="nh-login-card-hover absolute left-0 top-0 w-[260px] rounded-2xl bg-white/95 text-[#191c1d] p-4 shadow-2xl"
              style={{ animation: "nh-login-float-slow 6s ease-in-out infinite" }}
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-semibold tracking-wide text-[#434654] uppercase">Dagens overblik</span>
                <span className="flex items-center gap-1 text-[11px] font-medium text-emerald-600">
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-emerald-500"
                    style={{ animation: "nh-login-pulse-dot 1.8s ease-in-out infinite" }}
                  />
                  Live
                </span>
              </div>
              <div className="flex items-end gap-2">
                <span className="text-[28px] font-bold leading-none">6/7</span>
                <span className="text-[12px] text-[#434654] mb-0.5">registreret i dag</span>
              </div>
              <div className="mt-3 h-1.5 rounded-full bg-[#edeeef] overflow-hidden">
                <div className="h-full rounded-full" style={{ width: "86%", background: "linear-gradient(90deg,#ED0913,#F6A309)" }} />
              </div>
            </div>

            <div
              className="nh-login-card-hover absolute right-2 top-20 w-[220px] rounded-2xl bg-white/95 text-[#191c1d] p-4 shadow-2xl"
              style={{ animation: "nh-login-float-slower 8s ease-in-out infinite" }}
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-[#ffe3cc] flex items-center justify-center text-[#ED0913]">
                  <span className="material-symbols-outlined text-[16px]">person</span>
                </div>
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold truncate">Medarbejder</p>
                  <p className="text-[11px] text-[#434654] truncate">Loggede timer · Blok 1</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <p
          className="relative z-10 text-[13px] text-[#8A7A6C]"
          style={{ animation: "nh-login-fade-in .5s ease both", animationDelay: ".3s" }}
        >
          © 2026 Normann &amp; Hansen ApS
        </p>
      </div>

      {/* RIGHT: form panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10 relative bg-[var(--surface,#f8f9fa)]">
        <div className="pointer-events-none absolute top-0 right-0 w-72 h-72 rounded-full bg-[#ffe3cc]/60 blur-3xl" />

        <div className="relative w-full max-w-[400px]">
          {/* mobile-only logo */}
          <div
            className="lg:hidden flex items-center gap-2.5 mb-10"
            style={{ animation: "nh-login-rise-in .6s cubic-bezier(.16,1,.3,1) both" }}
          >
            <div className="w-9 h-9 rounded-[10px] bg-surface-container-low border border-outline-variant flex items-center justify-center p-1.5">
              <svg width="20" height="20" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path
                  fill="#ED0913"
                  d="M4 5 L111 11 C104 15 99 20 91 26 C83 32 74 42 67 49 C60 56 52 66 45 74 C38 82 29 96 23 106 C18 114 10 98 10 98 Z"
                />
                <path
                  fill="#F6A309"
                  d="M25 111 C32 99 37 89 43 79 C49 69 60 59 67 51 C75 43 84 35 92 28 C100 21 105 20 112 15 L103 109 Z"
                />
                <path
                  fill="none"
                  stroke="#434654"
                  strokeWidth={8}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M18 108 C25 97 32 86 39 76 C47 66 58 55 67 46 C76 38 87 30 96 24 C102 20 108 16 113 13"
                />
              </svg>
            </div>
            <span className="font-semibold text-[16px] tracking-tight">Normann &amp; Hansen</span>
          </div>

          <div style={{ animation: "nh-login-rise-in .6s cubic-bezier(.16,1,.3,1) both", animationDelay: ".08s" }}>
            <h2 className="text-[26px] font-bold tracking-tight">Velkommen tilbage</h2>
            <p className="mt-1.5 text-[14.5px] text-on-surface-variant">Log ind for at få adgang til din arbejdsdag.</p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="mt-9 flex flex-col gap-5"
            style={{ animation: "nh-login-rise-in .6s cubic-bezier(.16,1,.3,1) both", animationDelay: ".15s" }}
          >
            <div className="nh-login-field relative rounded-[12px] border border-outline-variant bg-surface-container-lowest px-4 pt-5 pb-3.5">
              <label
                htmlFor="username"
                className="nh-login-field-label pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[15px] text-on-surface-variant"
                id="username-label"
              >
                Brugernavn
              </label>
              <input
                ref={usernameRef}
                id="username"
                name="username"
                type="text"
                autoCapitalize="none"
                autoCorrect="off"
                autoComplete="username"
                required
                className="peer w-full bg-transparent outline-none text-[15px] text-on-surface h-[22px]"
                onFocus={(e) => focusLabel(e.currentTarget)}
                onBlur={(e) => blurLabel(e.currentTarget)}
                onInput={(e) => inputLabel(e.currentTarget)}
                onAnimationStart={(e) => {
                  if (e.animationName === "nh-login-autofill-detect") inputLabel(e.currentTarget);
                }}
              />
            </div>

            <div className="nh-login-field relative rounded-[12px] border border-outline-variant bg-surface-container-lowest px-4 pt-5 pb-3.5">
              <label
                htmlFor="password"
                className="nh-login-field-label pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[15px] text-on-surface-variant"
                id="password-label"
              >
                Adgangskode
              </label>
              <input
                ref={passwordRef}
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                className="peer w-full bg-transparent outline-none text-[15px] text-on-surface h-[22px] pr-9"
                onFocus={(e) => focusLabel(e.currentTarget)}
                onBlur={(e) => blurLabel(e.currentTarget)}
                onInput={(e) => inputLabel(e.currentTarget)}
                onAnimationStart={(e) => {
                  if (e.animationName === "nh-login-autofill-detect") inputLabel(e.currentTarget);
                }}
              />
              <button
                type="button"
                aria-label={showPassword ? "Skjul adgangskode" : "Vis adgangskode"}
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3.5 top-1/2 -translate-y-[40%] text-on-surface-variant hover:text-on-surface transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]">
                  {showPassword ? "visibility_off" : "visibility"}
                </span>
              </button>
            </div>

            {error && <p className="text-[13.5px] text-error -mt-1">{error}</p>}

            <button
              type="submit"
              disabled={submitState !== "idle"}
              className="nh-login-btn relative mt-1 h-[52px] rounded-[12px] text-white text-[15px] font-semibold shadow-[0_10px_20px_-8px_rgba(237,9,19,0.45)] flex items-center justify-center gap-2 overflow-hidden disabled:cursor-not-allowed"
            >
              {submitState === "idle" && (
                <span className="flex items-center gap-2">
                  <span>Log ind</span>
                  <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
                </span>
              )}
              {submitState === "loading" && (
                <span className="flex items-center gap-2">
                  <span
                    className="material-symbols-outlined text-[20px]"
                    style={{ animation: "nh-login-spin .9s linear infinite" }}
                  >
                    progress_activity
                  </span>
                  <span>Logger ind…</span>
                </span>
              )}
              {submitState === "success" && (
                <span className="flex items-center gap-2">
                  <span
                    className="material-symbols-outlined text-[20px]"
                    style={{ animation: "nh-login-check-pop .5s cubic-bezier(.16,1,.3,1) both" }}
                  >
                    check_circle
                  </span>
                  <span>Velkommen!</span>
                </span>
              )}
            </button>
          </form>

          {process.env.NODE_ENV === "development" && (
            <>
              <div
                className="mt-8 flex items-center gap-3"
                style={{ animation: "nh-login-fade-in .5s ease both", animationDelay: ".25s" }}
              >
                <div className="h-px flex-1 bg-outline-variant" />
                <span className="text-[12px] text-on-surface-variant">eller</span>
                <div className="h-px flex-1 bg-outline-variant" />
              </div>

              <div className="mt-6" style={{ animation: "nh-login-fade-in .5s ease both", animationDelay: ".3s" }}>
                <p className="mb-2.5 text-[11px] font-semibold tracking-wide text-on-surface-variant uppercase">
                  Dev: hurtig login
                </p>
                <div className="grid grid-cols-1 gap-1.5">
                  {DEV_ACCOUNTS.map((account) => (
                    <button
                      key={account.username}
                      type="button"
                      onClick={() => handleQuickLogin(account.username, account.password)}
                      disabled={submitState !== "idle"}
                      className="rounded-[10px] border border-outline-variant bg-surface-container-lowest px-3 py-2.5 text-left text-[13px] hover:border-[#ED0913] hover:bg-surface-container-low transition-colors disabled:cursor-not-allowed"
                    >
                      {account.label}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// The label sits at top-1/2 with a base translateY(-50%) for vertical
// centering (from the "-translate-y-1/2" Tailwind class); every inline
// transform set here must keep that -50% term, since el.style.transform
// fully replaces the class-driven transform rather than composing with it.
function focusLabel(el: HTMLInputElement) {
  const label = document.getElementById(el.id + "-label");
  if (!label) return;
  label.style.transform = "translateY(calc(-50% - 11px))";
  label.style.fontSize = "11.5px";
  label.style.color = "#ED0913";
}

function blurLabel(el: HTMLInputElement) {
  if (el.value) return;
  const label = document.getElementById(el.id + "-label");
  if (!label) return;
  label.style.transform = "translateY(-50%)";
  label.style.fontSize = "15px";
  label.style.color = "";
}

function inputLabel(el: HTMLInputElement) {
  const label = document.getElementById(el.id + "-label");
  if (!label) return;
  if (el.value) {
    label.style.transform = "translateY(calc(-50% - 11px))";
    label.style.fontSize = "11.5px";
  } else {
    label.style.transform = "translateY(-50%)";
    label.style.fontSize = "15px";
  }
}
