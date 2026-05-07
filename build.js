const fs = require("fs");
const path = require("path");

const projectRoot = __dirname;
const distDir = path.join(projectRoot, "dist");
const files = [
    "index.html",
    "ice_cream.html",
    "admin.html"
];

fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(distDir, { recursive: true });

for (const file of files) {
    const source = path.join(projectRoot, file);
    if (fs.existsSync(source)) {
        fs.copyFileSync(source, path.join(distDir, file));
    }
}

console.log("Static assets copied to dist");
