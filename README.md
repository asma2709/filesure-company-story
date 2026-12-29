# Tarangini Packaging Private Limited — Company Story

A single-file, zero-dependency web page (`index.html`) that turns a company's filings JSON into a plain-English company story for CAs, lawyers, and business owners.

## How it works

- **Self-contained**: All HTML, CSS, JavaScript, and the built-in fictional sample dataset live in `index.html` with no external libraries, backend, or build step.
- **Pipeline**:
  1. `parseInput(rawText)` validates JSON syntax (reporting parser location details on error) and checks for a `filings` array.
  2. `analyze(data, rawText, broken)` sorts records by date, normalises units to `₹ lakh`, resolves revised/duplicate accounts, detects anomalies, and builds timeline events.
  3. `render(st)` populates the hero metrics, five-point plain-English summary (with links to Data quality cards), year-by-year timeline, scrollable SVG charts (auto-scrolled to the latest year), financial table, Data quality cards, and the exact raw JSON view.
- **Interactive testing**: Use **Try your file** in the top navigation (or scroll to **Try another filings file**) to load a `.json` file up to 1 MB, paste JSON, or reset to the built-in sample. Successful loads scroll to the top and show a confirmation banner with a **Back to loader** link.

## How data problems are handled

Every detected issue is categorised and shown in **Data quality** without silently inventing numbers or overwriting original figures:

- **Fixed**: Problems settled by the filings themselves (e.g., duplicate `S1081` with two date formats, mixed `rupees`/`lakhs`/`crores` units converted to `₹ lakh`, revised FY 2021–22 accounts `S1166` → `S1171`).
- **Flagged**: Unusual or conflicting records that filings cannot settle (e.g., implausible FY 2023–24 revenue `₹8.91 lakh` with a margin close to nearby years, loan repayment `S1190` dated before matching registration `S1102`, ID/date sequence inconsistency, late FY 2019–20 filing, part-year first FY).
- **Missing**: Absent records (e.g., missing FY 2020–21 accounts and missing annual returns), left as gaps rather than estimated.

## How to test

1. **Automated analysis & fixture test** (Node.js, zero dependencies):
   ```sh
   node test-analysis.js
   ```
2. **Browser testing**:
   ```sh
   python -m http.server 8000
   ```
   Open `http://localhost:8000/` at `320px`, `360px`, and `1280px` and test the fixtures in `test-data/`:
   - `sample.json` — default fictional dataset
   - `empty-list.json` — empty `filings` array
   - `broken-json.json` — invalid JSON (shows syntax error detail and keeps current view)
   - `wrong-shape.json` — valid JSON missing `filings`
   - `one-year.json` — single financial year
   - `latest-loss.json` — latest year is a loss
   - `falling-revenue.json` — declining revenue (`fell`)
   - `sixty-years.json` — 60 financial years (scrolls inside chart container only)
   - `long-name.json` — very long company name
   - `over-500.json` — 505 records (capped at 500 with a Flagged notice)
