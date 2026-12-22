import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const directory = path.join(root, ".pages-build", "out");
const basePath = process.env.PAGES_BASE_PATH ?? "/baanphys";
async function walk(folder) {
  const entries = await fs.readdir(folder, { withFileTypes: true });
  const lists = await Promise.all(entries.map((entry) => entry.isDirectory() ? walk(path.join(folder, entry.name)) : [path.join(folder, entry.name)]));
  return lists.flat();
}
const files = await walk(directory);
const htmlFiles = files.filter((file) => file.endsWith(".html"));
let checkedReferences = 0;
for (const file of htmlFiles) {
  const html = await fs.readFile(file, "utf8");
  for (const match of html.matchAll(/(?:href|src)="([^"#]+)"/g)) {
    const url = match[1].replace(/&amp;/g, "&").split(/[?#]/)[0];
    if (!url.startsWith("/")) continue;
    if (basePath && !url.startsWith(basePath + "/") && url !== basePath) throw new Error(`Missing base path: ${url}`);
    const relative = url.slice(basePath.length).replace(/^\//, "");
    let target = path.resolve(directory, decodeURIComponent(relative));
    if (target !== directory && !target.startsWith(directory + path.sep)) throw new Error("Asset outside artifact");
    let stat;
    try { stat = await fs.stat(target); } catch { throw new Error(`Broken exported link: ${url} in ${path.relative(directory, file)}`); }
    if (stat.isDirectory()) await fs.access(path.join(target, "index.html"));
    checkedReferences++;
  }
}
for (const relative of ["index.html", "preview/classroom/index.html", "preview/admin/index.html", "login/index.html", "admin/content/index.html", "admin/calendar/index.html", "calendar/index.html", "profile/index.html", "studio/camp-art/camp1-1.jpg", "studio/camp-art/camp2-26.jpg", "studio/category-engravings.jpg", "studio/explorer-lab.jpg", "studio/explorer-observatory.jpg"]) await fs.access(path.join(directory, relative));
for (const file of files.filter((file) => /\.(js|html|txt)$/.test(file))) {
  const content = await fs.readFile(file, "utf8");
  if (/(?:SUPABASE_SERVICE_ROLE_KEY|sb_secret_[A-Za-z0-9_-]{10,}|-----BEGIN PRIVATE KEY-----)/.test(content)) throw new Error(`Private configuration in ${path.relative(directory, file)}`);
}
const login = await fs.readFile(path.join(directory, "login/index.html"), "utf8");
if (!/<input\b[^>]*type="password"/.test(login)) throw new Error("Live login must include a password input");
const home = await fs.readFile(path.join(directory, "index.html"), "utf8");
if (!home.includes("ฟีดบ้านฟิสิกส์") || !home.includes(`href="${basePath}/courses/"`)) {
  throw new Error("The homepage must show the public feed and link to the classroom");
}
const feedAdmin = await fs.readFile(path.join(directory, "admin/feed/index.html"), "utf8");
if (!feedAdmin.includes("จัดการฟีด")) throw new Error("The feed admin route must be exported");
await fs.access(path.join(directory, "learn/index.html"));
const css = await Promise.all(files.filter((file) => file.endsWith(".css")).map((file) => fs.readFile(file, "utf8")));
if (!css.some((content) => content.includes(".grid-cols-2") && content.includes(".min-h-screen"))) throw new Error("Expected classroom CSS not generated");
if (!files.some(file=>/\.(ttf|woff2?)$/.test(file))) throw new Error("Self-hosted Thai font missing");
await fs.access(path.join(directory,"studio/NotoSansThai-OFL.txt"));
if (!css.some(content=>content.includes("--font-studio-sans")&&content.includes(".bp-reader-layout"))) throw new Error("Studio design system or font missing");
console.log(`Verified ${htmlFiles.length} HTML files and ${checkedReferences} local links/assets; no server secrets; live login included.`);
