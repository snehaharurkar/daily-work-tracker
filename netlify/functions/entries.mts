import { getStore } from "@netlify/blobs";
import type { Config, Context } from "@netlify/functions";

interface WorkEntry {
  id: string;
  date: string;
  title: string;
  summary: string;
  type: string;
  kind: "app" | "guide";
  url: string;
  sourceLabel: string;
}

const INITIAL_ENTRIES: WorkEntry[] = [
  {
    id: "seed-2026-11-28",
    date: "2026-11-28",
    title: "Social Media Manager — Telegram Integration",
    summary:
      "Worked on Telegram integration updates in the Social Media Manager web application.",
    type: "Live Web App",
    kind: "app",
    url: "https://kaleidoscopic-granita-e8cc8a.netlify.app/",
    sourceLabel: "kaleidoscopic-granita-e8cc8a.netlify.app",
  },
  {
    id: "seed-2026-11-27",
    date: "2026-11-27",
    title: "Social Media Manager — Telegram Integration",
    summary:
      "Updated the Social Media Manager web application with Telegram integration.",
    type: "Live Web App",
    kind: "app",
    url: "https://kaleidoscopic-granita-e8cc8a.netlify.app/",
    sourceLabel: "kaleidoscopic-granita-e8cc8a.netlify.app",
  },
  {
    id: "seed-2026-11-26",
    date: "2026-11-26",
    title: "Social Media Manager",
    summary:
      "Continued development and updates on the Social Media Manager web application.",
    type: "Live Web App",
    kind: "app",
    url: "https://kaleidoscopic-granita-e8cc8a.netlify.app/",
    sourceLabel: "kaleidoscopic-granita-e8cc8a.netlify.app",
  },
  {
    id: "seed-2026-11-25",
    date: "2026-11-25",
    title: "Social Media Manager",
    summary:
      "Built and worked on the Social Media Manager web application.",
    type: "Live Web App",
    kind: "app",
    url: "https://kaleidoscopic-granita-e8cc8a.netlify.app/",
    sourceLabel: "kaleidoscopic-granita-e8cc8a.netlify.app",
  },
  {
    id: "seed-2026-11-23",
    date: "2026-11-23",
    title: "Free AI Coding Tokens for Claude",
    summary:
      "Prepared the 6-page FreeLLMAPI setup guide covering installation, free-tier API key providers, agent configuration, and troubleshooting.",
    type: "PDF Guide · 6 pages",
    kind: "guide",
    url: "./guides/free-ai-coding-tokens-guide.pdf",
    sourceLabel: "free-ai-coding-tokens-guide.pdf",
  },
  {
    id: "seed-2026-11-20",
    date: "2026-11-20",
    title: "YouTube Connection to Claude",
    summary:
      "Documented the Composio YouTube integration guide covering connection steps, channel analytics, video & playlist management, uploads, and comment replies.",
    type: "PDF Guide · 1 page",
    kind: "guide",
    url: "./guides/youtube-claude-composio-guide.pdf",
    sourceLabel: "youtube-claude-composio-guide.pdf",
  },
  {
    id: "seed-2026-11-19",
    date: "2026-11-19",
    title: "Instagram Connection to Claude",
    summary:
      "Compiled the 31-page Uplika MCP setup guide covering Claude connector setup, Instagram/Facebook linking, performance ranking prompt, scheduling, and keyword DMs.",
    type: "PDF Guide · 31 pages",
    kind: "guide",
    url: "./guides/instagram-claude-setup-guide.pdf",
    sourceLabel: "instagram-claude-setup-guide.pdf",
  },
];

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
};

