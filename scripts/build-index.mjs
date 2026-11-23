// npm run build / npm run validate: scan the data folder, check every file, write quizzes.json.
import fs from "node:fs";
import { buildIndex, INDEX_FILE } from "./quiz-index.mjs";

const { quizzes, errors, warnings, total } = buildIndex();
if (errors.length) {
  console.error(`\nBuild failed with ${errors.length} problem(s):\n`);
  errors.forEach((e) => console.error(" - " + e));
  console.error(
    "\nFix the file(s) above and push again. The live site keeps its last good version.",
  );
  process.exit(1);
}
const next = JSON.stringify(quizzes, null, 2) + "\n";
const prev = fs.existsSync(INDEX_FILE)
  ? fs.readFileSync(INDEX_FILE, "utf8")
  : "";
if (next !== prev) {
  fs.writeFileSync(INDEX_FILE, next);
  console.log(
    "Updated quizzes.json (generated automatically, do not edit by hand)",
  );
}
warnings.forEach((w) => console.warn("warning: " + w));
console.log(`OK: found ${quizzes.length} quizzes, ${total} questions.`);
quizzes.forEach((q) =>
  console.log(
    `  ${String(q.count).padStart(3)}  ${q.file}  ->  ${q.group} / ${q.name}`,
  ),
);
