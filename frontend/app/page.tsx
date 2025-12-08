"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";

const STORAGE_KEY = "civicCopilotCases";

type ExtractedText = {
  filename: string;
  content: string;
  page_count: number;
  has_ocr: boolean;
};

type KeyDate = {
  label: string;
  date_text: string;
  source_excerpt: string;
};

type Task = {
  description: string;
  due_date?: string | null;
  source_date?: string | null;
  notes?: string | null;
};

type AnalysisResult = {
  filing_type: string;
  confidence: number;
  summary: string;
  key_dates: KeyDate[];
  tasks: Task[];
  notes: string;
};

type CaseData = {
  id: string;
  extracted: ExtractedText;
  analysis: AnalysisResult;
  createdAt: string;
};

function filingLabel(filingType: string) {
  switch (filingType) {
    case "complaint":
      return "Possible Complaint";
    case "answer":
      return "Possible Answer";
    case "motion":
      return "Possible Motion";
    case "order":
      return "Possible Court Order";
    case "judgment":
      return "Possible Judgment";
    default:
      return "Could not classify";
  }
}

export default function DashboardPage() {
  const [cases, setCases] = useState<CaseData[]>([]);
  const [hasAnyCases, setHasAnyCases] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.sessionStorage.getItem(STORAGE_KEY);
      if (!raw) {
        setHasAnyCases(false);
        setCases([]);
        return;
      }
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed) || parsed.length === 0) {
        setHasAnyCases(false);
        setCases([]);
        return;
      }
      setCases(parsed);
      setHasAnyCases(true);
    } catch (e) {
      console.error("Error reading cases from sessionStorage", e);
      setCases([]);
      setHasAnyCases(false);
    }
  }, []);

  const handleClearCases = () => {
    if (typeof window !== "undefined") {
      window.sessionStorage.removeItem(STORAGE_KEY);
    }
    setCases([]);
    setHasAnyCases(false);
  };

  return (
    <div className="space-y-8">
      {/* Uploaded documents section – appears at the top when present */}
      {hasAnyCases && cases.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-emerald-900">
                Uploaded documents in this session
              </h2>
              <p className="mt-1 text-sm text-slate-700">
                These documents are only kept while this browser tab is open.
                Select one to see its summary, dates, and checklist.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/upload"
                className="inline-flex items-center justify-center rounded-md border border-emerald-800 px-3 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-50"
              >
                Upload another document
              </Link>
              <button
                type="button"
                onClick={handleClearCases}
                className="inline-flex items-center justify-center rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Clear all documents
              </button>
            </div>
          </div>

          <ul className="mt-4 divide-y divide-slate-200 text-sm text-slate-800">
            {cases.map((c) => {
              const created = new Date(c.createdAt);
              const label = filingLabel(c.analysis?.filing_type);
              return (
                <li key={c.id} className="py-3">
                  <Link
                    href={`/results?id=${encodeURIComponent(c.id)}`}
                    className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between rounded-md px-2 py-1 hover:bg-slate-50"
                  >
                    <div>
                      <p className="font-medium text-slate-900">
                        {c.extracted.filename || "Untitled document"}
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {label} • Uploaded{" "}
                        {isNaN(created.getTime())
                          ? "this session"
                          : created.toLocaleString()}
                      </p>
                    </div>
                    <span className="mt-1 inline-flex w-max rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-900 border border-emerald-100">
                      View results
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Hero / explanation + actions */}
      <section className="grid gap-6 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        {/* Left: overview / trust language */}
        <div className="rounded-xl border border-emerald-900/10 bg-white p-6 shadow-sm">
          <h1 className="text-2xl font-semibold tracking-tight text-emerald-900">
            Get help reading and responding to your civil court papers
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-700">
            Civic Copilot is a self-help tool for people facing civil legal
            problems. It can read a court document, highlight important dates,
            and suggest a plain-language checklist to help you stay organized.
            You stay in control of what to file and when.
          </p>

          <div className="mt-4 grid gap-3 text-sm text-slate-700 sm:grid-cols-2">
            <div className="rounded-lg bg-emerald-50 px-4 py-3 border border-emerald-100">
              <p className="font-semibold text-emerald-900 text-sm">
                What this tool can do
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                <li>Summarize court papers in plain language.</li>
                <li>Pull out dates that may matter for deadlines.</li>
                <li>Suggest a simple checklist of next steps.</li>
              </ul>
            </div>
            <div className="rounded-lg bg-slate-50 px-4 py-3 border border-slate-200">
              <p className="font-semibold text-slate-900 text-sm">
                What this tool does not do
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                <li>It does not tell you what you “should” do.</li>
                <li>It does not file anything with the court.</li>
                <li>It does not replace advice from a lawyer.</li>
              </ul>
            </div>
          </div>

          <div className="mt-4 rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900">
            <p className="font-semibold">Important:</p>
            <p className="mt-1">
              Always read your original court papers carefully. If you are
              unsure about a deadline or what to file, contact your local legal
              aid office or another lawyer as soon as possible.
            </p>
          </div>
        </div>

        {/* Right: what do you want to do today */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-emerald-900">
            What would you like to do today?
          </h2>
          <p className="mt-2 text-sm text-slate-700">
            Choose the option that best matches where you are in the process.
            You can always come back and try something else.
          </p>

          <div className="mt-4 space-y-3">
            <Link
              href="/upload"
              className="flex items-start gap-3 rounded-lg border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm hover:border-emerald-300"
            >
              <span className="mt-0.5 h-6 w-6 flex-shrink-0 rounded-full bg-emerald-800 text-xs font-semibold text-white flex items-center justify-center">
                1
              </span>
              <div>
                <p className="font-medium text-emerald-900">
                  Read a court document
                </p>
                <p className="text-xs text-slate-700 mt-0.5">
                  Upload a PDF or clear photo so the tool can summarize it,
                  highlight dates, and suggest a checklist.
                </p>
              </div>
            </Link>

            <Link
              href="/draft/answer"
              className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm hover:border-slate-300"
            >
              <span className="mt-0.5 h-6 w-6 flex-shrink-0 rounded-full bg-slate-800 text-xs font-semibold text-white flex items-center justify-center">
                2
              </span>
              <div>
                <p className="font-medium text-slate-900">
                  Draft a simple “Answer”
                </p>
                <p className="text-xs text-slate-700 mt-0.5">
                  Use a guided form to draft a basic response you can review,
                  edit, and file with the court if it fits your situation.
                </p>
              </div>
            </Link>

            <a
              href="https://legalaid.org" 
              target="_blank"
              rel="noreferrer"
              className="flex items-start gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm hover:border-slate-300"
            >
              <span className="mt-0.5 h-6 w-6 flex-shrink-0 rounded-full bg-slate-200 text-xs font-semibold text-slate-800 flex items-center justify-center">
                ?
              </span>
              <div>
                <p className="font-medium text-slate-900">
                  Find legal help near you
                </p>
                <p className="text-xs text-slate-700 mt-0.5">
                  Look up local legal aid organizations that may be able to give
                  you advice specific to your case.
                </p>
              </div>
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
