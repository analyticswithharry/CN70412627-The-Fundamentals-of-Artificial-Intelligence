import "./lib/theme.js";
import {
  esc,
  asset,
  isCorrect,
  sameSet,
  shuffle,
  store,
  answerText,
} from "./lib/util.js";

const DATA = "/assets/data/cn7041/";
const $ = (id) => document.getElementById(id);
const ORIGIN = {
  "converted from short question": ["Converted short question", ""],
  "generated from lecture slides": ["Generated from slides", "gen"],
};

let quizzes = [],
  list = [],
  idx = 0,
  answers = {},
  correct = 0,
  title = "";
let picked = new Set(),
  none = false,
  locked = false;

/* ---------- setup screen ---------- */
async function loadQuizList() {
  try {
    quizzes = await (await fetch(DATA + "quizzes.json")).json();
  } catch (e) {
    $("quiz-info").textContent =
      "Could not load the quiz list. Run the site from a web server, not by double-clicking.";
    return;
  }
  const sel = $("quiz-select");
  const total = quizzes.reduce((n, q) => n + (q.count || 0), 0);
  const mixed = document.createElement("optgroup");
  mixed.label = "Mixed practice";
  mixed.appendChild(
    new Option(`All questions from every quiz (${total})`, "__all__"),
  );
  sel.appendChild(mixed);
  const groups = new Map();
  quizzes.forEach((q) => {
    const g = q.group || "Quizzes";
    if (!groups.has(g)) {
      const og = document.createElement("optgroup");
      og.label = g;
      groups.set(g, og);
      sel.appendChild(og);
    }
    groups
      .get(g)
      .appendChild(new Option(`${q.name} (${q.count || "?"})`, q.file));
  });
}

$("quiz-select").addEventListener("change", () => {
  const v = $("quiz-select").value,
    q = quizzes.find((x) => x.file === v);
  $("start-quiz-btn").disabled = !v;
  $("quiz-info").textContent =
    v === "__all__"
      ? "Every question from every quiz, mixed together."
      : q
        ? q.description || ""
        : "";
});

const loadFile = async (file) => {
  const res = await fetch(DATA + file);
  if (!res.ok) throw new Error(`${file} not found`);
  return res.json();
};

$("start-quiz-btn").addEventListener("click", async () => {
  const v = $("quiz-select").value;
  let qs = [];
  try {
    if (v === "__all__") {
      qs = (await Promise.all(quizzes.map((q) => loadFile(q.file)))).flat();
      title = "All questions";
    } else {
      qs = await loadFile(v);
      title = quizzes.find((x) => x.file === v).name;
    }
  } catch (e) {
    return alert("Could not start the quiz: " + e.message);
  }
  qs = qs.filter(
    (q) =>
      q.id && q.question && Array.isArray(q.options) && Array.isArray(q.answer),
  );
  const n = parseInt($("length").value, 10);
  if (n && n < qs.length) {
    qs = shuffle(qs).slice(0, n);
    title += ` (${n} random)`;
  } else if ($("shuffle-q").checked) qs = shuffle(qs);
  if (!qs.length) return alert("This quiz has no questions yet.");
  begin(qs, title);
});

function begin(qs, name) {
  list = qs;
  title = name;
  idx = 0;
  answers = {};
  correct = 0;
  $("setup").hidden = true;
  $("quiz").hidden = false;
  render();
}

