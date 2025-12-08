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

export type CaseData = {
  id: string;
  extracted: ExtractedText;
  analysis: AnalysisResult;
  createdAt: string;
};

export function UploadCaseCard() {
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

      // 2) Analyze the extracted text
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

      // 3) Combine into a case record & store in sessionStorage (multi-document)
      const newCaseId = `${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}`;

      const newCase: CaseData = {
        id: newCaseId,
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
            if (Array.isArray(parsed)) {
              existing = parsed;
            }
          } catch {
            existing = [];
          }
        }
        // Newest first
        const updated = [newCase, ...existing];
        window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      }

      // 4) Send them directly to results for this doc
      router.push(`/results?id=${encodeURIComponent(newCaseId)}`);
    } catch (err: any) {
      console.error(err);
      setError(
        err?.message ||
          "Something went wrong while processing this document. Please try again, or talk with a lawyer for help.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200 shadow-sm rounded-xl p-6 space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-emerald-900">
          Upload a court paper
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Court Companion can help you understand what a civil court paper says,
          highlight important dates, and suggest plain-language next steps.
          This tool does{" "}
          <span className="font-semibold">not give legal advice</span> and does
          not replace speaking with a lawyer.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-800 mb-1">
            Choose a document
          </label>
          <input
            type="file"
            accept=".pdf,image/*"
            onChange={onFileChange}
            className="block w-full text-sm text-slate-700
                       file:mr-3 file:py-2 file:px-4
                       file:rounded-md file:border-0
                       file:text-sm file:font-semibold
                       file:bg-emerald-800 file:text-white
                       hover:file:bg-emerald-700"
          />
          <p className="mt-1 text-xs text-slate-500">
            PDF or a clear photo of a court document (no sensitive information). Avoid uploading sensitive papers on a shared computer.
          </p>
        </div>

        {error && (
          <div className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-md px-3 py-2">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={!file || loading}
          className="inline-flex items-center justify-center rounded-md px-4 py-2 text-sm font-semibold
                     bg-emerald-800 text-white hover:bg-emerald-700
                     disabled:bg-slate-300 disabled:text-slate-600
                     disabled:cursor-not-allowed"
        >
          {loading ? "Processing…" : "Upload"}
        </button>
      </form>

      {previewText && (
        <div className="mt-4">
          <h3 className="text-sm font-medium text-slate-800 mb-1">
            Text preview
          </h3>
          <p className="text-xs text-slate-500 mb-1">
            This preview lets you confirm the tool captured the right document.
            Always rely on the original court papers when filing or appearing in
            court.
          </p>
          <pre className="max-h-56 overflow-auto text-xs bg-slate-50 border border-slate-200 rounded-md p-3 whitespace-pre-wrap">
            {previewText}
          </pre>
        </div>
      )}

      <div className="pt-3 border-t border-slate-100">
        <p className="text-xs text-slate-500">
          Court Companion does not create an attorney–client relationship and does
          not store your documents after you close this browser tab. If you can,
          contact an attorney for
          advice about your specific situation.
        </p>
      </div>
    </div>
  );
}
