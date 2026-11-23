# CN7041 AI Fundamentals Quiz

Quiz site for **CN7041 The Fundamentals of Artificial Intelligence**. Questions are plain JSON files in this repo. **To add a quiz, just put a `.json` file in `public/assets/data/cn7041/`. Nothing else needs to change.**

## Add a quiz (the whole process)
1. Save your file anywhere inside `public/assets/data/cn7041/` (sub-folders are fine).
2. Commit and push to GitHub. Vercel rebuilds and the quiz appears in the dropdown.

Running locally? `npm run dev`, save the file, refresh the browser. No restart, no command.

The quiz list (`quizzes.json`) is **generated automatically** on every build. Do not edit it by hand.

## What a file can look like
Any of these works:

**1. Just a list of questions.** The title comes from the file name (`week_07_neural_networks.json` becomes “Week 07 Neural Networks”), the group is “Quizzes”, or the folder name if the file is in a sub-folder.
```json
[
  { "question": "What does an activation function add?",
    "options": ["Non-linearity", "More data", "A bigger dataset"],
    "correctAnswer": "Non-linearity",
    "explanation": "Without it the network is one big linear model." }
]
```

**2. A list with a title, group, description and order** (all optional):
```json
{
  "title": "Mock exam 1",
  "group": "Mock exams",
  "description": "Timed practice.",
  "order": 5,
  "questions": [ ... ]
}
```
Optional `chip` is the small label on the card. Lower `order` shows first. Without it, files are sorted by name (numbers sort naturally, so `quiz_2` comes before `quiz_10`).

**3. A lecture file** such as `L5_5_AI26_75mcq.json` (`course`, `lecture`, `pdf`, `title`, `total`, `questions`) works as it is. A file with a `lecture` field is put under “Lectures”, shown with an L-chip (L5) and ordered by lecture number automatically, so dropping in `L9_...json` slots in after L8. The same goes for the plain original export (`course`, `note`, `total`, `questions`).

### Question fields
| Field | Notes |
|---|---|
| `question` | required |
| `options` | required. Either `[{ "id": "A", "text": "..." }]` or plain strings (ids A, B, C... are added) |
| `answer` | required. A list of option ids, e.g. `["A","D"]`. Also accepted: one id, the option text, or `correctAnswer`. An empty list `[]` means none are correct |
| `explanation` | shown after answering (`insight` also works) |
| `type` | `single`, `true_false` or `multiple`. Guessed if missing (several answers means multiple, True/False options means true_false) |
| `id`, `lecture`, `topic`, `instruction`, `origin` | optional |
| `image`, `imageAlt`, `imageCaption` | optional. Put the picture in `public/assets/images/` and write the path from `public/`, e.g. `assets/images/week_07/net.png` (case-sensitive on Vercel) |

Files whose names start with `_` or `.` are ignored, so `_draft.json` is safe to keep in the repo. `course.json` is ignored too.

## How answering works
- **One correct answer (single choice and true/false):** click an answer and it shows green or red **instantly**, with the explanation. There is no Check button.
- **Several correct answers (select-all questions):** tick the answers you think are right, then press **Check answer**. It reveals green (right), red (wrong) and dashed (missed). The same button then becomes **Next**.
- A question counts as select-all when its `type` is `multiple`, it has more than one correct answer, or it has more than four options.
- A select-all question is correct only when your ticks match the answer exactly.
- **Instant feedback** off: nothing is revealed. Choose your answer and press Next.
- **Skip** moves on without answering. Keyboard: A, B, C, D to answer, Enter for Check/Next, S to skip, N for "none of these".
- The setup screen remembers your switches and question count. Each quiz card shows your best score. Results show a topic breakdown, missed questions with explanations, and buttons to retry the missed ones or retake the quiz.

## When a file has a mistake
`npm run build` (which Vercel runs) checks every file and fails with a message naming the file and question, for example `oops.json question #1: answer "zzz" does not match any option`. The live site stays on the last good version. Checked: valid JSON, every question has text, at least 2 options and a matching answer, image paths exist, no emoji.

## Folder layout
```
package.json
server.js                       local preview server (npm run dev), finds new files live
vercel.json                     Vercel settings
scripts/
  quiz-index.mjs                finds and checks every quiz file
  build-index.mjs               npm run build: writes quizzes.json
public/
  index.html, results.html
  assets/css/styles.css
  assets/js/quiz.js, results.js
  assets/js/lib/                normalize.js (reads any file format), util.js, theme.js
  assets/data/cn7041/           put quiz files here
  assets/images/                put diagrams here
```

## Deploy on Vercel from GitHub (free)
1. Push this folder to a new GitHub repository.
2. On vercel.com choose **Add New > Project**, import the repository and press **Deploy**. Settings come from `vercel.json`.
3. Every `git push` redeploys.

## What is in the data folder
- `L2` to `L8`: 75 questions each (525), exactly as supplied.
- “Earlier practice”: Quiz 1 (L1), Understanding AI (L1-L2) and the Literature review guide. These 26 questions are not in the lecture files. The rest of the earlier set was already inside L4, L5 and L8 and was removed to avoid duplicates.
- Do not add `cn7041_mcq_75_per_lecture_ALL.json` as well: it is the seven lecture files joined together, so every question would appear twice in mixed practice. Name it `_ALL.json` if you want to keep a copy in the repo, since files starting with `_` are ignored.

## Notes
- 455 of the 525 lecture questions are tagged “Generated from slides”: they were written from the lecture slides, not taken from your quiz files. Check them against the slides.
- Scores and the retry list are kept in the browser only (localStorage).
