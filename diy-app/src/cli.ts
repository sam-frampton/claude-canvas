#!/usr/bin/env bun
/**
 * DIY Knowledge Base CLI
 *
 * Self-contained agent for ingesting, searching, and querying
 * DIY repair content from any source.
 *
 * Usage:
 *   bun diy-app/src/cli.ts ingest <file|url>     Ingest a file, URL, or directory
 *   bun diy-app/src/cli.ts ingest-dir <dir>       Recursively ingest all files in a directory
 *   bun diy-app/src/cli.ts scrape <url>           Scrape HTML page, extract content from divs
 *   bun diy-app/src/cli.ts search <query>         Keyword search
 *   bun diy-app/src/cli.ts ask <question>         Agentic search (AI-powered)
 *   bun diy-app/src/cli.ts seed                   Seed with built-in guides
 *   bun diy-app/src/cli.ts stats                  Show DB stats
 *   bun diy-app/src/cli.ts grep <pattern>         Grep through all ingested content
 */

import { Database } from "bun:sqlite";
import { join, extname, basename } from "path";
import { initDB } from "./db/guides";
import {
  initContentDB,
  ingestManual,
  ingestVideo,
  ingestArticle,
  fetchYouTubeTranscript,
  extractPDFText,
} from "./db/ingest";
import { search, getFilterOptions } from "./db/search";
import { agentSearch } from "./agent/search-agent";

// ── Init ──

const DATA_DIR = join(import.meta.dir, "../data");
await Bun.spawn(["mkdir", "-p", DATA_DIR]).exited;

const db = initDB();
initContentDB(db);

const [command, ...args] = process.argv.slice(2);

// ── Commands ──

switch (command) {
  case "seed":
    await runSeed();
    break;
  case "ingest":
    await runIngest(args[0], args.slice(1));
    break;
  case "ingest-dir":
    await runIngestDir(args[0]);
    break;
  case "scrape":
    await runScrape(args[0]);
    break;
  case "search":
    runSearch(args.join(" "));
    break;
  case "ask":
    await runAsk(args.join(" "));
    break;
  case "grep":
    runGrep(args[0], args[1]);
    break;
  case "stats":
    runStats();
    break;
  default:
    printUsage();
}

// ── Implementations ──

async function runSeed() {
  console.log("Seeding database with built-in guides...");
  // Import and run the seed script
  await import("./db/seed");
  console.log("Done.");
}

async function runIngest(source: string, flags: string[]) {
  if (!source) {
    console.error("Usage: ingest <file|url> [--category <cat>] [--brand <brand>] [--tags tag1,tag2]");
    process.exit(1);
  }

  const opts = parseFlags(flags);

  // Detect source type
  if (source.startsWith("http")) {
    if (source.includes("youtube.com") || source.includes("youtu.be")) {
      await ingestYouTube(source, opts);
    } else {
      await runScrape(source, opts);
    }
    return;
  }

  // Local file
  const file = Bun.file(source);
  if (!(await file.exists())) {
    console.error(`File not found: ${source}`);
    process.exit(1);
  }

  const ext = extname(source).toLowerCase();
  const name = basename(source, ext);

  if (ext === ".pdf") {
    console.log(`Extracting text from PDF: ${source}`);
    const text = await extractPDFText(source);
    if (!text) {
      console.error("Failed to extract PDF text. Install poppler-utils: apt install poppler-utils");
      process.exit(1);
    }
    const id = ingestManual(db, {
      title: opts.title ?? name,
      text,
      filePath: source,
      category: opts.category,
      brand: opts.brand,
      tags: opts.tags,
    });
    console.log(`Ingested PDF as manual (id: ${id}), ${text.length} chars`);
  } else if ([".txt", ".md", ".html", ".htm"].includes(ext)) {
    let text = await file.text();

    // If HTML, strip tags to get text content
    if (ext === ".html" || ext === ".htm") {
      text = stripHTML(text);
    }

    const id = ingestArticle(db, {
      title: opts.title ?? name,
      url: "",
      text,
      category: opts.category,
      tags: opts.tags,
    });
    console.log(`Ingested ${ext} file (id: ${id}), ${text.length} chars`);
  } else if (ext === ".json") {
    // Support structured JSON import
    const data = await file.json();
    if (Array.isArray(data)) {
      let count = 0;
      for (const item of data) {
        ingestArticle(db, {
          title: item.title ?? `Item ${count + 1}`,
          url: item.url ?? "",
          text: item.text ?? item.content ?? JSON.stringify(item),
          category: opts.category ?? item.category,
          tags: opts.tags ?? item.tags,
        });
        count++;
      }
      console.log(`Ingested ${count} items from JSON`);
    } else {
      const id = ingestArticle(db, {
        title: data.title ?? name,
        url: data.url ?? "",
        text: data.text ?? data.content ?? JSON.stringify(data),
        category: opts.category ?? data.category,
        tags: opts.tags ?? data.tags,
      });
      console.log(`Ingested JSON (id: ${id})`);
    }
  } else {
    // Try as plain text
    const text = await file.text();
    const id = ingestArticle(db, {
      title: opts.title ?? name,
      url: "",
      text,
      category: opts.category,
      tags: opts.tags,
    });
    console.log(`Ingested as text (id: ${id}), ${text.length} chars`);
  }
}

