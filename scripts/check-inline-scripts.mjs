import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

function walk(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = join(directory, entry.name);
    return entry.isDirectory() ? walk(fullPath) : [fullPath];
  });
}

const htmlFiles = walk("public").filter((file) => file.endsWith(".html"));
const scriptTagPattern = /<script\\b([^>]*)>([\\s\\S]*?)<\\/script\\s*>/gi;
let checked = 0;

for (const file of htmlFiles) {
  const html = readFileSync(file, "utf8");
  for (const match of html.matchAll(scriptTagPattern)) {
    const attributes = match[1];
    const source = match[2];
    if (/\\bsrc\\s*=/.test(attributes) || !source.trim()) continue;

    const typeMatch = attributes.match(/\\btype\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))/i);
    const scriptType = (typeMatch?.[1] ?? typeMatch?.[2] ?? typeMatch?.[3] ?? "").toLowerCase();
    if (scriptType && scriptType !== "module" && scriptType !== "text/javascript" && scriptType !== "application/javascript") {
      continue;
    }

    const inputType = scriptType === "module" ? "module" : "commonjs";
    const result = spawnSync(process.execPath, ["--check", "--input-type=" + inputType], {
      input: source,
      encoding: "utf8",
    });

    if (result.status !== 0) {
      const detail = (result.stderr || result.stdout || "Unknown parser error").trim();
      process.stderr.write("Inline " + inputType + " script syntax error in " + file + ":\\n" + detail + "\\n");
      process.exit(result.status || 1);
    }
    checked += 1;
  }
}

process.stdout.write("Validated " + checked + " inline JavaScript script(s) across " + htmlFiles.length + " HTML file(s).\\n");
