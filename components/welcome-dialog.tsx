"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { markWelcomeSeenAction } from "@/app/actions";

export function WelcomeDialog({ show }: { show: boolean }) {
  const [open, setOpen] = useState(show);

  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-surface-container-lowest rounded-xl p-container-padding w-full max-w-md">
        <div className="flex items-start justify-between mb-4">
          <div className="w-11 h-11 rounded-lg bg-surface-container flex items-center justify-center">
            <svg viewBox="45 46 210 210" width="24" height="24" role="img" aria-label="Normann &amp; Hansen">
              <g transform="translate(49 51) scale(1.75)">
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
              </g>
            </svg>
          </div>
        </div>
        <h3 className="font-headline-md text-headline-md text-on-surface mb-2">Velkommen til appen</h3>
        <p className="font-body-lg text-body-lg text-on-surface-variant mb-6">
          Appen er nu helt klar til brug – registrer din tid, se dine projekter, og hold styr på det hele direkte
          herfra. Støder du på noget, der driller undervejs, så sig endelig til udvikleren, så bliver det rettet.
        </p>
        <div className="flex justify-end">
          <Button
            onClick={async () => {
              setOpen(false);
              await markWelcomeSeenAction();
            }}
          >
            Kom i gang
          </Button>
        </div>
      </div>
    </div>
  );
}