async function runIngestDir(dir: string) {
  if (!dir) {
    console.error("Usage: ingest-dir <directory>");
    process.exit(1);
  }

  const glob = new Bun.Glob("**/*.{pdf,txt,md,html,htm,json}");
  let count = 0;

  for await (const path of glob.scan({ cwd: dir })) {
    const fullPath = join(dir, path);
    console.log(`  Ingesting: ${path}`);
    try {
      await runIngest(fullPath, []);
      count++;
    } catch (e: any) {
      console.error(`  Failed: ${e.message}`);
    }
  }

  console.log(`\nIngested ${count} files from ${dir}`);
}

async function ingestYouTube(
  url: string,
  opts: Record<string, any>
) {
  console.log(`Fetching YouTube transcript: ${url}`);
  const transcript = await fetchYouTubeTranscript(url);
  if (!transcript) {
    console.error("Could not fetch transcript. Install yt-dlp: brew install yt-dlp");
    process.exit(1);
  }

  const id = ingestVideo(db, {
    title: opts.title ?? `YouTube: ${url}`,
    url,
    transcript,
    category: opts.category,
    tags: opts.tags,
  });
  console.log(`Ingested video transcript (id: ${id}), ${transcript.length} chars`);
}

async function runScrape(url: string, opts: Record<string, any> = {}) {
  console.log(`Scraping: ${url}`);

  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; DIY-Bot/1.0)",
      },
    });

    if (!response.ok) {
      console.error(`HTTP ${response.status}: ${response.statusText}`);
      process.exit(1);
    }

    const html = await response.text();
    const text = extractContentFromHTML(html);
    const title = extractTitle(html) ?? opts.title ?? url;

    if (!text || text.length < 50) {
      console.error("Could not extract meaningful content from page");
      process.exit(1);
    }

    const id = ingestArticle(db, {
      title,
      url,
      text,
      category: opts.category,
      tags: opts.tags,
    });
    console.log(`Scraped and ingested (id: ${id}), ${text.length} chars`);
    console.log(`Title: ${title}`);
  } catch (e: any) {
    console.error(`Scrape failed: ${e.message}`);
    process.exit(1);
  }
}

function runSearch(query: string) {
  if (!query) {
    console.error("Usage: search <query>");
    process.exit(1);
  }

  console.log(`Searching: "${query}"\n`);
  const results = search(db, query, { includeSteps: true, limit: 5 });

  if (results.length === 0) {
    console.log("No results found. Try different keywords or ingest more content.");
    return;
  }

  for (const r of results) {
    console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
    console.log(`[${r.source_type.toUpperCase()}] ${r.title}`);
    console.log(`Category: ${r.category ?? "—"} | Relevance: ${r.relevance}`);
    if (r.difficulty) console.log(`Difficulty: ${r.difficulty} | Time: ${r.time_estimate}`);
    if (r.url) console.log(`URL: ${r.url}`);

    if (r.safety_warnings?.length) {
      console.log(`\n⚠️  Safety:`);
      r.safety_warnings.forEach((w) => console.log(`   - ${w}`));
    }

    if (r.tools_required?.length) {
      console.log(`\n🔧 Tools: ${r.tools_required.join(", ")}`);
    }

    if (r.steps?.length) {
      console.log(`\nSteps:`);
      r.steps.forEach((s) => {
        console.log(`  ${s.order}. ${s.instruction}`);
        if (s.tip) console.log(`     💡 ${s.tip}`);
        if (s.warning) console.log(`     ⚠️  ${s.warning}`);
      });
    }

    if (r.matched_chunks?.length) {
      console.log(`\nMatched content:`);
      r.matched_chunks.forEach((c) => {
        console.log(`  [${c.chunk_type}] ${c.text.slice(0, 200)}${c.text.length > 200 ? "..." : ""}`);
      });
    }
    console.log();
  }

  console.log(`\n${results.length} result(s) found`);
}

