import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const repo = process.env.GITHUB_REPOSITORY || "himanshuk-v2/crm-x";
const branch = process.env.GITHUB_BRANCH || "main";
const path = "data/settings/favicon.json";
const api = "https://api.github.com/repos/" + repo + "/contents/" + path;

function headers() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error("GITHUB_TOKEN is not configured on the server.");
  return {
    Authorization: "Bearer " + token,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "Content-Type": "application/json",
  };
}

export async function GET() {
  try {
    const response = await fetch(api + "?ref=" + encodeURIComponent(branch), { headers: headers(), cache: "no-store" });
    if (response.status === 404) return new NextResponse("Favicon not found", { status: 404 });
    if (!response.ok) throw new Error("Could not load the saved favicon.");
    const file = await response.json();
    const saved = JSON.parse(Buffer.from(file.content || "", "base64").toString("utf8"));
    if (!saved.data || !saved.mimeType) return new NextResponse("Favicon not found", { status: 404 });
    return new NextResponse(Buffer.from(saved.data, "base64"), {
      headers: {
        "Content-Type": saved.mimeType,
        "Cache-Control": "no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Could not load favicon." }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const allowedTypes = ["image/png", "image/x-icon", "image/vnd.microsoft.icon", "image/svg+xml"];
    if (!allowedTypes.includes(body.mimeType) || typeof body.data !== "string") {
      return NextResponse.json({ error: "Please upload a PNG, ICO or SVG favicon." }, { status: 400 });
    }
    if (!body.data || body.data.length > 360000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(body.data)) {
      return NextResponse.json({ error: "Favicon must be valid and 256 KB or smaller." }, { status: 400 });
    }
    const bytes = Buffer.from(body.data, "base64");
    if (bytes.length > 256 * 1024) {
      return NextResponse.json({ error: "Favicon must be 256 KB or smaller." }, { status: 400 });
    }
    let sha: string | undefined;
    const existing = await fetch(api + "?ref=" + encodeURIComponent(branch), { headers: headers(), cache: "no-store" });
    if (existing.ok) sha = (await existing.json()).sha;
    else if (existing.status !== 404) throw new Error("Could not check the current favicon in GitHub.");
    const content = Buffer.from(JSON.stringify({ mimeType: body.mimeType, data: body.data }, null, 2)).toString("base64");
    const saved = await fetch(api, {
      method: "PUT",
      headers: headers(),
      body: JSON.stringify({
        message: "CRM-X: update workspace favicon",
        content,
        branch,
        ...(sha ? { sha } : {}),
      }),
    });
    const result = await saved.json();
    if (!saved.ok) throw new Error(result.message || "GitHub could not save the favicon.");
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Favicon upload failed." }, { status: 500 });
  }
}
