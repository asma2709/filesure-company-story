const fs = require("fs");
const assert = require("assert");

const html = fs.readFileSync("index.html", "utf8");
const jsonTag = '<script type="application/json" id="data">';
const jsonStart = html.indexOf(jsonTag) + jsonTag.length;
const jsonEnd = html.indexOf("</script>", jsonStart);
const sampleRaw = html.slice(jsonStart, jsonEnd);
const jsStart = html.indexOf("<script>", jsonEnd) + 8;
const jsEnd = html.indexOf("</script>", jsStart);
const js = html.slice(jsStart, jsEnd);

function createHarness(initialText) {
  const handlers = {};
  const els = { data: { textContent: initialText } };
  const makeEl = id => (els[id] = els[id] || {
    id, textContent: "", innerHTML: "", value: "", className: "", hidden: true,
    clientWidth: 284, scrollWidth: 472, scrollLeft: 0,
    addEventListener: (ev, fn) => { handlers[id + ":" + ev] = fn; }
  });
  const doc = { getElementById: makeEl, title: "" };
  let scrolledTo = null;
  const win = { document: doc, addEventListener: () => {}, scrollTo: (x, y) => { scrolledTo = [x, y]; } };
  new Function("document", "addEventListener", "window", js)(doc, () => {}, win);
  return { els, handlers, doc, getScrolled: () => scrolledTo };
}

// 1. Sample analysis checks: ensure no detected problem is silently dropped
const sample = createHarness(sampleRaw);
const issueTitles = [...sample.els.issues.innerHTML.matchAll(/<p><b>([^<]+)<\/b><\/p>/g)].map(m => m[1]);
const expectedIssues = [
  "Implausible figures for FY 2023-24",
  "Filing ID and date sequence inconsistency",
  "Loan repayment date does not fit",
  "No accounts for FY 2020-21",
  "Revised accounts for FY 2021-22",
  "Duplicate filing S1081",
  "Mixed money units",
  "Annual returns not in the data",
  "Later filing for FY 2019-20",
  "First year is a part year"
];
for (const title of expectedIssues) {
  assert(issueTitles.includes(title), "Missing expected issue: " + title);
}
assert(sample.els.issues.innerHTML.includes("S1102"), "S1190 sequence check should reference S1102");
assert(sample.els.issues.innerHTML.includes("₹18,40,000"), "Mixed units card should format rupee amounts with ₹ and Indian commas");
assert(!sample.els.issues.innerHTML.includes("possible but unconfirmed"), "FY 2023-24 card should not repeat 'possible but unconfirmed'");
assert(sample.els.raw.textContent === sampleRaw, "Raw JSON should be exact original text, not reformatted");
assert(sample.els.c1.scrollLeft === sample.els.c1.scrollWidth, "Chart should auto-scroll to latest year on mobile");
assert(sample.els.sum.innerHTML.includes('href="#dq-0"'), "Summary should link warnings to Data quality cards");
assert(sample.els.sum.innerHTML.includes("whether the loan is repaid is unconfirmed"), "Summary loan point should mention unconfirmed repayment");
assert(sample.els.sum.innerHTML.includes("FY 2023-24 is doubtful"), "Summary should note doubtful profit year");
assert(sample.els.sum.innerHTML.includes("Meera Joshi and Farah Khan"), "Summary should join director names with 'and'");
assert(!sample.els.sum.innerHTML.includes("2 Dec 2020) and Farah Khan"), "Summary should not repeat the same filing date twice in board point");
assert(sample.els.sum.innerHTML.includes("FY 2023-24 revenue looks far too low"), "Summary should use plain-English warning lines");
assert(sample.els.rows.innerHTML.includes("Growth from 2016-17 is not shown because 2016-17 was a part year."), "Table should omit growth % after part year and explain why");

// 2. Test fixtures
const loadFixture = (name) => {
  const h = createHarness(sampleRaw);
  const raw = fs.readFileSync("test-data/" + name, "utf8");
  h.els.paste = h.els.paste || { value: "" };
  h.els.paste.value = raw;
  h.handlers["loadBtn:click"]();
  return h;
};

const empty = loadFixture("empty-list.json");
assert(empty.els.msg.textContent.includes("Loaded 0 records"));
assert(empty.els.line.textContent.includes("No filings"));

const broken = loadFixture("broken-json.json");
assert(broken.els.msg.textContent.includes("Invalid JSON"));
assert(broken.els.rows.innerHTML.includes("FY 2016-17"), "Broken JSON should keep current page");

const wrong = loadFixture("wrong-shape.json");
assert(wrong.els.msg.textContent.includes('missing a "filings" array'));

const oneYr = loadFixture("one-year.json");
assert(oneYr.els.line.textContent.includes("FY 2023-24"));

const latestLoss = loadFixture("latest-loss.json");
assert(!latestLoss.els.keys.innerHTML.includes("−₹41.5 lakh"), "Latest-year loss must not show minus sign after Loss label");
assert(latestLoss.els.keys.innerHTML.includes("₹41.5 lakh"));

const falling = loadFixture("falling-revenue.json");
assert(falling.els.line.textContent.includes("Revenue fell"));

const sixty = loadFixture("sixty-years.json");
assert((sixty.els.rows.innerHTML.match(/<tr>/g) || []).length === 60);

const longName = loadFixture("long-name.json");
assert(longName.doc.title.includes("Sri Venkateshwara"));

const over500 = loadFixture("over-500.json");
assert(over500.els.msg.textContent.includes("Loaded 500 records"));
assert(over500.els.issues.innerHTML.includes("Only the first 500 of 505 records were processed"));

// 3. Company name formats: text, object, missing, and invalid values
const loadJson = (obj) => {
  const h = createHarness(sampleRaw);
  h.els.paste = h.els.paste || { value: "" };
  h.els.paste.value = JSON.stringify(obj);
  h.handlers["loadBtn:click"]();
  return h;
};

const coText = loadJson({ company: "Kaveri Mills Private Limited", filings: [] });
assert.strictEqual(coText.els.name.textContent, "Kaveri Mills Private Limited");
assert.strictEqual(coText.doc.title, "Kaveri Mills Private Limited: company story from filings");
assert(coText.els.foot.textContent.startsWith("Kaveri Mills Private Limited. "));

const coObj = loadJson({ company: { name: "BluePeak Foods Private Limited" }, filings: [] });
assert.strictEqual(coObj.els.name.textContent, "BluePeak Foods Private Limited");
assert.strictEqual(coObj.doc.title, "BluePeak Foods Private Limited: company story from filings");
assert(coObj.els.foot.textContent.startsWith("BluePeak Foods Private Limited. "));

for (const badCo of [undefined, null, "", "   ", 123, ["Acme"], {}, { name: "  " }]) {
  const coBad = loadJson({ company: badCo, filings: [] });
  assert.strictEqual(coBad.els.name.textContent, "Company story");
  assert.strictEqual(coBad.doc.title, "Company story: company story from filings");
  assert(!coBad.els.name.textContent.includes("Not stated") && !coBad.els.name.textContent.includes("object Object"));
  assert(coBad.els.foot.textContent.startsWith("This page summarises"));
}

console.log("All analysis and fixture tests PASSED (" + expectedIssues.length + " sample checks, 9 fixtures, company-name checks).");
