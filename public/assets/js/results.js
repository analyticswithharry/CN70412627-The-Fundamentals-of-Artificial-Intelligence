import "./lib/theme.js";
import { esc, isCorrect, fmtTime, store, answerText } from "./lib/util.js";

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
  $("time-taken").textContent = fmtTime(data.elapsed || 0);
  $("percentage-correct").textContent = pct;
  setTimeout(() => $("ring").style.setProperty("--p", pct), 60); // animates the ring

  const [verdict, sub] =
    pct >= 85
      ? ["Excellent work", "You know this material well."]
      : pct >= 70
        ? ["Good work", "A little more practice and it is solid."]
        : pct >= 50
          ? ["Getting there", "Review the missed questions below."]
          : [
              "Keep practising",
              "Go through the missed questions, then try again.",
            ];
  $("verdict").textContent = verdict;
  $("verdict-sub").textContent = sub;

  // Remember the best score for this quiz (shown on the quiz cards)
  if (data.quizKey && data.quizKey !== "retry") {
    const best = store.get("cn7041_best") || {};
    if (!(best[data.quizKey] >= pct)) {
      best[data.quizKey] = pct;
      store.set("cn7041_best", best);
    }
    if (store.get("cn7041_last")) $("retake-btn").hidden = false;
  }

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
      .map(([name, t]) => {
        const r = t.ok / t.n,
          cls = r < 0.5 ? "weak" : r < 0.8 ? "mid" : "";
        return `<div class="topic-row ${cls}"><span>${esc(name)}</span><div class="bar"><div style="width:${r * 100}%"></div></div><b>${t.ok}/${t.n}</b></div>`;
      })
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
        return `<details class="miss"><summary>${esc(q.question)}</summary><div class="body">
        <p><b>Your answer:</b> ${esc(yours)}</p><p><b>Correct answer:</b> ${esc(answerText(q, q.answer))}</p>
        ${q.explanation ? `<p class="explain-text">${esc(q.explanation)}</p>` : ""}</div></details>`;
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
