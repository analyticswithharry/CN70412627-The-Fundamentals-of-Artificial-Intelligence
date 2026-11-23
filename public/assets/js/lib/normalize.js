// Turns any reasonable quiz JSON into one standard shape. DOM-free, so the browser and the build script share it.
// Accepted files:
//   - a bare array of questions
//   - an object { title, group, description, chip, order, questions: [...] }
//     (a file with a "lecture" field, like L5, is grouped under "Lectures" and ordered by lecture number automatically)
//   - the original export { course, note, total, questions: [...] }
// Accepted question styles:
//   - options as objects { id, text } or as plain strings; answer as ["A","D"], "A", the option text, or a 0-based number
//   - older style: { question, options: [...], correctAnswer: "text" }

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const ACRONYMS = new Set([
  "ai",
  "ml",
  "knn",
  "nlp",
  "eu",
  "mcq",
  "cnn",
  "rnn",
  "llm",
  "gpu",
  "cpu",
  "api",
  "sql",
  "uml",
  "erd",
  "dfd",
  "sdlc",
  "gdpr",
  "elsea",
  "agi",
]);
const SMALL = new Set(["and", "of", "the", "in", "to", "for", "vs", "a", "on"]);
const TYPES = ["single", "true_false", "multiple"];

export function humanize(name) {
  const base = String(name)
    .split("/")
    .pop()
    .replace(/\.json$/i, "");
  return base
    .split(/[_\-\s]+/)
    .filter(Boolean)
    .map((w, i) => {
      const lw = w.toLowerCase();
      if (/^[a-z]\d+$/i.test(w) || ACRONYMS.has(lw)) return w.toUpperCase();
      if (i > 0 && SMALL.has(lw)) return lw;
      return w.charAt(0).toUpperCase() + w.slice(1);
    })
    .join(" ");
}

const folderGroup = (fileKey) =>
  fileKey.includes("/") ? humanize(fileKey.split("/").slice(-2, -1)[0]) : "";

export function normalizeQuestion(q, fileKey, i) {
  const problems = [];
  const bad = (message) => problems.push({ level: "error", message });
  const warn = (message) => problems.push({ level: "warn", message });
  if (!q || typeof q !== "object") {
    bad("is not an object");
    return { problems };
  }

  const text = q.question ?? q.text ?? q.prompt;
  if (text === undefined || String(text).trim() === "")
    bad('missing "question" text');

  const rawOpts = q.options ?? q.choices;
  let options = [];
  if (!Array.isArray(rawOpts) || rawOpts.length < 2)
    bad("needs at least 2 options");
  else {
    options = rawOpts.map((o, k) =>
      o && typeof o === "object"
        ? {
            id: String(o.id ?? LETTERS[k]),
            text: String(o.text ?? o.label ?? o.option ?? ""),
          }
        : { id: LETTERS[k], text: String(o) },
    );
    if (options.some((o) => !o.text.trim())) bad("every option needs text");
    if (new Set(options.map((o) => o.id)).size !== options.length)
      bad("option ids must be unique");
  }

  const rawAnswer =
    q.answer ?? q.answers ?? q.correctAnswer ?? q.correctAnswers ?? q.correct;
  let answer = [];
  if (rawAnswer === undefined) bad('missing "answer"');
  else {
    const resolve = (v) => {
      const s = String(v).trim().toLowerCase();
      const byId = options.find((o) => o.id.toLowerCase() === s);
      if (byId) return byId.id;
      const byText = options.find((o) => o.text.trim().toLowerCase() === s);
      if (byText) return byText.id;
      if (
        typeof v === "number" &&
        Number.isInteger(v) &&
        v >= 0 &&
        v < options.length
      )
        return options[v].id;
      return null;
    };
    for (const v of Array.isArray(rawAnswer) ? rawAnswer : [rawAnswer]) {
      const id = resolve(v);
      if (id === null)
        bad(`answer "${v}" does not match any option id or option text`);
      else if (!answer.includes(id)) answer.push(id);
    }
  }

  let type = TYPES.includes(q.type) ? q.type : null;
  if (!type)
    type =
      answer.length > 1
        ? "multiple"
        : options.length === 2 &&
            options.every((o) => /^(true|false)$/i.test(o.text.trim()))
          ? "true_false"
          : "single";
  if (type !== "multiple" && answer.length > 1) {
    warn(
      `${type} question has ${answer.length} answers, treated as "multiple"`,
    );
    type = "multiple";
  }
  if (
    type !== "multiple" &&
    answer.length === 0 &&
    rawAnswer !== undefined &&
    !problems.some((p) => p.level === "error")
  )
    bad(`${type} questions need one correct answer`);
  if (type === "true_false" && options.length !== 2) {
    warn("true_false should have exactly 2 options, treated as single");
    type = "single";
  }

  let instruction = q.instruction ? String(q.instruction) : "";
  if (type === "multiple") {
    if (!instruction)
      instruction =
        answer.length === 0
          ? "Choose ALL correct answers. There may be none."
          : "Select all that apply.";
    else if (answer.length === 0 && !/none/i.test(instruction))
      instruction += " There may be none.";
  }

  const stem = fileKey
    .split("/")
    .pop()
    .replace(/\.json$/i, "");
  const out = {
    ...q,
    id: String(q.id ?? `${stem}-${i + 1}`),
    type,
    question: String(text ?? ""),
    options,
    answer,
    explanation: String(q.explanation ?? q.insight ?? q.rationale ?? ""),
    instruction,
  };
  return { question: out, problems };
}

// Returns { meta, questions, problems } where problems = [{ level, index, message }]. error = { message } for unusable files.
export function normalizeQuiz(raw, fileKey) {
  const isArr = Array.isArray(raw);
  const list = isArr
    ? raw
    : raw && Array.isArray(raw.questions)
      ? raw.questions
      : null;
  if (!list)
    return {
      error:
        'must be an array of questions, or an object with a "questions" array',
    };
  const lec = !isArr && raw.lecture ? String(raw.lecture) : "";
  const lecNum = (lec.match(/\d+/) || [])[0];
  const meta = {
    title: (!isArr && raw.title) || humanize(fileKey),
    group:
      (!isArr && raw.group) ||
      folderGroup(fileKey) ||
      (lec ? "Lectures" : "Quizzes"),
    description:
      (!isArr && (raw.description || (raw.pdf ? `Based on ${raw.pdf}` : ""))) ||
      "",
    chip: (!isArr && (raw.chip || lec)) || "",
    order:
      !isArr && Number.isFinite(raw.order)
        ? raw.order
        : lecNum
          ? 100 + parseInt(lecNum, 10)
          : 1000,
  };
  const questions = [],
    problems = [],
    seen = new Set();
  list.forEach((q, i) => {
    const r = normalizeQuestion(q, fileKey, i);
    r.problems.forEach((p) => problems.push({ ...p, index: i + 1 }));
    if (!r.question || r.problems.some((p) => p.level === "error")) return;
    const item = r.question;
    if (seen.has(item.id)) {
      problems.push({
        level: "warn",
        index: i + 1,
        message: `duplicate id "${item.id}" inside this file, renamed automatically`,
      });
      item.id = `${item.id}-${i + 1}`;
    }
    seen.add(item.id);
    questions.push(item);
  });
  return { meta, questions, problems };
}
