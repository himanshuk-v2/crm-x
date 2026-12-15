import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type AnyRecord = Record<string, any>;
const repo = process.env.GITHUB_REPOSITORY || "himanshuk-v2/crm-x";
const branch = process.env.GITHUB_BRANCH || "main";
const token = () => process.env.GITHUB_TOKEN;

function headers() {
  const value = token();
  if (!value) throw new Error("GITHUB_TOKEN is not configured on the server.");
  return { Authorization: `Bearer ${value}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "Content-Type": "application/json" };
}
function api(path: string) { return `https://api.github.com/repos/${repo}/${path}`; }
function markdown(data: unknown, label: string) {
  return `# CRM-X ${label}\n\nRecords are stored as JSON inside this Markdown document. Edit through CRM-X to preserve the data format.\n\n\`\`\`json\n${JSON.stringify(data, null, 2)}\n\`\`\`\n`;
}
function parseMarkdown<T>(content: string, fallback: T): T {
  const match = content.match(/\`\`\`json\s*([\s\S]*?)\s*\`\`\`/);
  if (!match) return fallback;
  try { return JSON.parse(match[1]) as T; } catch { return fallback; }
}
async function github(path: string, init?: RequestInit) {
  const response = await fetch(api(path), { ...init, headers: { ...headers(), ...(init?.headers || {}) }, cache: "no-store" });
  if (!response.ok) throw new Error(`GitHub API ${response.status}: ${await response.text()}`);
  return response.status === 204 ? null : response.json();
}
async function listFiles(path: string) {
  try {
    const result = await github(`contents/${path}?ref=${branch}`);
    return Array.isArray(result) ? result.filter((x: any) => x.type === "file" && x.name.endsWith(".md")) : [];
  } catch (error: any) {
    if (String(error.message).includes("GitHub API 404")) return [];
    throw error;
  }
}
async function readFile(path: string, fallback: any) {
  try {
    const result = await github(`contents/${path}?ref=${branch}`);
    const content = Buffer.from(result.content || "", "base64").toString("utf8");
    return parseMarkdown(content, fallback);
  } catch (error: any) {
    if (String(error.message).includes("GitHub API 404")) return fallback;
    throw error;
  }
}
async function writeFile(path: string, content: string) {
  let sha: string | undefined;
  try { const current = await github(`contents/${path}?ref=${branch}`); sha = current.sha; }
  catch (error: any) { if (!String(error.message).includes("GitHub API 404")) throw error; }
  await github(`contents/${path}`, {
    method: "PUT",
    body: JSON.stringify({ message: `CRM-X: update ${path}`, content: Buffer.from(content, "utf8").toString("base64"), branch, ...(sha ? { sha } : {}) })
  });
}
async function deleteFile(path: string, sha: string) {
  await github(`contents/${path}`, { method: "DELETE", body: JSON.stringify({ message: `CRM-X: remove ${path}`, sha, branch }) });
}
const safeId = (value: string) => value.replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 90) || "record";

export async function GET() {
  try {
    const [pipelineFiles, companies, contacts, products, activities, logFiles, settings] = await Promise.all([
      listFiles("data/pipelines"),
      readFile("data/companies/companies.md", []),
      readFile("data/contacts/contacts.md", []),
      readFile("data/products/products.md", []),
      readFile("data/activities/activities.md", []),
      listFiles("data/logs"),
      readFile("data/settings/workspace.md", { brand: "CRM-X", theme: "light", accent: "#16a36a" })
    ]);
    const pipelines = await Promise.all(pipelineFiles.map(async (file: any) => readFile(`data/pipelines/${file.name}`, null)));
    const auditGroups = await Promise.all(logFiles.map(async (file: any) => readFile(`data/logs/${file.name}`, [])));
    const validPipelines = pipelines.filter(Boolean);
    const deals = validPipelines.flatMap((item: any) => item.deals || []);
    return NextResponse.json({
      db: { pipelines: validPipelines.map((item: any) => item.pipeline), deals, companies, contacts, products, tasks: activities, auditLog: auditGroups.flat(), ...settings },
      source: "github"
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Unable to read CRM data from GitHub." }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const db = await request.json() as AnyRecord;
    if (!Array.isArray(db.pipelines) || !Array.isArray(db.deals) || !Array.isArray(db.companies) || !Array.isArray(db.contacts) || !Array.isArray(db.products) || !Array.isArray(db.tasks) || !Array.isArray(db.auditLog)) {
      return NextResponse.json({ error: "Invalid CRM data payload." }, { status: 400 });
    }
    const existingPipelineFiles = await listFiles("data/pipelines");
    const desiredPipelinePaths = new Set<string>();
    for (const pipeline of db.pipelines) {
      const path = `data/pipelines/${safeId(pipeline.id)}.md`;
      desiredPipelinePaths.add(path);
      const payload = { pipeline, deals: db.deals.filter((deal: AnyRecord) => deal.pipelineId === pipeline.id) };
      await writeFile(path, markdown(payload, `Pipeline: ${pipeline.name}`));
    }
    for (const file of existingPipelineFiles) {
      const path = `data/pipelines/${file.name}`;
      if (!desiredPipelinePaths.has(path)) await deleteFile(path, file.sha);
    }
    await writeFile("data/companies/companies.md", markdown(db.companies, "Companies"));
    await writeFile("data/contacts/contacts.md", markdown(db.contacts, "Contacts"));
    await writeFile("data/products/products.md", markdown(db.products, "Products"));
    await writeFile("data/activities/activities.md", markdown(db.tasks, "Activities and tasks"));
    const grouped = new Map<string, AnyRecord[]>();
    for (const event of db.auditLog) {
      const day = String(event.at || "").slice(0, 10) || "undated";
      grouped.set(day, [...(grouped.get(day) || []), event]);
    }
    const existingLogs = await listFiles("data/logs");
    const desiredLogPaths = new Set<string>();
    for (const [day, events] of grouped) {
      const path = `data/logs/${safeId(day)}.md`;
      desiredLogPaths.add(path);
      await writeFile(path, markdown(events, `Audit log: ${day}`));
    }
    for (const file of existingLogs) {
      const path = `data/logs/${file.name}`;
      if (!desiredLogPaths.has(path)) await deleteFile(path, file.sha);
    }
    await writeFile("data/settings/workspace.md", markdown({ brand: db.brand || "CRM-X", theme: db.theme || "light", accent: db.accent || "#16a36a" }, "Workspace settings"));
    return NextResponse.json({ success: true, savedAt: new Date().toISOString() });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Unable to save CRM data to GitHub." }, { status: 500 });
  }
}
