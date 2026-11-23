// Zero-dependency static server for local development: npm run dev
// New quiz files are picked up automatically: just save a .json file in public/assets/data/cn7041/ and refresh the browser.
const http = require("http");
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");

const ROOT = path.join(__dirname, "public");
const PORT = process.env.PORT || 3000;
const INDEX_URL = "/assets/data/cn7041/quizzes.json";
const TYPES = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
};

let lastReport = "";
async function liveIndex() {
  const { buildIndex } = await import(
    pathToFileURL(path.join(__dirname, "scripts", "quiz-index.mjs")).href
  );
  const { quizzes, errors, warnings } = buildIndex();
  const report = [
    ...errors.map((e) => "ERROR " + e),
    ...warnings.map((w) => "warning " + w),
  ].join("\n");
  if (report !== lastReport) {
    lastReport = report;
    if (report) console.log("\nQuiz file problems:\n" + report + "\n");
  }
  // Files with errors are left out here so the rest of the site keeps working while you fix them.
  return quizzes;
}

http
  .createServer(async (req, res) => {
    const url = decodeURIComponent(req.url.split("?")[0]);
    if (url === INDEX_URL) {
      try {
        const list = await liveIndex();
        res.writeHead(200, {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
        });
        return res.end(JSON.stringify(list));
      } catch (e) {
        res.writeHead(500);
        return res.end("Could not build the quiz list: " + e.message);
      }
    }
    const file = path.normalize(
      path.join(ROOT, url === "/" ? "index.html" : url),
    );
    if (!file.startsWith(ROOT)) {
      res.writeHead(403);
      return res.end("Forbidden");
    }
    fs.readFile(file, (err, data) => {
      if (err) {
        res.writeHead(404, { "Content-Type": "text/plain" });
        return res.end("404 Not found: " + url);
      }
      res.writeHead(200, {
        "Content-Type":
          TYPES[path.extname(file).toLowerCase()] || "application/octet-stream",
        "Cache-Control": "no-store",
      });
      res.end(data);
    });
  })
  .listen(PORT, () => console.log(`Quiz running at http://localhost:${PORT}`));
