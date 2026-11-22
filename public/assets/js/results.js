import "./lib/theme.js";
import { esc, isCorrect, store, answerText } from "./lib/util.js";

const $ = (id) => document.getElementById(id);
const data = store.get("cn7041_result");

if (!data || !data.questions || !data.questions.length) {
  $("r-panel").innerHTML =
    `<p>No results yet. <a href="index.html">Take a quiz</a> first.</p>`;
} else {
  const { questions, answers } = data;
  const state = (q) =>
    answers[q.id] === undefined
      ? "skipped"
      : isCorrect(q, answers[q.id])
        ? "correct"
        : "wrong";
  const right = questions.filter((q) => state(q) === "correct").length;
  const skipped = questions.filter((q) => state(q) === "skipped").length;
  const pct = Math.round((right / questions.length) * 100);

  $("r-title").textContent = data.title || "";
  $("total-questions").textContent = questions.length;
  $("correct-answers").textContent = right;
  $("wrong-answers").textContent = questions.length - right - skipped;
  $("skipped-answers").textContent = skipped;
  $("percentage-correct").textContent = pct;
  $("ring").style.setProperty("--p", pct);

  // By topic, weakest first
  const topics = new Map();
  questions.forEach((q) => {
    const key = q.topic || "Other",
      t = topics.get(key) || { ok: 0, n: 0 };
    t.n++;
    if (state(q) === "correct") t.ok++;
    topics.set(key, t);
  });
  const rows = [...topics].sort(
    (a, b) => a[1].ok / a[1].n - b[1].ok / b[1].n || b[1].n - a[1].n,
  );
  if (rows.length > 1) {
    $("topics-panel").hidden = false;
    $("topics").innerHTML = rows
      .map(
        ([name, t]) =>
          `<div class="topic-row"><span>${esc(name)}</span><div class="bar"><div style="width:${(t.ok / t.n) * 100}%"></div></div><b>${t.ok}/${t.n}</b></div>`,
      )
      .join("");
  }

  // Missed questions with the right answer and explanation
  const missed = questions.filter((q) => state(q) !== "correct");
  if (missed.length) {
    $("missed-panel").hidden = false;
    $("missed").innerHTML = missed
      .map((q) => {
        const mine = answers[q.id];
        const yours = mine === undefined ? "Skipped" : answerText(q, mine);
        return `<details class="miss"><summary>${esc(q.question)}</summary>
        <p><b>Your answer:</b> ${esc(yours)}</p><p><b>Correct answer:</b> ${esc(answerText(q, q.answer))}</p>
        ${q.explanation ? `<p class="explain-text">${esc(q.explanation)}</p>` : ""}</details>`;
      })
      .join("");
    $("retry-btn").hidden = false;
    $("retry-btn").addEventListener("click", () => {
      store.set("cn7041_retry", {
        title: `Retry: ${data.title || "missed questions"}`,
        questions: missed,
      });
      window.location.href = "index.html?retry=1";
    });
  }
}
