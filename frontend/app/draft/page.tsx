// app/draft/page.tsx
"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";

const TEMPLATE_OPTIONS = [
  {
    value: "answer",
    label: "Answer to Complaint",
    description:
      "Respond to each numbered paragraph in a Complaint with admit/deny/do not know, plus optional defenses.",
  },
  {
    value: "motion-to-dismiss",
    label: "Motion to Dismiss (coming soon)",
    description:
      "Ask the court to dismiss the case for legal reasons. This template is not available yet.",
    disabled: true,
  },
];

export default function DraftDocumentPage() {
  const router = useRouter();
  const [selectedTemplate, setSelectedTemplate] = useState<string>("answer");
  const [error, setError] = useState<string | null>(null);

  const handleStart = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!selectedTemplate) {
      setError("Please choose a document type to draft.");
      return;
    }

    if (selectedTemplate === "answer") {
      router.push("/draft/answer");
      return;
    }

    // For future templates we can route like /draft/motion-to-dismiss, etc.
    router.push(`/draft/${selectedTemplate}`);
  };

  return (
    <div className="space-y-6">
      {/* Main card */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-semibold tracking-tight text-emerald-900">
          Draft a court document
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-700">
          Use this page to start a draft of a court document, such as an Answer
          to a Complaint. You&apos;ll answer a few questions, and Court Companion
          will generate a DOCX file you can download, review, and edit before
          filing.
        </p>
        <p className="mt-2 text-xs text-slate-500">
          <span className="font-semibold">Important:</span> This tool does not
          provide legal advice, and it does not check local court rules. You are
          responsible for making sure your draft follows the rules for your
          court.
        </p>

        <form onSubmit={handleStart} className="mt-5 space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-900">
              What kind of document would you like to draft?
            </label>
            <select
              value={selectedTemplate}
              onChange={(e) => setSelectedTemplate(e.target.value)}
              className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600"
            >
              {TEMPLATE_OPTIONS.map((option) => (
                <option
                  key={option.value}
                  value={option.value}
                  disabled={option.disabled}
                >
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          {/* Show description of selected template */}
          {selectedTemplate && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700">
              {TEMPLATE_OPTIONS.find((t) => t.value === selectedTemplate)
                ?.description ?? "Select a document type to see details."}
            </div>
          )}

          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <p className="text-[11px] text-slate-500 max-w-md">
              Drafts are created as DOCX files on your device. Court Companion
              does not file anything with the court or submit documents on your
              behalf.
            </p>
            <button
              type="submit"
              className="inline-flex items-center justify-center rounded-md bg-emerald-800 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700"
            >
              Continue to drafting form
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
