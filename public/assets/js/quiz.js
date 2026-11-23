import "./lib/theme.js";
import { normalizeQuiz } from "./lib/normalize.js";
import {
  esc,
  asset,
  isCorrect,
  isMulti,
  fmtTime,
  shuffle,
  store,
  answerText,
} from "./lib/util.js";

const DATA = "/assets/data/cn7041/";
const $ = (id) => document.getElementById(id);
const SETTINGS = [
  "interactive-feedback",
  "show-explanation",
  "shuffle-q",
  "shuffle-a",
];
const ORIGIN = {
  "generated from lecture slides": ["Generated from slides", "gen"],
  "converted from short question": ["Converted short question", ""],
  "your quiz file (short question converted to MCQ)": [
    "Converted short question",
    "",
  ],
};
const OK = '<i class="fas fa-check"></i>',
  NO = '<i class="fas fa-xmark"></i>';

let quizzes = [],
  selected = null;
let list = [],
  idx = 0,
  answers = {},
  title = "",
  quizKey = "",
  lengthVal = "0";
let picked = new Set(),
  none = false,
  finished = false;
let startedAt = 0,
  timerId = null;

const feedbackOn = () => $("interactive-feedback").checked;
const scoreNow = () => list.filter((q) => isCorrect(q, answers[q.id])).length;
const display = (e) => (e.chip ? `${e.chip} \u00b7 ${e.name}` : e.name);

/* ================= setup screen ================= */
function loadSettings() {
  const s = store.get("cn7041_settings") || {};
  SETTINGS.forEach((id) => {
    if (typeof s[id] === "boolean") $(id).checked = s[id];
  });
  const r = document.querySelector(
    `input[name="length"][value="${s.length ?? "0"}"]`,
  );
  if (r) r.checked = true;
}
function saveSettings() {
  const s = {
    length: document.querySelector('input[name="length"]:checked').value,
  };
  SETTINGS.forEach((id) => {
    s[id] = $(id).checked;
  });
  store.set("cn7041_settings", s);
}
document.querySelector(".opts").addEventListener("change", () => {
  saveSettings();
  updateSummary();
});

const hueOf = (chip) => {
  const n = (String(chip).match(/\d+/) || [0])[0];
  return (Number(n) * 47 + 160) % 360;
};

function cardHtml(c) {
  return `<button type="button" class="qcard" data-key="${esc(c.key)}" aria-pressed="false" style="--hue:${c.hue}">
    <span class="qc-top"><span class="qc-chip">${c.chip ? esc(c.chip) : `<i class="fas ${c.icon || "fa-file-lines"}"></i>`}</span>${c.best != null ? `<span class="qc-best"><i class="fas fa-trophy"></i> Best ${c.best}%</span>` : ""}</span>
    <span class="qc-title">${esc(c.name)}</span><span class="qc-desc">${esc(c.desc || "")}</span>
    <span class="qc-foot"><span><i class="fas fa-list-check"></i> ${c.count} questions</span><i class="fas fa-arrow-right qc-go"></i></span></button>`;
}

function renderGrid() {
  const best = store.get("cn7041_best") || {};
  const total = quizzes.reduce((n, q) => n + (q.count || 0), 0);
  let html = `<h3 class="group-title">Mixed practice</h3><div class="cards">${cardHtml({ key: "__all__", name: "All questions", desc: "Every question from every quiz, shuffled together.", count: total, hue: 178, icon: "fa-shuffle", best: best.__all__ })}</div>`;
  const groups = new Map();
  quizzes.forEach((q) => {
    const g = q.group || "Quizzes";
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(q);
  });
  groups.forEach((items, g) => {
    html += `<h3 class="group-title">${esc(g)}</h3><div class="cards">${items.map((q) => cardHtml({ key: q.file, chip: q.chip, name: q.name, desc: q.description, count: q.count, hue: hueOf(q.chip), best: best[q.file] })).join("")}</div>`;
  });
  $("quiz-grid").innerHTML = html;
}

async function loadQuizList() {
  try {
    quizzes = await (await fetch(DATA + "quizzes.json")).json();
  } catch (e) {
    $("quiz-grid").innerHTML =
      '<p class="muted">Could not load the quiz list. Run the site from a web server, not by double-clicking.</p>';
    return;
  }
  if (!quizzes.length) {
    $("quiz-grid").innerHTML =
      '<p class="muted">No quizzes found yet. Add a .json file to public/assets/data/cn7041/.</p>';
    return;
  }
  renderGrid();
}