function deriveSourceLabel(url: string): string {
  if (url.startsWith("./") || url.startsWith("/")) {
    const clean = url.split("?")[0].split("#")[0];
    const parts = clean.split("/").filter(Boolean);
    return parts[parts.length - 1] || url;
  }
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

function isValidUrl(url: string): boolean {
  if (url.startsWith("./") || url.startsWith("/")) return url.length > 1;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function sortEntries(entries: WorkEntry[]): WorkEntry[] {
  return [...entries].sort((a, b) => b.date.localeCompare(a.date));
}

function validatePayload(raw: unknown, id: string): { entry?: WorkEntry; error?: string } {
  if (!raw || typeof raw !== "object") {
    return { error: "Invalid request payload." };
  }
  const data = raw as Record<string, unknown>;
  const date = typeof data.date === "string" ? data.date.trim() : "";
  const title = typeof data.title === "string" ? data.title.trim() : "";
  const summary = typeof data.summary === "string" ? data.summary.trim() : "";
  const url = typeof data.url === "string" ? data.url.trim() : "";
  const kind: "app" | "guide" = data.kind === "guide" ? "guide" : "app";
  const rawType = typeof data.type === "string" ? data.type.trim() : "";
  const type = rawType || (kind === "app" ? "Live Web App" : "Guide / Docs");
  const rawLabel = typeof data.sourceLabel === "string" ? data.sourceLabel.trim() : "";

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return { error: "Please provide a valid date (YYYY-MM-DD)." };
  }
  if (!title) {
    return { error: "Title is required." };
  }
  if (!summary) {
    return { error: "Summary is required." };
  }
  if (!url || !isValidUrl(url)) {
    return { error: "Please provide a valid URL starting with https://, http://, or ./" };
  }

  return {
    entry: {
      id,
      date,
      title,
      summary,
      type,
      kind,
      url,
      sourceLabel: rawLabel || deriveSourceLabel(url),
    },
  };
}

function getEntriesStore(context: Context) {
  const storeName =
    context.deploy?.context === "production" ? "work-tracker" : "work-tracker-preview";
  return getStore({ name: storeName, consistency: "strong" });
}

async function readOrSeedEntries(store: ReturnType<typeof getStore>): Promise<WorkEntry[]> {
  const stored = await store.get("entries", { type: "json" });
  if (Array.isArray(stored)) {
    return stored as WorkEntry[];
  }
  await store.setJSON("entries", INITIAL_ENTRIES);
  return INITIAL_ENTRIES;
}

export default async (req: Request, context: Context) => {
  try {
    const store = getEntriesStore(context);

    if (req.method === "GET") {
      const entries = await readOrSeedEntries(store);
      return Response.json(
        { entries: sortEntries(entries) },
        { status: 200, headers: NO_STORE_HEADERS },
      );
    }

    if (req.method === "POST") {
      const body = await req.json();
      const { entry, error } = validatePayload(body, crypto.randomUUID());
      if (error || !entry) {
        return Response.json({ error }, { status: 400, headers: NO_STORE_HEADERS });
      }

      const entries = await readOrSeedEntries(store);
      const next = sortEntries([entry, ...entries]);
      await store.setJSON("entries", next);

      return Response.json(
        { entry, entries: next },
        { status: 201, headers: NO_STORE_HEADERS },
      );
    }

    if (req.method === "PUT") {
      const body = (await req.json()) as Record<string, unknown>;
      const id = typeof body?.id === "string" ? body.id.trim() : "";
      if (!id) {
        return Response.json(
          { error: "Entry id is required for updates." },
          { status: 400, headers: NO_STORE_HEADERS },
        );
      }

      const entries = await readOrSeedEntries(store);
      const index = entries.findIndex((item) => item.id === id);
      if (index === -1) {
        return Response.json(
          { error: "Entry not found." },
          { status: 404, headers: NO_STORE_HEADERS },
        );
      }

      const { entry, error } = validatePayload(body, id);
      if (error || !entry) {
        return Response.json({ error }, { status: 400, headers: NO_STORE_HEADERS });
      }

      const updated = [...entries];
      updated[index] = entry;
      const next = sortEntries(updated);
      await store.setJSON("entries", next);

      return Response.json(
        { entry, entries: next },
        { status: 200, headers: NO_STORE_HEADERS },
      );
    }

    if (req.method === "DELETE") {
      const url = new URL(req.url);
      let id = url.searchParams.get("id")?.trim() || "";
      if (!id) {
        try {
          const body = (await req.json()) as Record<string, unknown>;
          id = typeof body?.id === "string" ? body.id.trim() : "";
        } catch {
          // Empty body is fine when ?id= is missing; handled below.
        }
      }

      if (!id) {
        return Response.json(
          { error: "Entry id is required for deletion." },
          { status: 400, headers: NO_STORE_HEADERS },
        );
      }

      const entries = await readOrSeedEntries(store);
      const next = entries.filter((item) => item.id !== id);
      if (next.length === entries.length) {
        return Response.json(
          { error: "Entry not found." },
          { status: 404, headers: NO_STORE_HEADERS },
        );
      }

      const sorted = sortEntries(next);
      await store.setJSON("entries", sorted);

      return Response.json(
        { entries: sorted },
        { status: 200, headers: NO_STORE_HEADERS },
      );
    }

    return Response.json(
      { error: "Method not allowed." },
      { status: 405, headers: NO_STORE_HEADERS },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unexpected server error.";
    return Response.json(
      { error: message },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
};

export const config: Config = {
  path: "/api/entries",
  method: ["GET", "POST", "PUT", "DELETE"],
};
