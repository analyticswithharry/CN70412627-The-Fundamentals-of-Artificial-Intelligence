# CN7041 AI Fundamentals Quiz

Quiz site for **CN7041 The Fundamentals of Artificial Intelligence**. The questions are plain JSON files stored in this repo, so you can edit them on GitHub and Vercel redeploys automatically. No framework, no database.

## Folder layout
```
package.json
server.js                       local preview server (npm run dev)
vercel.json                     Vercel settings
scripts/validate.js             build check for the JSON files and image paths
public/                         everything the website serves
  index.html                    pick a quiz and take it
  results.html                  score, topic breakdown, review of missed questions
  assets/css/styles.css
  assets/js/quiz.js, results.js
  assets/js/lib/                util.js (helpers), theme.js (light/dark)
  assets/data/cn7041/
    quizzes.json                the list of quizzes (drives the dropdown)
    course.json                 course name and source note
    quiz_1_l1_defining_ai.json                  10 questions
    quiz_2_l1_l2_understanding_ai.json          10
    quiz_2_l4_data_and_ml_pipeline.json         25
    quiz_2_l5_models_and_learning.json          25
    quiz_2_short_l4.json                        10  (single answer)
    quiz_2_short_l5.json                        10  (single answer)
    generated_l4_evaluation.json                 3
    generated_l8_responsible_ai.json            10
    generated_lit_review_guide.json              6
  assets/images/                put diagrams here, for example week_04/diagram.png
```
109 questions in total. The question format is unchanged from the original export.

## Run locally
```
npm run dev        # http://localhost:3000
npm run validate   # check every JSON file (also runs on build)
```

## Question format
```json
{
  "id": "l45-01",
  "lecture": "L4",
  "topic": "ML pipeline",
  "type": "multiple",
  "question": "Which statements are true?",
  "options": [{ "id": "A", "text": "..." }, { "id": "B", "text": "..." }],
  "answer": ["A"],
  "explanation": "Why A is right.",
  "instruction": "Choose ALL correct answers. There may be none.",
  "origin": "quiz",
  "image": "assets/images/week_04/diagram.png",
  "imageAlt": "Short description"
}
```
- `type`: `single` (one answer), `true_false` (two options, one answer) or `multiple` (select all that apply).
- `answer` is a list of option ids. An empty list means none are correct. A `multiple` question with an empty answer must say “none” in its `instruction`, so the player shows a “None of these” choice.
- A `multiple` question counts as correct only when the chosen options match `answer` exactly.
- `image`, `imageAlt`, `imageCaption` are optional. Paths are from `public/` and are case-sensitive on Vercel.
- Explanations that mention letters (“A and D”) rely on the option ids, which stay with their answers even when answers are shuffled.
- Do not use emoji in the data. The build fails if it finds one.

## Add a quiz
1. Create `public/assets/data/cn7041/quiz_3_l6_topic.json` (a JSON array of questions).
2. Add an entry to `quizzes.json`: `{ "name": "...", "file": "quiz_3_l6_topic.json", "group": "Quiz 3", "description": "..." }`. The `count` is filled in automatically by the build.
3. Run `npm run validate`, commit and push.

## Deploy on Vercel from GitHub (free)
1. Create a new GitHub repository and push this folder to it (`git init`, `git add .`, `git commit`, `git remote add origin ...`, `git push`).
2. On vercel.com choose **Add New > Project**, import the repository and press **Deploy**. Vercel reads `vercel.json` (build command `npm run build`, output folder `public`).
3. Every `git push` redeploys. If a JSON file or image path is wrong, the build fails with a message naming the file and question, and the live site stays on the last good version.

## Notes
- Questions with `origin: "generated from lecture slides"` were written from the lecture slides, not taken from the quiz files. They are tagged “Generated from slides” in the player. Check them against the slides.
- Scores and the retry list are kept in the browser only (localStorage).