function select(key) {
  selected = key;
  document.querySelectorAll(".qcard").forEach((c) => {
    const on = c.dataset.key === key;
    c.classList.toggle("on", on);
    c.setAttribute("aria-pressed", String(on));
  });
  $("start-quiz-btn").disabled = !key;
  updateSummary();
}
function updateSummary() {
  if (!selected) {
    $("selection").textContent = "Pick a quiz to begin";
    return;
  }
  const e = quizzes.find((x) => x.file === selected);
  const count =
    selected === "__all__" ? quizzes.reduce((n, q) => n + q.count, 0) : e.count;
  const n = parseInt(
    document.querySelector('input[name="length"]:checked').value,
    10,
  );
  const shown = n && n < count ? `${n} random of ${count}` : `${count}`;
  $("selection").innerHTML =
    `${esc(selected === "__all__" ? "All questions" : display(e))}<small>${shown} questions</small>`;
}
$("quiz-grid").addEventListener("click", (ev) => {
  const c = ev.target.closest(".qcard");
  if (c) select(c.dataset.key);
});
$("quiz-grid").addEventListener("dblclick", (ev) => {
  if (ev.target.closest(".qcard") && selected) $("start-quiz-btn").click();
});

// Reads a quiz file in any supported format and returns clean questions.
async function loadFile(file) {
  const res = await fetch(DATA + file);
  if (!res.ok) throw new Error(`${file} not found`);
  const parsed = normalizeQuiz(await res.json(), file);
  if (parsed.error) throw new Error(`${file}: ${parsed.error}`);
  return parsed.questions;
}

async function startQuiz(key, len) {
  let qs = [],
    name = "";
  try {
    if (key === "__all__") {
      qs = (
        await Promise.all(
          quizzes.map((q) =>
            loadFile(q.file).then((items) =>
              items.map((it) => ({ ...it, __file: q.file })),
            ),
          ),
        )
      ).flat();
      const seen = new Set();
      qs.forEach((q) => {
        if (seen.has(q.id)) q.id = `${q.__file}:${q.id}`;
        seen.add(q.id);
      });
      name = "All questions";
    } else {
      const e = quizzes.find((x) => x.file === key);
      qs = await loadFile(key);
      name = display(e);
    }
  } catch (e) {
    return alert("Could not start the quiz: " + e.message);
  }
  const n = parseInt(len, 10);
  if (n && n < qs.length) {
    qs = shuffle(qs).slice(0, n);
    name += ` (${n} random)`;
  } else if ($("shuffle-q").checked) qs = shuffle(qs);
  if (!qs.length) return alert("This quiz has no questions yet.");
  store.set("cn7041_last", { key, length: String(len) });
  begin(qs, name, key, String(len));
}
$("start-quiz-btn").addEventListener(
  "click",
  () =>
    selected &&
    startQuiz(
      selected,
      document.querySelector('input[name="length"]:checked').value,
    ),
);

function begin(qs, name, key, len) {
  list = qs;
  title = name;
  quizKey = key;
  lengthVal = len || "0";
  idx = 0;
  answers = {};
  $("setup").hidden = true;
  $("quiz").hidden = false;
  $("quiz-name").textContent = name;
  startedAt = Date.now();
  clearInterval(timerId);
  timerId = setInterval(() => {
    $("timer").innerHTML =
      `<i class="far fa-clock"></i> ${fmtTime((Date.now() - startedAt) / 1000)}`;
  }, 1000);
  window.scrollTo({ top: 0 });
  render();
}

/* ================= one question ================= */
function updateScore() {
  $("live-score").innerHTML = feedbackOn()
    ? `<i class="fas fa-circle-check"></i> ${scoreNow()}`
    : "";
}

function setHint() {
  const q = list[idx],
    multi = isMulti(q);
  const parts = [q.instruction];
  if (multi && feedbackOn() && !finished)
    parts.push("Pick your answers, then press Check answer.");
  let text = parts.filter(Boolean).join(" ");
  if (multi && !finished && picked.size)
    text += ` \u00b7 ${picked.size} selected`;
  $("q-hint").textContent = text;
  $("q-hint").hidden = !text;
}