async function runAsk(question: string) {
  if (!question) {
    console.error("Usage: ask <question>");
    process.exit(1);
  }

  console.log(`🤖 Agentic search: "${question}"\n`);
  console.log("Thinking...\n");

  const response = await agentSearch(db, { text: question });

  console.log(`━━━ Answer (confidence: ${response.confidence}) ━━━\n`);
  console.log(response.answer);

  if (response.sources.length > 0) {
    console.log(`\n━━━ Sources ━━━`);
    response.sources.forEach((s) => {
      console.log(`  [${s.type}] ${s.title}`);
      if (s.url) console.log(`  ${s.url}`);
    });
  }

  console.log(`\n━━━ Search Log ━━━`);
  response.searchLog.forEach((s) => {
    console.log(`  "${s.query}" → ${s.resultsFound} results (${s.intent})`);
  });
}

function runGrep(pattern: string, chunkType?: string) {
  if (!pattern) {
    console.error("Usage: grep <pattern> [chunk_type]");
    console.error("Chunk types: text, steps, specs, safety, troubleshooting");
    process.exit(1);
  }

  console.log(`Grepping: /${pattern}/i${chunkType ? ` (type: ${chunkType})` : ""}\n`);

  let sql = `
    SELECT cc.text, cc.chunk_type, cs.title, cs.type as source_type
    FROM content_chunks cc
    JOIN content_sources cs ON cc.source_id = cs.id
    WHERE cc.text LIKE ?
  `;
  const params: any[] = [`%${pattern}%`];

  if (chunkType) {
    sql += ` AND cc.chunk_type = ?`;
    params.push(chunkType);
  }

  sql += ` LIMIT 20`;

  const chunkResults = db.query(sql).all(...params) as any[];

  // Also grep through guide steps
  const stepResults = db
    .query(
      `SELECT gs.instruction, gs.tip, gs.warning, g.title
       FROM guide_steps gs
       JOIN guides g ON gs.guide_id = g.id
       WHERE gs.instruction LIKE ? OR gs.tip LIKE ? OR gs.warning LIKE ?
       LIMIT 20`
    )
    .all(`%${pattern}%`, `%${pattern}%`, `%${pattern}%`) as any[];

  let total = 0;

  for (const r of stepResults) {
    console.log(`[GUIDE] ${r.title}`);
    console.log(`  ${r.instruction}`);
    if (r.tip) console.log(`  💡 ${r.tip}`);
    if (r.warning) console.log(`  ⚠️  ${r.warning}`);
    console.log();
    total++;
  }

  for (const r of chunkResults) {
    console.log(`[${r.source_type.toUpperCase()}] ${r.title} (${r.chunk_type})`);
    // Highlight match
    const idx = r.text.toLowerCase().indexOf(pattern.toLowerCase());
    if (idx >= 0) {
      const start = Math.max(0, idx - 50);
      const end = Math.min(r.text.length, idx + pattern.length + 100);
      const excerpt = r.text.slice(start, end);
      console.log(`  ...${excerpt}...`);
    } else {
      console.log(`  ${r.text.slice(0, 200)}`);
    }
    console.log();
    total++;
  }

  console.log(`${total} match(es) found`);
}

function runStats() {
  const guideCount = (db.query("SELECT COUNT(*) as c FROM guides").get() as any).c;
  const stepCount = (db.query("SELECT COUNT(*) as c FROM guide_steps").get() as any).c;

  let contentCount = 0;
  let chunkCount = 0;
  try {
    contentCount = (db.query("SELECT COUNT(*) as c FROM content_sources").get() as any).c;
    chunkCount = (db.query("SELECT COUNT(*) as c FROM content_chunks").get() as any).c;
  } catch {
    // Tables might not exist yet
  }

  console.log("━━━ DIY Knowledge Base Stats ━━━\n");
  console.log(`Guides:          ${guideCount}`);
  console.log(`Guide steps:     ${stepCount}`);
  console.log(`Content sources: ${contentCount}`);
  console.log(`Content chunks:  ${chunkCount}`);

  if (guideCount > 0) {
    const categories = db
      .query("SELECT category, COUNT(*) as c FROM guides GROUP BY category ORDER BY c DESC")
      .all() as any[];
    console.log(`\nGuide categories:`);
    categories.forEach((c) => console.log(`  ${c.category}: ${c.c}`));
  }

  if (contentCount > 0) {
    const types = db
      .query("SELECT type, COUNT(*) as c FROM content_sources GROUP BY type ORDER BY c DESC")
      .all() as any[];
    console.log(`\nContent types:`);
    types.forEach((t) => console.log(`  ${t.type}: ${t.c}`));

    const chunkTypes = db
      .query("SELECT chunk_type, COUNT(*) as c FROM content_chunks GROUP BY chunk_type ORDER BY c DESC")
      .all() as any[];
    console.log(`\nChunk types:`);
    chunkTypes.forEach((t) => console.log(`  ${t.chunk_type}: ${t.c}`));
  }
}

