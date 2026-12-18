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
const safeId = (value: string) => value.replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 90) || "record";

// Serialize writes handled by this server instance. GitHub ref checks below
// remain the final guard when requests reach different server instances.
let githubWriteQueue: Promise<void> = Promise.resolve();

/**
 * Commit the complete CRM snapshot as one Git commit. This avoids the Contents
 * API's per-file SHA race and prevents partially-written CRM snapshots.
 * If another writer advances the branch during the commit, rebuild on the
 * latest head and retry a bounded number of times.
 */
async function commitSnapshot(files: Map<string, string>, deletions: Set<string>) {
  let lastError: unknown;
  for (let attempt = 0; attempt < 7; attempt++) {
    const ref = await github(`git/ref/heads/${encodeURIComponent(branch)}`);
    const parentSha = ref.object.sha as string;
    const parent = await github(`git/commits/${parentSha}`);
    const entries: AnyRecord[] = [];
    for (const [path, content] of files) {
      entries.push({ path, mode: "100644", type: "blob", content });
    }
    for (const path of deletions) {
      entries.push({ path, mode: "100644", type: "blob", sha: null });
    }
    const tree = await github("git/trees", {
      method: "POST",
      body: JSON.stringify({ base_tree: parent.tree.sha, tree: entries })
    });
    const commit = await github("git/commits", {
      method: "POST",
      body: JSON.stringify({ message: "CRM-X: save workspace data", tree: tree.sha, parents: [parentSha] })
    });
    try {
      await github(`git/refs/heads/${encodeURIComponent(branch)}`, {
        method: "PATCH",
        body: JSON.stringify({ sha: commit.sha, force: false })
      });
      return commit.sha as string;
    } catch (error) {
      lastError = error;
      // GitHub may reject the ref update when another save advances the branch
      // after we read its head. Rebuild from the new head after a short backoff.
      const message = error instanceof Error ? error.message : String(error);
      const responseBody = message.match(/GitHub API \d+: (\{[\s\S]*\})/)?.[1];
      let githubMessage = message;
      if (responseBody) {
        try { githubMessage = JSON.parse(responseBody).message || message; } catch { /* keep raw API error */ }
      }
      const isRefRace = message.includes("GitHub API 409") ||
        (message.includes("GitHub API 422") && /Reference cannot be updated|Update is not a fast forward|fast-forward/i.test(githubMessage));
      if (!isRefRace || attempt === 6) break;
      await new Promise(resolve => setTimeout(resolve, 200 * Math.pow(2, attempt)));
    }
  }
  throw new Error(`Could not commit CRM data after concurrent updates. Please retry. ${lastError instanceof Error ? lastError.message : ""}`);
}