function render() {
  const q = list[idx],
    multi = isMulti(q);
  finished = false;
  picked = new Set();
  none = false;
  if (document.activeElement && document.activeElement.blur)
    document.activeElement.blur();
  $("counter").textContent = `Question ${idx + 1} of ${list.length}`;
  $("pct").textContent = `${Math.round((idx / list.length) * 100)}% done`;
  $("bar-fill").style.width = `${(idx / list.length) * 100}%`;
  updateScore();
  $("q-text").textContent = q.question;

  const tags = [];
  if (q.lecture) tags.push(`<span class="tag">${esc(q.lecture)}</span>`);
  if (q.topic) tags.push(`<span class="tag">${esc(q.topic)}</span>`);
  const o = ORIGIN[q.origin];
  if (o) tags.push(`<span class="tag ${o[1]}">${o[0]}</span>`);
  $("tags").innerHTML = tags.join("");

  const fig = $("q-figure");
  fig.hidden = !q.image;
  if (q.image) {
    const img = $("q-img");
    img.onerror = () => {
      $("q-cap").textContent = "Image not found: " + q.image;
    };
    img.src = asset(q.image);
    img.alt = q.imageAlt || "";
    $("q-cap").textContent = q.imageCaption || "";
  }

  const box = $("options");
  box.setAttribute("role", multi ? "group" : "radiogroup");
  box.innerHTML = "";
  ($("shuffle-a").checked ? shuffle(q.options) : q.options).forEach((opt) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "option" + (multi ? " multi" : "");
    b.dataset.id = opt.id;
    b.setAttribute("role", multi ? "checkbox" : "radio");
    b.setAttribute("aria-checked", "false");
    b.innerHTML = `<span class="key">${esc(opt.id)}</span><span class="label">${esc(opt.text)}</span><span class="mark"></span>`;
    b.addEventListener("click", () => pick(opt.id));
    box.appendChild(b);
  });
  if (multi && /none/i.test(q.instruction || "")) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "option multi none";
    b.dataset.none = "1";
    b.setAttribute("role", "checkbox");
    b.setAttribute("aria-checked", "false");
    b.innerHTML = `<span class="key">&ndash;</span><span class="label">None of these are correct</span><span class="mark"></span>`;
    b.addEventListener("click", pickNone);
    box.appendChild(b);
  }
  $("explain").hidden = true;
  $("card").style.animation = "none";
  void $("card").offsetWidth;
  $("card").style.animation = "";
  setHint();
  updateAction();
}

// Multi-answer: select, then "Check answer". Single-answer: instant, so the button stays out of the way.
function updateAction() {
  const b = $("action-btn"),
    q = list[idx],
    last = idx === list.length - 1;
  const next = last
    ? 'See results <i class="fas fa-flag-checkered"></i>'
    : 'Next <i class="fas fa-arrow-right"></i>';
  $("skip-btn").hidden = feedbackOn() && finished;
  if (feedbackOn()) {
    if (finished) {
      b.hidden = false;
      b.disabled = false;
      b.innerHTML = next;
    } else if (isMulti(q)) {
      b.hidden = false;
      b.disabled = !(picked.size || none);
      b.innerHTML = '<i class="fas fa-circle-check"></i> Check answer';
    } else b.hidden = true;
  } else {
    b.hidden = false;
    b.disabled = !(picked.size || none);
    b.innerHTML = next;
  }
}

function paintPicks() {
  document.querySelectorAll(".option").forEach((b) => {
    const on = b.dataset.none ? none : picked.has(b.dataset.id);
    b.classList.toggle("picked", on);
    b.setAttribute("aria-checked", on ? "true" : "false");
  });
}

function pick(id) {
  if (finished) return;
  if (isMulti(list[idx])) {
    none = false;
    picked.has(id) ? picked.delete(id) : picked.add(id);
    paintPicks();
    setHint();
    updateAction();
    return;
  }
  picked = new Set([id]);
  if (feedbackOn()) return settle(); // single answer: instant
  paintPicks();
  updateAction();
}

function pickNone() {
  if (finished) return;
  picked.clear();
  none = !none;
  paintPicks();
  setHint();
  updateAction();
}

