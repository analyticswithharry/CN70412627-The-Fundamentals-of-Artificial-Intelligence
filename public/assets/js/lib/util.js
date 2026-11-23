// Small helpers shared by the quiz and results pages.
export const esc = (t) =>
  String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Image paths in the JSON are written from the site root, e.g. "assets/images/week_04/diagram.png".
// This makes them work from any page URL and leaves full https:// links alone.
export const asset = (p) =>
  /^(https?:)?\/\//.test(p) || p.startsWith("/") ? p : "/" + p;

export const sameSet = (a, b) =>
  a.length === b.length && a.every((x) => b.includes(x));

// A question is correct only when the chosen ids match the answer ids exactly (an empty list means "none").
export const isCorrect = (q, chosen) =>
  Array.isArray(chosen) && sameSet(chosen, q.answer);

export const shuffle = (list) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

export const store = {
  get(key) {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch (e) {
      return null;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false;
    }
  },
};

export const answerText = (q, ids) =>
  ids.length
    ? ids
        .map((id) => {
          const o = q.options.find((x) => x.id === id);
          return o ? `${id}. ${o.text}` : id;
        })
        .join("  |  ")
    : "None of these";

// Multi-answer questions: pick several, then press Check answer. Everything else answers instantly on click.
export const isMulti = (q) =>
  q.type === "multiple" || q.answer.length > 1 || q.options.length > 4;

export const fmtTime = (sec) =>
  `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
