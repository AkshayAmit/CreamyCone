const fs = require("fs");
const path = require("path");

const requiredFiles = [
  "server.js",
  "render.yaml",
  "Dockerfile",
  "package-lock.json",
  ".env.example",
  "src/app.js",
  "src/config/env.js",
  "src/routes/api.js",
  "public/index.html",
  "public/admin.html",
  "public/script.js",
  "public/style.css"
];

const missing = requiredFiles.filter((file) => !fs.existsSync(path.join(__dirname, "..", file)));

if (missing.length) {
  console.error(`Missing required files:\n${missing.join("\n")}`);
  process.exit(1);
}

console.log("Project structure validated.");
