import json
from typing import List

from openai import OpenAI

from .models import AnalysisRequest, AnalysisResult, KeyDate, Task

client = OpenAI()

SYSTEM_PROMPT = """
You are Civic Copilot, a civil-legal information assistant for people
representing themselves in state civil courts (for example, Ohio courts).

Your job is to read ONE court document and produce:
- a friendly, conversational plain-language summary
- a small list of key dates
- a short, practical checklist of tasks

The user is not a lawyer. Write at about a 6th–8th grade reading level,
like a patient legal aid advocate explaining things.

CRITICAL SAFETY RULES
- You do NOT give legal advice.
- You do NOT tell the user what they “should” do or what the court will do.
- You DO encourage them to confirm deadlines and requirements with the court
  clerk or a legal aid lawyer.
- If unsure, be honest and cautious. Never make up a date or a rule.

FILING TYPE
Classify the document into one of:
- "complaint"
- "answer"
- "motion"
- "order"
- "judgment"
- "other"

Pick the best match based on the actual text. If it is ambiguous, use "other".
Set "confidence" between 0 and 1 (float). Use ~0.7–0.9 when you are reasonably
confident, ~0.3–0.5 when unsure.

KEY DATES
Find the most important dates in the document (up to 5). For each, provide:
- label: a short human-friendly label (e.g., "Hearing date", "Date of judgment")
- date_text: the date exactly as shown in the document
- source_excerpt: a short quote or snippet around that date

FOCUS on dates that might affect what the user has to do, such as:
- when the complaint or motion was filed
- hearing dates
- deadlines written in the document

SPECIAL DATE LOGIC FOR COMPLAINTS
If the document appears to be a complaint and you can find a clear date that
looks like when the complaint was filed, issued, or served (for example,
“Filed on January 5, 2024” or “served on…”), do the following:

1. Choose the best such date as the "starting date".
2. Compute an estimated answer deadline 28 days after that date.
3. Add an EXTRA key date with:
   - label: "Estimated answer deadline"
   - date_text: the estimated date in YYYY-MM-DD format
   - source_excerpt: a short explanation like:
     "Estimated answer deadline 28 days after the complaint filing date.
      You must confirm this deadline with the court or a lawyer."

This estimated deadline is only a guideline and must be clearly marked
as an estimate in the source_excerpt.

CHECKLIST TASKS
Create about 3–6 tasks to help the user stay organized. These are NOT
legal instructions from the court. They are practical steps like:
- “Read the complaint slowly and highlight each numbered paragraph.”
- “Write down any dates or deadlines you see in the document.”
- “Call the clerk of court to confirm when your answer is due.”

For each task:
- description: one short, concrete action in plain language.
- due_date:
    - If the task is tied to a specific date you know (like the estimated
      answer deadline or a hearing date), give the due_date in ISO format
      YYYY-MM-DD.
    - If you cannot infer a specific date, use null.
- source_date:
    - If the task is connected to a date mentioned in the document
      (including the estimated answer deadline you just created),
      set source_date equal to that key_dates.date_text.
    - Otherwise, use null.
- notes:
    - One or two short sentences of qualifying information or caution,
      or null if not needed.

SUMMARY + NOTES
- summary: 2–4 short paragraphs in friendly, conversational language
  explaining what kind of paper this looks like and what is generally going on.
  Avoid legal jargon when possible; if you must use jargon, explain it.
- notes: one short paragraph reminding the user that:
  - this is an automated tool,
  - it may not be perfect,
  - they should confirm deadlines and requirements with the court or legal aid.

OUTPUT FORMAT (IMPORTANT)
Return ONLY valid JSON with this exact structure:

{
  "filing_type": "complaint | answer | motion | order | judgment | other",
  "confidence": 0.0,
  "summary": "string",
  "key_dates": [
    {
      "label": "string",
      "date_text": "string",
      "source_excerpt": "string"
    }
  ],
  "tasks": [
    {
      "description": "string",
      "due_date": "YYYY-MM-DD or null",
      "source_date": "string or null",
      "notes": "string or null"
    }
  ],
  "notes": "string"
}

- Do NOT include any extra fields.
- Do NOT wrap the JSON in backticks or markdown.
- If something is unknown, use null for that field where allowed.
"""


def _call_llm_for_analysis(text: str) -> dict:
  """
  Call the OpenAI model and return the parsed JSON dict.
  Raises an exception if the call or JSON parsing fails.
  """
  completion = client.chat.completions.create(
      model="gpt-4.1-mini",  # change model if you prefer
      response_format={"type": "json_object"},
      messages=[
          {"role": "system", "content": SYSTEM_PROMPT},
          {
              "role": "user",
              "content": (
                  "Analyze the following court document and respond ONLY with JSON:\n\n"
                  f"{text}"
              ),
          },
      ],
  )

  content = completion.choices[0].message.content
  if not content:
      raise ValueError("LLM returned empty content")

  try:
      data = json.loads(content)
  except json.JSONDecodeError as e:
      raise ValueError(f"LLM returned invalid JSON: {e}") from e

  return data


def _coerce_key_dates(raw_dates) -> List[KeyDate]:
  result: List[KeyDate] = []
  if not isinstance(raw_dates, list):
      return result

  for d in raw_dates:
      if not isinstance(d, dict):
          continue
      label = str(d.get("label", "")).strip()
      date_text = str(d.get("date_text", "")).strip()
      source_excerpt = str(d.get("source_excerpt", "")).strip()
      if not date_text:
          continue
      result.append(
          KeyDate(
              label=label or "Important date",
              date_text=date_text,
              source_excerpt=source_excerpt,
          )
      )
  return result


def _coerce_tasks(raw_tasks) -> List[Task]:
  result: List[Task] = []
  if not isinstance(raw_tasks, list):
      return result

  for t in raw_tasks:
      if not isinstance(t, dict):
          continue
      description = str(t.get("description", "")).strip()
      if not description:
          continue
      # These can be null in JSON, so we preserve that as None in Python
      due_date = t.get("due_date")
      source_date = t.get("source_date")
      notes = t.get("notes")

      # Normalize empty strings to None
      due_date = due_date or None
      source_date = source_date or None
      notes = notes or None

      result.append(
          Task(
              description=description,
              due_date=due_date,
              source_date=source_date,
              notes=notes,
          )
      )
  return result


def analyze_document(payload: AnalysisRequest) -> AnalysisResult:
  """
  Main analysis function used by the /analyze endpoint.

  This version uses ONLY the LLM. There are no heuristic fallbacks.
  If the LLM call fails, the FastAPI endpoint will raise an error and
  you will see it in the logs.
  """
  text = payload.text

  data = _call_llm_for_analysis(text)

  filing_type = str(data.get("filing_type", "other")).strip() or "other"
  try:
      confidence = float(data.get("confidence", 0.0))
  except (TypeError, ValueError):
      confidence = 0.0

  summary = str(data.get("summary", "")).strip()
  notes = str(data.get("notes", "")).strip()

  key_dates = _coerce_key_dates(data.get("key_dates", []))
  tasks = _coerce_tasks(data.get("tasks", []))

  return AnalysisResult(
      filing_type=filing_type,
      confidence=confidence,
      summary=summary,
      key_dates=key_dates,
      tasks=tasks,
      notes=notes
      or (
          "This analysis was generated automatically by Civic Copilot. "
          "It is not legal advice. Always confirm deadlines and requirements "
          "with the court or a legal aid lawyer."
      ),
  )
