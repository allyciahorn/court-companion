"use client";

import React from "react";

export function DisclaimerBanner() {
  return (
    <div className="mb-4 rounded-md border border-yellow-600/60 bg-yellow-950/40 px-4 py-3 text-sm text-yellow-100">
      <p className="font-semibold">Important – Not Legal Advice</p>
      <p className="mt-1">
        Court Companion is not a lawyer. This tool provides general information only and
        cannot give you legal advice, tell you what to file, or guarantee any outcome.
        Always read your court papers carefully, check your local court rules, and talk
        to a lawyer or legal aid organization if you can.
      </p>
    </div>
  );
}
