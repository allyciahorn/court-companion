"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";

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

function generateCaseId() {
  return `case_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export default function UploadPage() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [previewText, setPreviewText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null;
    setFile(f);
    setPreviewText(null);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;

    setLoading(true);
    setError(null);

    try {
      // 1) Upload for extraction
      const formData = new FormData();
      formData.append("file", file);

      const uploadRes = await fetch("http://localhost:8000/upload", {
        method: "POST",
        body: formData,
      });

      if (!uploadRes.ok) {
        const data = await uploadRes.json().catch(() => ({}));
        throw new Error(data.detail || "We could not read this document.");
      }

      const extracted: ExtractedText = await uploadRes.json();
      setPreviewText(extracted.content ?? "");

      // 2) Analyze extracted text
      const analyzeRes = await fetch("http://localhost:8000/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: extracted.content }),
      });

      if (!analyzeRes.ok) {
        const data = await analyzeRes.json().catch(() => ({}));
        throw new Error(data.detail || "We could not analyze this document.");
      }

      const analysis: AnalysisResult = await analyzeRes.json();

      // 3) Save case to sessionStorage (multiple documents)
      const id = generateCaseId();
      const newCase: CaseData = {
        id,
        extracted,
        analysis,
        createdAt: new Date().toISOString(),
      };

      if (typeof window !== "undefined") {
        let existing: CaseData[] = [];
        const raw = window.sessionStorage.getItem(STORAGE_KEY);
        if (raw) {
          try {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) existing = parsed;
          } catch {
            existing = [];
          }
        }
        const updated = [newCase, ...existing];
        window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      }

      // 4) Go to results page for this document
      router.push(`/results?id=${encodeURIComponent(id)}`);
    } catch (err: any) {
      console.error(err);
      setError(
        err?.message ||
          "We were not able to process this document. Please try again, or speak with a lawyer for help.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 lg:space-y-8">
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:p-7">
        <div className="space-y-3">
          <h1 className="text-xl font-semibold text-emerald-900">
            Upload a civil court document
          </h1>
          <p className="text-sm text-slate-700">
            Court Companion can help you understand what a court paper says,
            highlight important dates, and suggest next steps in plain language.
            This tool does not give legal advice and does not replace speaking
            with a lawyer. Always check your local court rules and any
            instructions on your paperwork.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-800">
              Choose a document
            </label>
            <input
              type="file"
              accept=".pdf,image/*"
              onChange={onFileChange}
              className="block w-full text-sm text-slate-700
                         file:mr-3 file:rounded-md file:border-0
                         file:bg-emerald-800 file:px-4 file:py-2
                         file:text-sm file:font-semibold file:text-white
                         hover:file:bg-emerald-700"
            />
            <p className="mt-1 text-xs text-slate-500">
              PDF or clear photo of a court document (no IDs or medical
              records). Do not upload sensitive documents if you are on a shared
              or public computer.
            </p>
          </div>

          {error && (
            <div className="rounded-md border border-red-100 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={!file || loading}
            className="inline-flex items-center justify-center rounded-md bg-emerald-800 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
          >
            {loading ? "Processing…" : "Upload and analyze"}
          </button>
        </form>

        {previewText && (
          <div className="mt-5">
            <h2 className="mb-1 text-sm font-medium text-slate-800">
              Text preview
            </h2>
            <p className="mb-1 text-xs text-slate-500">
              This is a short preview so you can confirm we captured the right
              document. Always rely on the original paper for court filings or
              hearings.
            </p>
            <pre className="max-h-56 overflow-auto whitespace-pre-wrap rounded-md border border-slate-200 bg-slate-50 p-3 text-xs text-slate-800">
              {previewText}
            </pre>
          </div>
        )}

        <div className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-500">
          Court Companion does not create an attorney–client relationship and does
          not store your documents after you close this browser tab. Consider
          reaching out to Legal Aid or another trusted legal services provider
          for advice about your specific situation.
        </div>
      </section>
    </div>
  );
}