function mark(b, kind, text) {
  b.classList.remove("picked");
  b.classList.add(kind);
  b.querySelector(".mark").innerHTML = text ?? "";
}

// Locks the question, records the answer, shows what was right and why.
function settle() {
  if (finished) return;
  finished = true;
  const q = list[idx],
    multi = isMulti(q),
    chosen = [...picked].sort();
  const skipped = !picked.size && !none;
  if (!skipped) answers[q.id] = chosen; // an explicit "none" is saved as []
  const ok = !skipped && isCorrect(q, chosen);

  document.querySelectorAll(".option").forEach((b) => {
    b.disabled = true;
    if (b.dataset.none) {
      if (q.answer.length === 0)
        mark(b, none ? "correct" : "missed", none ? OK : "Correct");
      else if (none) mark(b, "wrong", NO);
      else b.classList.add("dim");
      return;
    }
    const isAns = q.answer.includes(b.dataset.id),
      isPick = picked.has(b.dataset.id);
    if (isAns && isPick) mark(b, "correct", OK);
    else if (isAns)
      mark(b, multi ? "missed" : "correct", multi ? "Missed" : OK);
    else if (isPick) mark(b, "wrong", NO);
    else b.classList.add("dim");
  });

  const e = $("explain");
  e.className = "explain " + (ok ? "good" : "bad");
  e.innerHTML =
    `<strong>${ok ? "Correct!" : skipped ? "Skipped." : "Not quite."}</strong>` +
    (ok
      ? ""
      : ` <span class="right">Correct answer: ${esc(answerText(q, q.answer))}</span>`) +
    ($("show-explanation").checked && q.explanation
      ? `<p>${esc(q.explanation)}</p>`
      : "");
  e.hidden = false;
  setHint();
  updateScore();
  updateAction();
  $("action-btn").focus({ preventScroll: true });
}

/* ================= navigation ================= */
function leave() {
  clearInterval(timerId);
  store.set("cn7041_result", {
    title,
    quizKey,
    length: lengthVal,
    finishedAt: new Date().toISOString(),
    elapsed: Math.round((Date.now() - startedAt) / 1000),
    questions: list,
    answers,
  });
  window.location.href = "results.html";
}
function record() {
  // feedback off: the selection is saved when you move on
  const q = list[idx];
  if (picked.size || none) answers[q.id] = [...picked].sort();
}
const advance = () => (idx < list.length - 1 ? (idx++, render()) : leave());

$("action-btn").addEventListener("click", () => {
  if (feedbackOn() && !finished) {
    if (isMulti(list[idx])) settle();
    return;
  }
  if (!feedbackOn()) record();
  advance();
});
$("skip-btn").addEventListener("click", advance); // no answer recorded
$("finish-btn").addEventListener("click", () => {
  if (!feedbackOn() && !finished) record();
  leave();
});

document.addEventListener("keydown", (e) => {
  if ($("quiz").hidden || e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === "enter") {
    e.preventDefault();
    const b = $("action-btn");
    if (!b.hidden && !b.disabled) b.click();
    return;
  }
  if (k === "s") {
    const b = $("skip-btn");
    if (!b.hidden) b.click();
    return;
  }
  if (k === "n") {
    const b = document.querySelector(".option.none");
    if (b && !b.disabled) b.click();
    return;
  }
  const b = [...document.querySelectorAll(".option")].find(
    (x) => x.dataset.id && x.dataset.id.toLowerCase() === k,
  );
  if (b && !b.disabled) b.click();
});

/* ================= start ================= */
loadSettings();
loadQuizList().then(() => {
  const params = new URLSearchParams(location.search);
  if (params.get("retry")) {
    const r = store.get("cn7041_retry");
    if (r && r.questions && r.questions.length)
      begin(r.questions, r.title || "Retry", "retry", "0");
  } else if (params.get("retake")) {
    const last = store.get("cn7041_last");
    if (
      last &&
      (last.key === "__all__" || quizzes.some((q) => q.file === last.key))
    ) {
      select(last.key);
      const r = document.querySelector(
        `input[name="length"][value="${last.length}"]`,
      );
      if (r) r.checked = true;
      startQuiz(last.key, last.length);
    }
  }
});