export async function GET() {
  try {
    const [pipelineFiles, companies, companyNotes, dealNotes, contacts, products, activities, logFiles, settings, users] = await Promise.all([
      listFiles("data/pipelines"),
      readFile("data/companies/companies.md", []),
      readFile("data/company-notes/company-notes.md", []),
      readFile("data/deal-notes/deal-notes.md", []),
      readFile("data/contacts/contacts.md", []),
      readFile("data/products/products.md", []),
      readFile("data/activities/activities.md", []),
      listFiles("data/logs"),
      readFile("data/settings/workspace.md", { brand: "CRM-X", theme: "light", accent: "#16a36a" }),
      readFile("data/users/users.md", [])
    ]);
    const pipelines = await Promise.all(pipelineFiles.map(async (file: any) => readFile(`data/pipelines/${file.name}`, null)));
    const auditGroups = await Promise.all(logFiles.map(async (file: any) => readFile(`data/logs/${file.name}`, [])));
    const validPipelines = pipelines.filter(Boolean);
    const deals = validPipelines.flatMap((item: any) => item.deals || []);
    return NextResponse.json({
      db: { ...settings, pipelines: validPipelines.map((item: any) => item.pipeline), deals, companies, companyNotes, dealNotes, contacts, products, tasks: activities, users, auditLog: auditGroups.flat() },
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

    const files = new Map<string, string>();
    const desiredPipelinePaths = new Set<string>();
    for (const pipeline of db.pipelines) {
      const path = `data/pipelines/${safeId(String(pipeline.id))}.md`;
      desiredPipelinePaths.add(path);
      const payload = { pipeline, deals: db.deals.filter((deal: AnyRecord) => deal.pipelineId === pipeline.id) };
      files.set(path, markdown(payload, `Pipeline: ${pipeline.name}`));
    }
    files.set("data/companies/companies.md", markdown(db.companies, "Companies"));
    files.set("data/company-notes/company-notes.md", markdown(Array.isArray(db.companyNotes) ? db.companyNotes : [], "Company activity notes"));
    files.set("data/deal-notes/deal-notes.md", markdown(Array.isArray(db.dealNotes) ? db.dealNotes : [], "Deal discussion notes"));
    files.set("data/contacts/contacts.md", markdown(db.contacts, "Contacts"));
    files.set("data/products/products.md", markdown(db.products, "Products"));
    files.set("data/activities/activities.md", markdown(db.tasks, "Activities and tasks"));
    files.set("data/users/users.md", markdown(Array.isArray(db.users) ? db.users : [], "Workspace users"));

    const grouped = new Map<string, AnyRecord[]>();
    for (const event of db.auditLog) {
      const day = String(event.at || "").slice(0, 10) || "undated";
      grouped.set(day, [...(grouped.get(day) || []), event]);
    }
    const desiredLogPaths = new Set<string>();
    for (const [day, events] of grouped) {
      const path = `data/logs/${safeId(day)}.md`;
      desiredLogPaths.add(path);
      files.set(path, markdown(events, `Audit log: ${day}`));
    }
    // Preserve additional top-level workspace fields so future modules and
    // preferences survive GitHub saves and are included in full backups.
    const coreKeys = new Set(["pipelines", "deals", "companies", "companyNotes", "dealNotes", "contacts", "products", "tasks", "users", "auditLog", "brand", "theme", "accent"]);
    const extensionData = Object.fromEntries(Object.entries(db).filter(([key]) => !coreKeys.has(key)));
    files.set("data/settings/workspace.md", markdown({
      ...extensionData,
      brand: db.brand || "CRM-X",
      theme: db.theme || "light",
      accent: db.accent || "#16a36a"
    }, "Workspace settings"));

    const [existingPipelineFiles, existingLogs] = await Promise.all([
      listFiles("data/pipelines"),
      listFiles("data/logs")
    ]);
    const deletions = new Set<string>();
    for (const file of existingPipelineFiles) {
      const path = `data/pipelines/${file.name}`;
      if (!desiredPipelinePaths.has(path)) deletions.add(path);
    }
    for (const file of existingLogs) {
      const path = `data/logs/${file.name}`;
      if (!desiredLogPaths.has(path)) deletions.add(path);
    }

    const commitTask = githubWriteQueue.then(() => commitSnapshot(files, deletions));
    githubWriteQueue = commitTask.then(() => undefined, () => undefined);
    const commitSha = await commitTask;
    return NextResponse.json({ success: true, commitSha, savedAt: new Date().toISOString() });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Unable to save CRM data to GitHub." }, { status: 500 });
  }
}


export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json() as AnyRecord;
    const contact = body.contact as AnyRecord;
    if (!contact?.id || !contact?.firstName || !contact?.companyId) {
      return NextResponse.json({ error: "A contact name and company are required." }, { status: 400 });
    }
    const now = new Date();
    const day = now.toISOString().slice(0, 10);
    const logPath = `data/logs/${safeId(day)}.md`;
    const [contacts, settings, dayLogs] = await Promise.all([
      readFile("data/contacts/contacts.md", []),
      readFile("data/settings/workspace.md", { brand: "CRM-X", theme: "light", accent: "#16a36a" }),
      readFile(logPath, [])
    ]);
    const existing = contacts.some((item: AnyRecord) => item.id === contact.id);
    const nextContacts = existing
      ? contacts.map((item: AnyRecord) => item.id === contact.id ? contact : item)
      : [contact, ...contacts];
    const tags = [...new Set([...(settings.contactTags || []), ...(contact.tags || [])].map((tag: string) => tag.trim()).filter(Boolean))].sort((a: string, b: string) => a.localeCompare(b));
    const event = {
      id: `log-${Date.now()}-${safeId(contact.id)}`,
      at: now.toISOString(),
      entity: "Contact",
      action: existing ? "updated" : "created",
      recordId: contact.id,
      title: [contact.firstName, contact.lastName].filter(Boolean).join(" "),
      details: existing ? "Contact details updated." : "Contact created.",
      after: { ...contact }
    };
    const files = new Map<string, string>([
      ["data/contacts/contacts.md", markdown(nextContacts, "Contacts")],
      ["data/settings/workspace.md", markdown({ ...settings, contactTags: tags }, "Workspace settings")],
      [logPath, markdown([event, ...dayLogs], `Audit log: ${day}`)]
    ]);
    const commitTask = githubWriteQueue.then(() => commitSnapshot(files, new Set()));
    githubWriteQueue = commitTask.then(() => undefined, () => undefined);
    const commitSha = await commitTask;
    return NextResponse.json({ success: true, commitSha, savedAt: now.toISOString(), contacts: nextContacts, contactTags: tags, auditEvent: event });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Unable to save contact." }, { status: 500 });
  }
}
