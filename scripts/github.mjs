/* Refreshes data/github.json: the year of contributions and the repositories shown on the About page.
   Runs by hand (npm run github) and before every deploy. If GitHub can't be reached, the last saved file stays.
   The contribution counts come from the public profile calendar, so they are exactly what any visitor sees. */
import { readFile, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";

const USER = "evch1204", FILE = new URL("../data/github.json", import.meta.url);
const old = await readFile(FILE, "utf8").then(JSON.parse, () => ({}));
const token = process.env.GITHUB_TOKEN || (() => { try { return execFileSync("gh", ["auth", "token"], { encoding:"utf8", stdio:["ignore","pipe","ignore"] }).trim(); } catch { return ""; } })();
const get = async (url, opt = {}) => {
  const r = await fetch(url, { ...opt, signal:AbortSignal.timeout(15000), headers:{ "User-Agent":"portfolio-build", ...opt.headers } });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r;
};

async function calendar(){
  const html = await get(`https://github.com/users/${USER}/contributions`).then(r => r.text());
  const count = {}, days = [];
  for (const [, id, text] of html.matchAll(/<tool-tip[^>]*for="(contribution-day-component-[\d-]+)"[^>]*>([^<]*)</g)) count[id] = parseInt(text.replace(/,/g, ""), 10) || 0;
  for (const [tag] of html.matchAll(/<td[^>]*data-date="[^"]+"[^>]*>/g)){
    const at = k => (tag.match(new RegExp(`${k}="([^"]*)"`)) || [])[1];
    days.push({ d:at("data-date"), n:count[at("id")] ?? 0, l:+at("data-level") });
  }
  if (days.length < 300) throw new Error("the calendar page has changed shape");
  days.sort((a, b) => a.d < b.d ? -1 : 1);
  return { start:days[0].d, end:days.at(-1).d, counts:days.map(x => x.n), levels:days.map(x => x.l).join("") };
}

async function repos(){
  const auth = token ? { Authorization:`Bearer ${token}` } : {};
  const list = await get(`https://api.github.com/users/${USER}/repos?per_page=100&sort=pushed`, { headers:auth }).then(r => r.json());
  return list.filter(r => !r.fork && !r.private && !r.archived)
    .map(r => ({ name:r.name, about:r.description || "", lang:r.language, pushed:r.pushed_at.slice(0, 10), url:r.html_url, live:r.homepage || "" }));
}

async function pinned(){
  if (!token) throw new Error("no token");
  const q = `{ user(login:"${USER}"){ pinnedItems(first:6, types:REPOSITORY){ nodes{ ... on Repository{ name } } } } }`;
  const j = await get("https://api.github.com/graphql", { method:"POST", body:JSON.stringify({ query:q }), headers:{ Authorization:`Bearer ${token}` } }).then(r => r.json());
  return j.data.user.pinnedItems.nodes.map(n => n.name);
}

const part = async (key, fn) => { try { return await fn(); } catch (e){ console.warn(`github: kept the saved ${key} (${e.message})`); return old[key]; } };
const [cal, rep, pin] = await Promise.all([part("calendar", calendar), part("repos", repos), part("pinned", pinned)]);
const next = { calendar:cal, repos:rep, pinned:pin };
await writeFile(FILE, JSON.stringify(next, null, 1).replace(/\n {3}(\d+)/g, "$1") + "\n");
console.log(`github: ${cal.counts.reduce((a, b) => a + b, 0)} contributions, ${cal.start} to ${cal.end}, ${rep.length} repositories, pinned ${pin.join(", ")}`);
