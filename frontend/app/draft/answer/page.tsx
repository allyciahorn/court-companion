// app/draft/answer/page.tsx
"use client";

import React, { useState } from "react";

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

type Allegation = {
  number: number;
  response: "admit" | "deny" | "lack_knowledge";
  explanation: string;
};

type AnswerDraftPayload = {
  template_type: string;
  court_name: string;
  case_number: string;
  plaintiff_name: string;
  defendant_name: string;
  defendant_address?: string;
  county?: string;
  allegations: Allegation[];
  affirmative_defenses?: string;
  additional_relief?: string;
  signer_name: string;
  signer_phone?: string;
  signer_email?: string;
  signer_address?: string;
  signature_date?: string;
};

export default function AnswerDraftPage() {
  const [step, setStep] = useState<number>(1);

  const [courtName, setCourtName] = useState<string>(
    "IN THE COURT OF COMMON PLEAS"
  );
  const [county, setCounty] = useState<string>("Cuyahoga County, Ohio");
  const [caseNumber, setCaseNumber] = useState<string>("");

  const [plaintiffName, setPlaintiffName] = useState<string>("");
  const [defendantName, setDefendantName] = useState<string>("");
  const [defendantAddress, setDefendantAddress] = useState<string>("");

  const [allegations, setAllegations] = useState<Allegation[]>([
    { number: 1, response: "deny", explanation: "" },
  ]);

  const [affirmativeDefenses, setAffirmativeDefenses] = useState<string>("");
  const [additionalRelief, setAdditionalRelief] = useState<string>("");

  const [signerName, setSignerName] = useState<string>("");
  const [signerPhone, setSignerPhone] = useState<string>("");
  const [signerEmail, setSignerEmail] = useState<string>("");
  const [signerAddress, setSignerAddress] = useState<string>("");
  const [signatureDate, setSignatureDate] = useState<string>("");

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const canGoNext = () => {
    if (step === 1) {
      return courtName.trim() !== "" && caseNumber.trim() !== "";
    }
    if (step === 2) {
      return plaintiffName.trim() !== "" && defendantName.trim() !== "";
    }
    if (step === 5) {
      return signerName.trim() !== "";
    }
    return true;
  };

  const goNext = () => {
    if (!canGoNext()) {
      setError("Please fill in the required fields before continuing.");
      return;
    }
    setError(null);
    setStep((prev) => Math.min(prev + 1, 5));
  };

  const goBack = () => {
    setError(null);
    setStep((prev) => Math.max(prev - 1, 1));
  };

  const handleAllegationChange = (
    index: number,
    field: keyof Allegation,
    value: string
  ) => {
    setAllegations((prev) => {
      const updated = [...prev];
      const item = { ...updated[index] };

      if (field === "number") {
        item.number = Number(value) || item.number;
      } else if (field === "response") {
        item.response = value as Allegation["response"];
      } else if (field === "explanation") {
        item.explanation = value;
      }

      updated[index] = item;
      return updated;
    });
  };

  const handleAddAllegation = () => {
    setAllegations((prev) => {
      const nextNumber =
        prev.length > 0 ? prev[prev.length - 1].number + 1 : 1;
      return [
        ...prev,
        { number: nextNumber, response: "deny", explanation: "" },
      ];
    });
  };

  const handleRemoveAllegation = (index: number) => {
    setAllegations((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    if (!canGoNext()) {
      setError("Please complete required fields before generating the draft.");
      return;
    }

    const payload: AnswerDraftPayload = {
      template_type: "answer_complaint",
      court_name: courtName,
      case_number: caseNumber,
      plaintiff_name: plaintiffName,
      defendant_name: defendantName,
      defendant_address: defendantAddress || undefined,
      county: county || undefined,
      allegations,
      affirmative_defenses: affirmativeDefenses || undefined,
      additional_relief: additionalRelief || undefined,
      signer_name: signerName,
      signer_phone: signerPhone || undefined,
      signer_email: signerEmail || undefined,
      signer_address: signerAddress || undefined,
      signature_date: signatureDate || undefined,
    };

    setSubmitting(true);

    try {
      const res = await fetch(`${API_BASE}/draft/answer`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || "Draft generation failed");
      }

      const blob = await res.blob();

      const dispo = res.headers.get("Content-Disposition") || "";
      let filename = "answer_draft.docx";
      const match = dispo.match(/filename="?([^"]+)"?/i);
      if (match && match[1]) {
        filename = match[1];
      }

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);

      setSuccessMessage(
        "Your Answer draft was generated and downloaded. Review and edit it before filing."
      );
    } catch (err: any) {
      setError(
        err.message || "Something went wrong while generating the draft."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const StepBadge: React.FC<{ index: number; label: string }> = ({
    index,
    label,
  }) => (
    <div className="flex items-center gap-2 text-xs">
      <div
        className={`h-6 w-6 rounded-full flex items-center justify-center border text-[11px] ${
          step >= index
            ? "bg-emerald-700 border-emerald-500 text-white"
            : "bg-emerald-50 border-emerald-200 text-emerald-900"
        }`}
      >
        {index}
      </div>
      <span className="hidden sm:inline text-slate-600">{label}</span>
    </div>
  );

  const inputClasses =
    "w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600";
  const textareaClasses =
    "w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600";

  return (
    <div className="space-y-6">
      {/* Header card */}
      <header className="rounded-xl border border-emerald-900/10 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-semibold tracking-tight text-emerald-900">
          Draft an Answer to a Complaint
        </h1>
        <p className="mt-2 text-sm text-slate-700">
          This guided form helps you generate a basic Answer in DOCX format you
          can download, review, and edit before filing with the court.
        </p>
        <div className="mt-3 rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900">
          <p className="font-semibold">Important:</p>
          <p className="mt-1">
            This tool does <span className="underline">not</span> provide legal
            advice and does not replace a lawyer. It uses a generic template and
            does not account for all local rules. You are responsible for
            checking your court&apos;s specific requirements and making sure the
            document is correct before you file it.
          </p>
        </div>
      </header>

      {/* Main form card */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        {/* Step indicator */}
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <StepBadge index={1} label="Case & Court" />
          <span className="text-slate-400">—</span>
          <StepBadge index={2} label="Parties" />
          <span className="text-slate-400">—</span>
          <StepBadge index={3} label="Allegations" />
          <span className="text-slate-400">—</span>
          <StepBadge index={4} label="Defenses & Relief" />
          <span className="text-slate-400">—</span>
          <StepBadge index={5} label="Signature" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Step 1 */}
          {step === 1 && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold text-slate-900">
                Step 1: Case & Court Info
              </h2>
              <div className="space-y-2">
                <label className="text-xs font-medium text-slate-700">
                  Court name (e.g., IN THE COURT OF COMMON PLEAS)
                </label>
                <input
                  type="text"
                  value={courtName}
                  onChange={(e) => setCourtName(e.target.value)}
                  className={inputClasses}
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-medium text-slate-700">
                  County / division (optional, appears under court name)
                </label>
                <input
                  type="text"
                  value={county}
                  onChange={(e) => setCounty(e.target.value)}
                  className={inputClasses}
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-medium text-slate-700">
                  Case number <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={caseNumber}
                  onChange={(e) => setCaseNumber(e.target.value)}
                  className={inputClasses}
                />
              </div>
            </div>
          )}

          {/* Step 2 */}
          {step === 2 && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold text-slate-900">
                Step 2: Parties
              </h2>
              <div className="space-y-2">
                <label className="text-xs font-medium text-slate-700">
                  Plaintiff name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={plaintiffName}
                  onChange={(e) => setPlaintiffName(e.target.value)}
                  className={inputClasses}
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-medium text-slate-700">
                  Defendant name (your name){" "}
                  <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={defendantName}
                  onChange={(e) => setDefendantName(e.target.value)}
                  className={inputClasses}
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-medium text-slate-700">
                  Defendant mailing address (for signature block)
                </label>
                <input
                  type="text"
                  value={defendantAddress}
                  onChange={(e) => setDefendantAddress(e.target.value)}
                  className={inputClasses}
                />
              </div>
            </div>
          )}

          {/* Step 3 */}
          {step === 3 && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold text-slate-900">
                Step 3: Responses to Allegations
              </h2>
              <p className="text-xs text-slate-600">
                For each numbered paragraph in the Complaint, you generally need
                to say whether you admit, deny, or do not have enough
                information to admit or deny. This form does not read the
                Complaint for you – you must compare these responses to the
                actual document.
              </p>

              <div className="space-y-3">
                {allegations.map((a, idx) => (
                  <div
                    key={idx}
                    className="border border-slate-200 rounded-md p-3 bg-slate-50 space-y-2"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-slate-700">
                          Paragraph number
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={a.number}
                          onChange={(e) =>
                            handleAllegationChange(
                              idx,
                              "number",
                              e.target.value
                            )
                          }
                          className="w-24 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-slate-700">
                          Response
                        </label>
                        <select
                          value={a.response}
                          onChange={(e) =>
                            handleAllegationChange(
                              idx,
                              "response",
                              e.target.value
                            )
                          }
                          className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600"
                        >
                          <option value="admit">Admit</option>
                          <option value="deny">Deny</option>
                          <option value="lack_knowledge">
                            Lack knowledge / information
                          </option>
                        </select>
                      </div>

                      {allegations.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveAllegation(idx)}
                          className="mt-2 text-[11px] px-2 py-1 rounded-md border border-red-200 text-red-700 hover:bg-red-50 sm:ml-auto"
                        >
                          Remove
                        </button>
                      )}
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-slate-700">
                        Optional explanation (for your own clarity or if you
                        want a detailed response in the draft)
                      </label>
                      <textarea
                        value={a.explanation}
                        onChange={(e) =>
                          handleAllegationChange(
                            idx,
                            "explanation",
                            e.target.value
                          )
                        }
                        rows={2}
                        className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={handleAddAllegation}
                className="mt-1 text-xs px-3 py-1.5 rounded-md border border-emerald-200 text-emerald-800 hover:bg-emerald-50"
              >
                + Add another paragraph response
              </button>
            </div>
          )}

          {/* Step 4 */}
          {step === 4 && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold text-slate-900">
                Step 4: Defenses & Requested Relief
              </h2>

              <div className="space-y-2">
                <label className="text-xs font-medium text-slate-700">
                  Affirmative defenses (optional)
                </label>
                <textarea
                  value={affirmativeDefenses}
                  onChange={(e) => setAffirmativeDefenses(e.target.value)}
                  rows={3}
                  className={textareaClasses}
                  placeholder="Example: Defendant asserts that Plaintiff's claims are barred in whole or in part by the statute of limitations."
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-slate-700">
                  Additional relief requested (optional)
                </label>
                <textarea
                  value={additionalRelief}
                  onChange={(e) => setAdditionalRelief(e.target.value)}
                  rows={3}
                  className={textareaClasses}
                  placeholder="Example: Defendant asks the Court to dismiss the Complaint with prejudice and award costs."
                />
              </div>

              <p className="text-[11px] text-slate-500 mt-2">
                This form does not check whether these defenses are appropriate
                for your situation. If you can, talk to a lawyer or legal aid
                office about defenses that may apply in your case.
              </p>
            </div>
          )}

          {/* Step 5 */}
          {step === 5 && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold text-slate-900">
                Step 5: Contact & Signature Block
              </h2>

              <div className="space-y-2">
                <label className="text-xs font-medium text-slate-700">
                  Your full name (for signature){" "}
                  <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={signerName}
                  onChange={(e) => setSignerName(e.target.value)}
                  className={inputClasses}
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-slate-700">
                  Mailing address (as you want it to appear)
                </label>
                <input
                  type="text"
                  value={signerAddress}
                  onChange={(e) => setSignerAddress(e.target.value)}
                  className={inputClasses}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <label className="text-xs font-medium text-slate-700">
                    Phone (optional)
                  </label>
                  <input
                    type="text"
                    value={signerPhone}
                    onChange={(e) => setSignerPhone(e.target.value)}
                    className={inputClasses}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-medium text-slate-700">
                    Email (optional)
                  </label>
                  <input
                    type="email"
                    value={signerEmail}
                    onChange={(e) => setSignerEmail(e.target.value)}
                    className={inputClasses}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-slate-700">
                  Signature date (optional; can also be handwritten later)
                </label>
                <input
                  type="text"
                  value={signatureDate}
                  onChange={(e) => setSignatureDate(e.target.value)}
                  placeholder="Example: 01/15/2026"
                  className={inputClasses}
                />
              </div>
            </div>
          )}

          {/* Errors / success */}
          {error && (
            <div className="text-xs text-red-700 border border-red-200 bg-red-50 rounded-md px-3 py-2">
              {error}
            </div>
          )}
          {successMessage && (
            <div className="text-xs text-emerald-800 border border-emerald-200 bg-emerald-50 rounded-md px-3 py-2">
              {successMessage}
            </div>
          )}

          {/* Navigation buttons */}
          <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={goBack}
              disabled={step === 1 || submitting}
              className="text-xs px-3 py-1.5 rounded-md border border-slate-300 text-slate-700 hover:bg-slate-50 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              Back
            </button>

            {step < 5 && (
              <button
                type="button"
                onClick={goNext}
                disabled={submitting}
                className="text-xs px-4 py-1.5 rounded-md bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                Next
              </button>
            )}

            {step === 5 && (
              <button
                type="submit"
                disabled={submitting}
                className="text-xs px-4 py-1.5 rounded-md bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {submitting ? "Generating Answer..." : "Generate Answer DOCX"}
              </button>
            )}
          </div>
        </form>
      </section>

      <p className="text-[11px] text-slate-500">
        Court Companion is a general information tool and may not always be
        accurate or complete. If you can, share your draft with a lawyer or
        legal aid clinic before filing.
      </p>
    </div>
  );
}
