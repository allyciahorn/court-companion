// app/results/page.tsx
"use client";

import React, { useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";

const STORAGE_KEY = "civicCopilotCases";
const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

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
      return "Possible complaint";
    case "answer":
      return "Possible answer";
    case "motion":
      return "Possible motion";
    case "order":
      return "Possible court order";
    case "judgment":
      return "Possible judgment";
    default:
      return "Could not classify";
  }
}

function confidenceLabel(conf: number) {
  if (conf >= 0.85) return "High confidence";
  if (conf >= 0.6) return "Medium confidence";
  return "Low confidence";
}

export default function ResultsPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const idFromUrl = searchParams.get("id");

  const [cases, setCases] = useState<CaseData[]>([]);
  const [currentCase, setCurrentCase] = useState<CaseData | null>(null);
  const [hasAnyCases, setHasAnyCases] = useState(false);
  const [checkedTasks, setCheckedTasks] = useState<Record<number, boolean>>({});
  const [exportingCalendar, setExportingCalendar] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load cases 
  useEffect(() => {
    if (typeof window === "undefined") return;

    try {
      const raw = window.sessionStorage.getItem(STORAGE_KEY);
      if (!raw) {
        setHasAnyCases(false);
        setCases([]);
        setCurrentCase(null);
        return;
      }

      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed) || parsed.length === 0) {
        setHasAnyCases(false);
        setCases([]);
        setCurrentCase(null);
        return;
      }

      setHasAnyCases(true);
      setCases(parsed);

      let selected: CaseData | undefined;
      if (idFromUrl) {
        selected = parsed.find((c: CaseData) => c.id === idFromUrl);
      }
      if (!selected) {
        selected = parsed[0];
      }

      setCurrentCase(selected || null);
      setCheckedTasks({});
    } catch (e) {
      console.error("Error reading cases", e);
      setHasAnyCases(false);
      setCases([]);
      setCurrentCase(null);
    }
  }, [idFromUrl]);

  const handleTaskToggle = (idx: number) => {
    setCheckedTasks((prev) => ({
      ...prev,
      [idx]: !prev[idx],
    }));
  };

  const handleExportCalendar = async () => {
    if (!currentCase || !currentCase.analysis.tasks?.length) return;

    setExportingCalendar(true);
    setError(null);

    try {
      const res = await fetch(`${API_BASE}/calendar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(currentCase.analysis.tasks),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || "Calendar export did not work.");
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "civic_copilot_tasks.ics";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      console.error(err);
      setError(
        err?.message ||
          "We couldn’t create a calendar file. You can still use the checklist below."
      );
    } finally {
      setExportingCalendar(false);
    }
  };

  const handleSwitchCase = (newId: string) => {
    if (!newId) return;
    router.push(`/results?id=${encodeURIComponent(newId)}`);
  };

  if (!hasAnyCases) {
    return (
      <div className="max-w-6xl mx-auto">
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-700 shadow-sm">
          <p className="font-semibold text-slate-900">
            No documents found for this session.
          </p>
          <p className="mt-2">
            It looks like there aren&apos;t any uploaded court documents
            available right now. Court Companion only keeps documents while this
            browser tab is open.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => router.push("/upload")}
              className="rounded-md bg-emerald-800 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
            >
              Upload a court document
            </button>
            <button
              type="button"
              onClick={() => router.push("/")}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Go back to dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!currentCase) {
    return (
      <div className="max-w-6xl mx-auto text-sm text-slate-700">
        Loading document results…
      </div>
    );
  }

  const { extracted, analysis } = currentCase;
  const createdAt = new Date(currentCase.createdAt);
  const uploadedLabel = isNaN(createdAt.getTime())
    ? "this session"
    : createdAt.toLocaleString();

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Page header + document switcher */}
      <header className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold text-emerald-900">
              Your document summary
            </h1>
            <p className="mt-1 text-sm text-slate-700">
              Here&apos;s a plain-language overview of the court paper you
              uploaded. Think of this as a helpful guide — not official
              instructions from the court.
            </p>
          </div>

          {cases.length > 1 && (
            <div className="flex flex-col gap-1 text-xs sm:text-sm sm:items-end">
              <label
                htmlFor="case-switcher"
                className="font-medium text-slate-700"
              >
                Switch document
              </label>
              <select
                id="case-switcher"
                value={currentCase.id}
                onChange={(e) => handleSwitchCase(e.target.value)}
                className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800 shadow-sm sm:text-sm"
              >
                {cases.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.extracted.filename || "Untitled document"}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Quick info chips */}
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="inline-flex items-center rounded-full bg-emerald-50 px-3 py-1 font-medium text-emerald-900 border border-emerald-100">
            {filingLabel(analysis.filing_type)}
          </span>
          <span className="inline-flex items-center rounded-full bg-slate-50 px-3 py-1 text-slate-700 border border-slate-200">
            {extracted.page_count || 1} page
            {extracted.page_count === 1 ? "" : "s"}
          </span>
          <span className="inline-flex items-center rounded-full bg-slate-50 px-3 py-1 text-slate-700 border border-slate-200">
            Uploaded {uploadedLabel}
          </span>
          <span className="inline-flex items-center rounded-full bg-slate-50 px-3 py-1 text-slate-600 border border-slate-200">
            {confidenceLabel(analysis.confidence)}
          </span>
        </div>
      </header>

      {/* main summary card */}
      <section className="rounded-xl border border-emerald-900/10 bg-white p-6 shadow-sm space-y-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-900/80">
            Overview
          </p>
          <h2 className="text-base font-semibold text-slate-900">
            What this document seems to be about
          </h2>
        </div>

        <div className="rounded-lg border border-emerald-50 bg-emerald-50/60 px-4 py-3 text-sm leading-relaxed text-slate-900">
          {analysis.summary}
        </div>

        {analysis.notes && (
          <p className="text-xs text-slate-600">
            <span className="font-semibold">Friendly reminder:</span>{" "}
            {analysis.notes}
          </p>
        )}

        {/* Key dates */}
        {analysis.key_dates && analysis.key_dates.length > 0 && (
          <div className="mt-4 space-y-2">
            <h3 className="text-sm font-semibold text-slate-900">
              Dates that might matter
            </h3>
            <p className="text-xs text-slate-600">
              These are dates the tool spotted in your document. If any of them
              look like hearings or deadlines, treat them as important and
              double-check with the court or a lawyer.
            </p>
            <ul className="mt-2 space-y-2 text-sm text-slate-800">
              {analysis.key_dates.map((d, idx) => (
                <li
                  key={`${d.date_text}-${idx}`}
                  className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2"
                >
                  <p className="font-medium">
                    {d.label}:{" "}
                    <span className="font-normal">{d.date_text}</span>
                  </p>
                  {d.source_excerpt && (
                    <p className="mt-1 text-xs text-slate-600">
                      {d.source_excerpt}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* CHECKLIST + CALENDAR  */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-900/80">
              Checklist
            </p>
            <h2 className="text-base font-semibold text-slate-900">
              Simple steps to stay organized
            </h2>
            <p className="mt-1 text-sm text-slate-700">
              These are general suggestions based on what this document looks
              like. They&apos;re meant to help you get oriented — not to tell
              you exactly what to do.
            </p>
          </div>
        <div className="max-w-xs text-right text-[10px] text-slate-600 space-y-1">
          <button
            type="button"
            onClick={handleExportCalendar}
            disabled={
              !analysis.tasks || analysis.tasks.length === 0 || exportingCalendar
            }
            className="mt-2 inline-flex items-center justify-center rounded-md border border-emerald-800 px-3 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-50 disabled:border-slate-300 disabled:text-slate-500 disabled:hover:bg-transparent sm:mt-0"
          >
            {exportingCalendar ? "Preparing calendar…" : "Download Calendar (.ics)"}
          </button>
          <p>
                  This creates a calendar file you can add to your phone or
                  Google/Outlook calendar, with the key dates and checklist
                  tasks from this page.
          </p>
        </div>
      </div>

        {error && (
          <div className="rounded-md border border-red-100 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}

        {analysis.tasks && analysis.tasks.length > 0 ? (
          <ul className="mt-1 space-y-2 text-sm text-slate-800">
            {analysis.tasks.map((task, idx) => (
              <li
                key={idx}
                className="flex items-start gap-3 rounded-md border border-slate-200 bg-slate-50 px-3 py-2"
              >
                <input
                  type="checkbox"
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-emerald-800 focus:ring-emerald-500"
                  checked={!!checkedTasks[idx]}
                  onChange={() => handleTaskToggle(idx)}
                />
                <div className="flex-1">
                  <p
                    className={
                      "font-medium" +
                      (checkedTasks[idx]
                        ? " line-through text-slate-500"
                        : "")
                    }
                  >
                    {task.description}
                  </p>
                  <div className="mt-1 space-y-1 text-xs text-slate-600">
                    {task.due_date && (
                      <p>
                        <span className="font-semibold">Try to do by:</span>{" "}
                        {task.due_date}
                      </p>
                    )}
                    {task.source_date && (
                      <p>
                        <span className="font-semibold">
                          Date from the document:
                        </span>{" "}
                        {task.source_date}
                      </p>
                    )}
                    {task.notes && <p>{task.notes}</p>}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-sm text-slate-700">
            We didn&apos;t see clear dates to build a checklist from. Carefully
            reread your document for any hearing dates or filing deadlines. If
            you&apos;re unsure, call the clerk of court or a legal aid office to
            ask what a specific date means.
          </p>
        )}

        <p className="mt-3 text-[11px] text-slate-500">
          Court Companion is not always accurate and may miss important details. Use this
          page as a support tool, and if you can, share your documents with a
          lawyer or legal aid clinic for more specific advice.
        </p>
      </section>
    </div>
  );
}
