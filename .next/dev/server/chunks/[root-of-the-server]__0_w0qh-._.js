module.exports = [
"[externals]/next/dist/compiled/@opentelemetry/api [external] (next/dist/compiled/@opentelemetry/api, cjs)", ((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/compiled/@opentelemetry/api", () => require("next/dist/compiled/@opentelemetry/api"));

module.exports = mod;
}),
"[externals]/next/dist/compiled/next-server/app-page-turbo.runtime.dev.js [external] (next/dist/compiled/next-server/app-page-turbo.runtime.dev.js, cjs)", ((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/compiled/next-server/app-page-turbo.runtime.dev.js", () => require("next/dist/compiled/next-server/app-page-turbo.runtime.dev.js"));

module.exports = mod;
}),
"[externals]/next/dist/compiled/next-server/app-route-turbo.runtime.dev.js [external] (next/dist/compiled/next-server/app-route-turbo.runtime.dev.js, cjs)", ((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/compiled/next-server/app-route-turbo.runtime.dev.js", () => require("next/dist/compiled/next-server/app-route-turbo.runtime.dev.js"));

module.exports = mod;
}),
"[externals]/next/dist/server/app-render/action-async-storage.external.js [external] (next/dist/server/app-render/action-async-storage.external.js, cjs)", ((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/server/app-render/action-async-storage.external.js", () => require("next/dist/server/app-render/action-async-storage.external.js"));

module.exports = mod;
}),
"[externals]/next/dist/server/app-render/after-task-async-storage.external.js [external] (next/dist/server/app-render/after-task-async-storage.external.js, cjs)", ((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/server/app-render/after-task-async-storage.external.js", () => require("next/dist/server/app-render/after-task-async-storage.external.js"));

module.exports = mod;
}),
"[externals]/next/dist/server/app-render/work-async-storage.external.js [external] (next/dist/server/app-render/work-async-storage.external.js, cjs)", ((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/server/app-render/work-async-storage.external.js", () => require("next/dist/server/app-render/work-async-storage.external.js"));

module.exports = mod;
}),
"[externals]/next/dist/server/app-render/work-unit-async-storage.external.js [external] (next/dist/server/app-render/work-unit-async-storage.external.js, cjs)", ((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/server/app-render/work-unit-async-storage.external.js", () => require("next/dist/server/app-render/work-unit-async-storage.external.js"));

module.exports = mod;
}),
"[externals]/next/dist/server/runtime-reacts.external.js [external] (next/dist/server/runtime-reacts.external.js, cjs)", ((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/server/runtime-reacts.external.js", () => require("next/dist/server/runtime-reacts.external.js"));

module.exports = mod;
}),
"[externals]/next/dist/shared/lib/no-fallback-error.external.js [external] (next/dist/shared/lib/no-fallback-error.external.js, cjs)", ((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/shared/lib/no-fallback-error.external.js", () => require("next/dist/shared/lib/no-fallback-error.external.js"));

module.exports = mod;
}),
"[externals]/node:stream [external] (node:stream, cjs)", ((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("node:stream", () => require("node:stream"));

module.exports = mod;
}),
"[project]/app/api/crm-data/route.ts [app-route] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "GET",
    ()=>GET,
    "PUT",
    ()=>PUT,
    "dynamic",
    ()=>dynamic,
    "runtime",
    ()=>runtime
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/server.js [app-route] (ecmascript)");
;
const runtime = "nodejs";
const dynamic = "force-dynamic";
const repo = process.env.GITHUB_REPOSITORY || "himanshuk-v2/crm-x";
const branch = process.env.GITHUB_BRANCH || "main";
const token = ()=>process.env.GITHUB_TOKEN;
function headers() {
    const value = token();
    if (!value) throw new Error("GITHUB_TOKEN is not configured on the server.");
    return {
        Authorization: `Bearer ${value}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "Content-Type": "application/json"
    };
}
function api(path) {
    return `https://api.github.com/repos/${repo}/${path}`;
}
function markdown(data, label) {
    return `# CRM-X ${label}\n\nRecords are stored as JSON inside this Markdown document. Edit through CRM-X to preserve the data format.\n\n\`\`\`json\n${JSON.stringify(data, null, 2)}\n\`\`\`\n`;
}
function parseMarkdown(content, fallback) {
    const match = content.match(/\`\`\`json\s*([\s\S]*?)\s*\`\`\`/);
    if (!match) return fallback;
    try {
        return JSON.parse(match[1]);
    } catch  {
        return fallback;
    }
}
async function github(path, init) {
    const response = await fetch(api(path), {
        ...init,
        headers: {
            ...headers(),
            ...init?.headers || {}
        },
        cache: "no-store"
    });
    if (!response.ok) throw new Error(`GitHub API ${response.status}: ${await response.text()}`);
    return response.status === 204 ? null : response.json();
}
async function listFiles(path) {
    try {
        const result = await github(`contents/${path}?ref=${branch}`);
        return Array.isArray(result) ? result.filter((x)=>x.type === "file" && x.name.endsWith(".md")) : [];
    } catch (error) {
        if (String(error.message).includes("GitHub API 404")) return [];
        throw error;
    }
}
async function readFile(path, fallback) {
    try {
        const result = await github(`contents/${path}?ref=${branch}`);
        const content = Buffer.from(result.content || "", "base64").toString("utf8");
        return parseMarkdown(content, fallback);
    } catch (error) {
        if (String(error.message).includes("GitHub API 404")) return fallback;
        throw error;
    }
}
const safeId = (value)=>value.replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 90) || "record";
/**
 * Commit the complete CRM snapshot as one Git commit. This avoids the Contents
 * API's per-file SHA race and prevents partially-written CRM snapshots.
 * If another writer advances the branch during the commit, rebuild on the
 * latest head and retry a bounded number of times.
 */ async function commitSnapshot(files, deletions) {
    let lastError;
    for(let attempt = 0; attempt < 7; attempt++){
        const ref = await github(`git/ref/heads/${encodeURIComponent(branch)}`);
        const parentSha = ref.object.sha;
        const parent = await github(`git/commits/${parentSha}`);
        const entries = [];
        for (const [path, content] of files){
            entries.push({
                path,
                mode: "100644",
                type: "blob",
                content
            });
        }
        for (const path of deletions){
            entries.push({
                path,
                mode: "100644",
                type: "blob",
                sha: null
            });
        }
        const tree = await github("git/trees", {
            method: "POST",
            body: JSON.stringify({
                base_tree: parent.tree.sha,
                tree: entries
            })
        });
        const commit = await github("git/commits", {
            method: "POST",
            body: JSON.stringify({
                message: "CRM-X: save workspace data",
                tree: tree.sha,
                parents: [
                    parentSha
                ]
            })
        });
        try {
            await github(`git/refs/heads/${encodeURIComponent(branch)}`, {
                method: "PATCH",
                body: JSON.stringify({
                    sha: commit.sha,
                    force: false
                })
            });
            return commit.sha;
        } catch (error) {
            lastError = error;
            // GitHub may reject the ref update when another save advances the branch
            // after we read its head. Rebuild from the new head after a short backoff.
            const message = error instanceof Error ? error.message : String(error);
            const isRefRace = message.includes("GitHub API 409") || message.includes("GitHub API 422") && message.includes("Reference cannot be updated");
            if (!isRefRace || attempt === 6) break;
            await new Promise((resolve)=>setTimeout(resolve, 200 * Math.pow(2, attempt)));
        }
    }
    throw new Error(`Could not commit CRM data after concurrent updates. Please retry. ${lastError instanceof Error ? lastError.message : ""}`);
}
async function GET() {
    try {
        const [pipelineFiles, companies, companyNotes, dealNotes, contacts, products, activities, logFiles, settings] = await Promise.all([
            listFiles("data/pipelines"),
            readFile("data/companies/companies.md", []),
            readFile("data/company-notes/company-notes.md", []),
            readFile("data/deal-notes/deal-notes.md", []),
            readFile("data/contacts/contacts.md", []),
            readFile("data/products/products.md", []),
            readFile("data/activities/activities.md", []),
            listFiles("data/logs"),
            readFile("data/settings/workspace.md", {
                brand: "CRM-X",
                theme: "light",
                accent: "#16a36a"
            })
        ]);
        const pipelines = await Promise.all(pipelineFiles.map(async (file)=>readFile(`data/pipelines/${file.name}`, null)));
        const auditGroups = await Promise.all(logFiles.map(async (file)=>readFile(`data/logs/${file.name}`, [])));
        const validPipelines = pipelines.filter(Boolean);
        const deals = validPipelines.flatMap((item)=>item.deals || []);
        return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["NextResponse"].json({
            db: {
                ...settings,
                pipelines: validPipelines.map((item)=>item.pipeline),
                deals,
                companies,
                companyNotes,
                dealNotes,
                contacts,
                products,
                tasks: activities,
                auditLog: auditGroups.flat()
            },
            source: "github"
        }, {
            headers: {
                "Cache-Control": "no-store"
            }
        });
    } catch (error) {
        return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["NextResponse"].json({
            error: error.message || "Unable to read CRM data from GitHub."
        }, {
            status: 500
        });
    }
}
async function PUT(request) {
    try {
        const db = await request.json();
        if (!Array.isArray(db.pipelines) || !Array.isArray(db.deals) || !Array.isArray(db.companies) || !Array.isArray(db.contacts) || !Array.isArray(db.products) || !Array.isArray(db.tasks) || !Array.isArray(db.auditLog)) {
            return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["NextResponse"].json({
                error: "Invalid CRM data payload."
            }, {
                status: 400
            });
        }
        const files = new Map();
        const desiredPipelinePaths = new Set();
        for (const pipeline of db.pipelines){
            const path = `data/pipelines/${safeId(String(pipeline.id))}.md`;
            desiredPipelinePaths.add(path);
            const payload = {
                pipeline,
                deals: db.deals.filter((deal)=>deal.pipelineId === pipeline.id)
            };
            files.set(path, markdown(payload, `Pipeline: ${pipeline.name}`));
        }
        files.set("data/companies/companies.md", markdown(db.companies, "Companies"));
        files.set("data/company-notes/company-notes.md", markdown(Array.isArray(db.companyNotes) ? db.companyNotes : [], "Company activity notes"));
        files.set("data/deal-notes/deal-notes.md", markdown(Array.isArray(db.dealNotes) ? db.dealNotes : [], "Deal discussion notes"));
        files.set("data/contacts/contacts.md", markdown(db.contacts, "Contacts"));
        files.set("data/products/products.md", markdown(db.products, "Products"));
        files.set("data/activities/activities.md", markdown(db.tasks, "Activities and tasks"));
        const grouped = new Map();
        for (const event of db.auditLog){
            const day = String(event.at || "").slice(0, 10) || "undated";
            grouped.set(day, [
                ...grouped.get(day) || [],
                event
            ]);
        }
        const desiredLogPaths = new Set();
        for (const [day, events] of grouped){
            const path = `data/logs/${safeId(day)}.md`;
            desiredLogPaths.add(path);
            files.set(path, markdown(events, `Audit log: ${day}`));
        }
        // Preserve additional top-level workspace fields so future modules and
        // preferences survive GitHub saves and are included in full backups.
        const coreKeys = new Set([
            "pipelines",
            "deals",
            "companies",
            "companyNotes",
            "dealNotes",
            "contacts",
            "products",
            "tasks",
            "auditLog",
            "brand",
            "theme",
            "accent"
        ]);
        const extensionData = Object.fromEntries(Object.entries(db).filter(([key])=>!coreKeys.has(key)));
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
        const deletions = new Set();
        for (const file of existingPipelineFiles){
            const path = `data/pipelines/${file.name}`;
            if (!desiredPipelinePaths.has(path)) deletions.add(path);
        }
        for (const file of existingLogs){
            const path = `data/logs/${file.name}`;
            if (!desiredLogPaths.has(path)) deletions.add(path);
        }
        const commitSha = await commitSnapshot(files, deletions);
        return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["NextResponse"].json({
            success: true,
            commitSha,
            savedAt: new Date().toISOString()
        });
    } catch (error) {
        return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["NextResponse"].json({
            error: error.message || "Unable to save CRM data to GitHub."
        }, {
            status: 500
        });
    }
}
}),
];

//# sourceMappingURL=%5Broot-of-the-server%5D__0_w0qh-._.js.map