/* ---------- one question ---------- */
function render() {
  const q = list[idx];
  locked = false;
  picked = new Set();
  none = false;
  $("counter").textContent = `Question ${idx + 1} of ${list.length}`;
  $("live-score").innerHTML =
    `<i class="fas fa-check-circle"></i> ${correct} correct`;
  $("bar-fill").style.width = `${(idx / list.length) * 100}%`;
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

  const multi = q.type === "multiple";
  $("q-hint").textContent = q.instruction || "";
  $("q-hint").hidden = !q.instruction;
  const box = $("options");
  box.setAttribute("role", multi ? "group" : "radiogroup");
  const opts = $("shuffle-a").checked ? shuffle(q.options) : q.options;
  box.innerHTML = "";
  opts.forEach((opt) => {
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
  $("check-btn").hidden = !multi;
  $("check-btn").disabled = true;
  const next = $("next-btn");
  next.disabled = true;
  next.innerHTML =
    idx === list.length - 1
      ? 'See results <i class="fas fa-flag-checkered"></i>'
      : 'Next <i class="fas fa-arrow-right"></i>';
}

function paintPicks() {
  document.querySelectorAll(".option").forEach((b) => {
    const on = b.dataset.none ? none : picked.has(b.dataset.id);
    b.classList.toggle("picked", on);
    b.setAttribute("aria-checked", on ? "true" : "false");
  });
  $("check-btn").disabled = !(picked.size || none);
}

function pick(id) {
  if (locked) return;
  const q = list[idx];
  if (q.type === "multiple") {
    none = false;
    picked.has(id) ? picked.delete(id) : picked.add(id);
    paintPicks();
  } else {
    picked = new Set([id]);
    submit();
  }
}

function pickNone() {
  if (locked) return;
  picked.clear();
  none = !none;
  paintPicks();
}

function submit() {
  if (locked) return;
  const q = list[idx],
    chosen = [...picked].sort();
  locked = true;
  answers[q.id] = chosen;
  const ok = sameSet(chosen, q.answer);
  if (ok) correct++;
  $("live-score").innerHTML =
    `<i class="fas fa-check-circle"></i> ${correct} correct`;

  document.querySelectorAll(".option").forEach((b) => {
    b.disabled = true;
    if (!$("interactive-feedback").checked) return;
    const mark = b.querySelector(".mark");
    if (b.dataset.none) {
      if (q.answer.length === 0) {
        b.classList.add(none ? "correct" : "missed");
        mark.innerHTML = none ? '<i class="fas fa-check"></i>' : "Correct";
      } else if (none) {
        b.classList.add("wrong");
        mark.innerHTML = '<i class="fas fa-xmark"></i>';
      }
      return;
    }
    const isAnswer = q.answer.includes(b.dataset.id),
      isPicked = picked.has(b.dataset.id);
    if (isAnswer && isPicked) {
      b.classList.add("correct");
      mark.innerHTML = '<i class="fas fa-check"></i>';
    } else if (isAnswer && q.type === "multiple") {
      b.classList.add("missed");
      mark.textContent = "Missed";
    } else if (isAnswer) {
      b.classList.add("correct");
      mark.innerHTML = '<i class="fas fa-check"></i>';
    } else if (isPicked) {
      b.classList.add("wrong");
      mark.innerHTML = '<i class="fas fa-xmark"></i>';
    }
  });

  if ($("interactive-feedback").checked) {
    const e = $("explain");
    e.className = "explain " + (ok ? "good" : "bad");
    const right = answerText(q, q.answer);
    e.innerHTML =
      `<strong>${ok ? "Correct." : "Not quite."}</strong>` +
      (ok ? "" : ` <span class="right">Correct answer: ${esc(right)}</span>`) +
      ($("show-explanation").checked && q.explanation
        ? `<p>${esc(q.explanation)}</p>`
        : "");
    e.hidden = false;
  }
  $("check-btn").disabled = true;
  $("next-btn").disabled = false;
  $("next-btn").focus();
}

/* ---------- navigation ---------- */
function finish() {
  store.set("cn7041_result", {
    title,
    finishedAt: new Date().toISOString(),
    questions: list,
    answers,
  });
  window.location.href = "results.html";
}
$("check-btn").addEventListener("click", submit);
$("next-btn").addEventListener("click", () =>
  idx < list.length - 1 ? (idx++, render()) : finish(),
);
$("skip-btn").addEventListener("click", finish);

document.addEventListener("keydown", (e) => {
  if ($("quiz").hidden || e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === "enter") {
    if (!$("check-btn").hidden && !$("check-btn").disabled) {
      e.preventDefault();
      $("check-btn").click();
    } else if (
      !$("next-btn").disabled &&
      document.activeElement !== $("next-btn")
    ) {
      e.preventDefault();
      $("next-btn").click();
    }
    return;
  }
  if (k === "n") {
    const b = document.querySelector(".option.none");
    if (b) b.click();
    return;
  }
  const b = [...document.querySelectorAll(".option")].find(
    (x) => x.dataset.id && x.dataset.id.toLowerCase() === k,
  );
  if (b) b.click();
});

/* ---------- start ---------- */
loadQuizList().then(() => {
  if (new URLSearchParams(location.search).get("retry")) {
    const r = store.get("cn7041_retry");
    if (r && r.questions && r.questions.length)
      begin(r.questions, r.title || "Retry");
  }
});
