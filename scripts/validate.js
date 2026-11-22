// Runs on every Vercel build (npm run build). A bad JSON file, a wrong answer id or a missing image fails the deploy.
const fs = require("fs");
const path = require("path");

const PUBLIC = path.join(__dirname, "..", "public");
const DATA = path.join(PUBLIC, "assets", "data", "cn7041");
const INDEX = path.join(DATA, "quizzes.json");
const TYPES = ["single", "true_false", "multiple"];
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\uFE0F]/u;
const errors = [];
const warnings = [];
const err = (m) => errors.push(m);

// Case-sensitive existence check: Vercel runs on Linux, where Diagram.PNG and diagram.png are different files.
function existsExact(rel) {
  let dir = PUBLIC;
  for (const part of rel.split("/").filter(Boolean)) {
    if (!fs.existsSync(dir) || !fs.readdirSync(dir).includes(part))
      return false;
    dir = path.join(dir, part);
  }
  return true;
}

function read(file) {
  try {
    const text = fs.readFileSync(file, "utf8");
    if (EMOJI.test(text))
      err(
        `${path.basename(file)}: contains an emoji, please remove it (icons come from Font Awesome)`,
      );
    return JSON.parse(text);
  } catch (e) {
    err(`${path.basename(file)}: invalid JSON (${e.message})`);
    return null;
  }
}

const quizzes = read(INDEX) || [];
const seenIds = new Map();
let total = 0;
let countsChanged = false;

quizzes.forEach((entry) => {
  if (!entry.name || !entry.file)
    return err(`quizzes.json: every entry needs "name" and "file"`);
  const file = path.join(DATA, entry.file);
  if (!fs.existsSync(file))
    return err(`quizzes.json: file "${entry.file}" does not exist`);
  const qs = read(file);
  if (!qs) return;
  if (!Array.isArray(qs))
    return err(`${entry.file}: must be a JSON array of questions`);

  qs.forEach((q, i) => {
    const at = `${entry.file} question #${i + 1}${q.id ? ` (${q.id})` : ""}`;
    ["id", "question", "options", "answer", "explanation"].forEach((k) => {
      if (q[k] === undefined || q[k] === "") err(`${at}: missing "${k}"`);
    });
    if (q.id !== undefined) {
      if (seenIds.has(q.id))
        err(`${at}: duplicate id "${q.id}" (also in ${seenIds.get(q.id)})`);
      seenIds.set(q.id, entry.file);
    }
    if (!TYPES.includes(q.type))
      err(`${at}: type must be one of ${TYPES.join(", ")}`);

    const opts = Array.isArray(q.options) ? q.options : [];
    const ids = opts.map((o) => o && o.id);
    if (opts.length < 2) err(`${at}: needs at least 2 options`);
    opts.forEach((o) => {
      if (!o || !o.id || !o.text)
        err(`${at}: every option needs "id" and "text"`);
    });
    if (new Set(ids).size !== ids.length)
      err(`${at}: option ids must be unique`);

    if (!Array.isArray(q.answer))
      err(`${at}: "answer" must be a list of option ids`);
    else {
      q.answer.forEach((a) => {
        if (!ids.includes(a))
          err(
            `${at}: answer "${a}" is not one of the option ids (${ids.join(", ")})`,
          );
      });
      if (new Set(q.answer).size !== q.answer.length)
        err(`${at}: answer lists the same id twice`);
      if (
        (q.type === "single" || q.type === "true_false") &&
        q.answer.length !== 1
      )
        err(`${at}: ${q.type} questions need exactly one correct answer`);
      if (q.type === "true_false" && opts.length !== 2)
        err(`${at}: true_false questions need exactly 2 options`);
      if (
        q.type === "multiple" &&
        q.answer.length === 0 &&
        !/none/i.test(q.instruction || "")
      ) {
        err(
          `${at}: no correct answer, so the "instruction" must say there may be none (players need the "None of these" choice)`,
        );
      }
    }
    if (q.image) {
      if (
        !/^(https?:)?\/\//.test(q.image) &&
        !existsExact(q.image.replace(/^\//, ""))
      )
        err(
          `${at}: image not found "${q.image}" (path is from the public/ folder, case-sensitive)`,
        );
      if (!q.imageAlt) warnings.push(`${at}: has an image but no imageAlt`);
    }
  });

  total += qs.length;
  if (entry.count !== qs.length) {
    entry.count = qs.length;
    countsChanged = true;
  }
});

// Quiz files that exist but are not listed would never show up in the site.
fs.readdirSync(DATA)
  .filter(
    (f) => f.endsWith(".json") && !["quizzes.json", "course.json"].includes(f),
  )
  .forEach((f) => {
    if (!quizzes.some((e) => e.file === f))
      warnings.push(
        `${f}: not listed in quizzes.json, so it will not appear on the site`,
      );
  });

if (errors.length) {
  console.error(`\nValidation failed with ${errors.length} problem(s):\n`);
  errors.forEach((e) => console.error(" - " + e));
  process.exit(1);
}
if (countsChanged) {
  fs.writeFileSync(INDEX, JSON.stringify(quizzes, null, 2) + "\n");
  console.log("Updated question counts in quizzes.json");
}
warnings.forEach((w) => console.warn("warning: " + w));
console.log(
  `OK: ${quizzes.length} quizzes, ${total} questions, all answers and image paths valid.`,
);
