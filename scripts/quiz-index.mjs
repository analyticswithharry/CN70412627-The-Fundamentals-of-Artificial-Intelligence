// Finds every quiz JSON file in the data folder, checks it, and builds the quiz list.
// Used by the build (scripts/build-index.mjs) and by the dev server, so nothing has to be registered by hand.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { normalizeQuiz } from "../public/assets/js/lib/normalize.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const PUBLIC = path.join(ROOT, "public");
export const DATA_DIR = path.join(PUBLIC, "assets", "data", "cn7041");
export const INDEX_FILE = path.join(DATA_DIR, "quizzes.json");
const IGNORE = new Set(["quizzes.json", "course.json"]);
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\uFE0F]/u;
const natural = (a, b) =>
  a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });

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

function findJson(dir, rel = "") {
  let out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith("_") || entry.name.startsWith(".")) continue; // _draft.json is ignored on purpose
    const r = rel ? `${rel}/${entry.name}` : entry.name;
    if (entry.isDirectory())
      out = out.concat(findJson(path.join(dir, entry.name), r));
    else if (entry.name.endsWith(".json") && !IGNORE.has(entry.name))
      out.push(r);
  }
  return out;
}

export function buildIndex() {
  const errors = [],
    warnings = [],
    quizzes = [];
  const seenIds = new Map();
  let total = 0;

  for (const file of findJson(DATA_DIR).sort(natural)) {
    let raw;
    try {
      const text = fs.readFileSync(path.join(DATA_DIR, file), "utf8");
      if (EMOJI.test(text))
        errors.push(
          `${file}: contains an emoji, please remove it (icons come from Font Awesome)`,
        );
      raw = JSON.parse(text);
    } catch (e) {
      errors.push(`${file}: invalid JSON (${e.message})`);
      continue;
    }

    const res = normalizeQuiz(raw, file);
    if (res.error) {
      errors.push(`${file}: ${res.error}`);
      continue;
    }
    res.problems.forEach((p) =>
      (p.level === "error" ? errors : warnings).push(
        `${file} question #${p.index}: ${p.message}`,
      ),
    );
    if (!res.questions.length) {
      warnings.push(
        `${file}: no usable questions, so it was left out of the quiz list`,
      );
      continue;
    }

    res.questions.forEach((q) => {
      if (seenIds.has(q.id))
        warnings.push(
          `${file}: id "${q.id}" is also used in ${seenIds.get(q.id)} (handled automatically in mixed practice)`,
        );
      else seenIds.set(q.id, file);
      if (q.image && !/^(https?:)?\/\//.test(q.image)) {
        if (!existsExact(q.image.replace(/^\//, "")))
          errors.push(
            `${file} question ${q.id}: image not found "${q.image}" (path is from the public/ folder, case-sensitive)`,
          );
        else if (!q.imageAlt)
          warnings.push(
            `${file} question ${q.id}: has an image but no imageAlt`,
          );
      }
    });

    quizzes.push({
      name: res.meta.title,
      file,
      group: res.meta.group,
      description: res.meta.description,
      count: res.questions.length,
      chip: res.meta.chip,
      order: res.meta.order,
    });
    total += res.questions.length;
  }

  quizzes.sort((a, b) => a.order - b.order || natural(a.file, b.file));
  return { quizzes, errors, warnings, total };
}
