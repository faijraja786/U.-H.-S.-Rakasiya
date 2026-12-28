"use strict";
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const files = ["public/courses.html", "public/course-content-admin.html", "public/batch-admin.html", "public/certificate-approval-admin.html"];
for (const file of files) {
  const html = fs.readFileSync(path.join(__dirname, "..", file), "utf8");
  const scripts = [...html.matchAll(/<script\s+type=["']module["']\s*>([\s\S]*?)<\/script>/gi)];
  if (!scripts.length) throw new Error("No module script found in " + file);
  scripts.forEach((match, index) => {
    const temp = path.join(os.tmpdir(), "studymeld-" + process.pid + "-" + index + ".mjs");
    fs.writeFileSync(temp, match[1]);
    const result = spawnSync(process.execPath, ["--check", temp], { encoding: "utf8" });
    fs.rmSync(temp, { force: true });
    if (result.status !== 0) throw new Error(file + " inline module syntax error:\n" + result.stderr);
  });
}
console.log("Inline module syntax checks passed.");