// ── Helpers ──

function parseFlags(flags: string[]): Record<string, any> {
  const opts: Record<string, any> = {};
  for (let i = 0; i < flags.length; i++) {
    if (flags[i] === "--category" && flags[i + 1]) opts.category = flags[++i];
    if (flags[i] === "--brand" && flags[i + 1]) opts.brand = flags[++i];
    if (flags[i] === "--title" && flags[i + 1]) opts.title = flags[++i];
    if (flags[i] === "--tags" && flags[i + 1]) opts.tags = flags[++i].split(",");
  }
  return opts;
}

function stripHTML(html: string): string {
  return html
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function extractContentFromHTML(html: string): string {
  // Try to extract from common content containers
  const contentPatterns = [
    /<article[^>]*>([\s\S]*?)<\/article>/gi,
    /<main[^>]*>([\s\S]*?)<\/main>/gi,
    /<div[^>]*class="[^"]*content[^"]*"[^>]*>([\s\S]*?)<\/div>/gi,
    /<div[^>]*class="[^"]*article[^"]*"[^>]*>([\s\S]*?)<\/div>/gi,
    /<div[^>]*class="[^"]*post[^"]*"[^>]*>([\s\S]*?)<\/div>/gi,
    /<div[^>]*class="[^"]*guide[^"]*"[^>]*>([\s\S]*?)<\/div>/gi,
    /<div[^>]*class="[^"]*instructions[^"]*"[^>]*>([\s\S]*?)<\/div>/gi,
  ];

  for (const pattern of contentPatterns) {
    const matches = html.match(pattern);
    if (matches && matches.length > 0) {
      const combined = matches.join("\n");
      const text = stripHTML(combined);
      if (text.length > 100) return text;
    }
  }

  // Fallback: strip everything and return body content
  const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  return stripHTML(bodyMatch?.[1] ?? html);
}

function extractTitle(html: string): string | null {
  const match = html.match(/<title[^>]*>(.*?)<\/title>/i);
  if (match) return match[1].trim();

  const h1Match = html.match(/<h1[^>]*>(.*?)<\/h1>/i);
  if (h1Match) return stripHTML(h1Match[1]).trim();

  return null;
}

function printUsage() {
  console.log(`
DIY Knowledge Base CLI

Usage:
  bun diy-app/src/cli.ts <command> [args]

Commands:
  seed                          Seed DB with built-in repair guides
  ingest <file|url>             Ingest a file (PDF, TXT, HTML, JSON) or URL
    --category <cat>            Set category (Lighting, Plumbing, etc.)
    --brand <brand>             Set brand name
    --title <title>             Override title
    --tags <t1,t2>              Comma-separated tags
  ingest-dir <directory>        Recursively ingest all supported files
  scrape <url>                  Scrape a web page and ingest content
  search <query>                Keyword search across all content
  ask <question>                Agentic AI search (needs ANTHROPIC_API_KEY)
  grep <pattern> [chunk_type]   Grep through all ingested content
    Chunk types: text, steps, specs, safety, troubleshooting
  stats                         Show database statistics

Examples:
  bun diy-app/src/cli.ts seed
  bun diy-app/src/cli.ts search "gu10 bulb"
  bun diy-app/src/cli.ts ask "how do I change a recessed ceiling light"
  bun diy-app/src/cli.ts grep "isolation valve"
  bun diy-app/src/cli.ts ingest manual.pdf --brand "Worcester" --category "Heating"
  bun diy-app/src/cli.ts ingest-dir ~/manuals/
  bun diy-app/src/cli.ts scrape "https://www.diy.com/ideas-advice/how-to-bleed-a-radiator"
`);
}
