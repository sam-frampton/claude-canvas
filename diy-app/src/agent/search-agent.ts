/**
 * Agentic Search
 *
 * An AI agent that:
 * 1. Takes a natural language query (or image diagnosis result)
 * 2. Decomposes it into search intents
 * 3. Runs multiple searches with reformulated queries
 * 4. Evaluates results and decides if more searching is needed
 * 5. Synthesizes a final answer with sources
 *
 * Uses Claude as the reasoning engine, SQLite as the knowledge base.
 */

import { Database } from "bun:sqlite";
import { search, type SearchResult, type SearchOptions } from "../db/search";

// ── Types ──

export interface AgentQuery {
  text: string;
  imageContext?: string; // AI diagnosis output from photo
  category?: string;
}

export interface AgentResponse {
  answer: string;
  sources: AgentSource[];
  searchLog: SearchStep[];
  confidence: "high" | "medium" | "low";
}

export interface AgentSource {
  title: string;
  type: string;
  url?: string;
  relevantExcerpt: string;
}

export interface SearchStep {
  query: string;
  intent: string;
  resultsFound: number;
}

interface SearchPlan {
  queries: { query: string; intent: string; options?: SearchOptions }[];
  reasoning: string;
}

interface EvalResult {
  sufficient: boolean;
  missingInfo: string[];
  additionalQueries: { query: string; intent: string }[];
}

// ── Agent ──

const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;

async function callClaude(
  systemPrompt: string,
  userPrompt: string
): Promise<string> {
  if (!ANTHROPIC_API_KEY) {
    // Fallback: rule-based when no API key
    return "";
  }

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 1024,
      system: systemPrompt,
      messages: [{ role: "user", content: userPrompt }],
    }),
  });

  const data = (await response.json()) as any;
  return data.content?.[0]?.text ?? "";
}

/**
 * Step 1: Decompose the user's query into search intents
 */
async function planSearches(query: AgentQuery): Promise<SearchPlan> {
  const prompt = `You are a DIY home repair search planner. Given a user's question, generate 2-4 search queries to find relevant guides, manuals, and troubleshooting content.

User query: "${query.text}"
${query.imageContext ? `Image diagnosis: ${query.imageContext}` : ""}
${query.category ? `Category: ${query.category}` : ""}

Respond in JSON only:
{
  "reasoning": "brief explanation of search strategy",
  "queries": [
    {"query": "search terms", "intent": "what this search aims to find"}
  ]
}`;

  const result = await callClaude(
    "You are a search query planner. Output valid JSON only, no markdown.",
    prompt
  );

  if (result) {
    try {
      return JSON.parse(result);
    } catch {
      // Fall through to rule-based
    }
  }

  // Rule-based fallback
  return ruleBasedPlan(query);
}

function ruleBasedPlan(query: AgentQuery): SearchPlan {
  const text = query.text.toLowerCase();
  const queries: SearchPlan["queries"] = [];

  // Primary: direct search
  queries.push({
    query: query.text,
    intent: "Direct match for user query",
  });

  // Extract key nouns for broader search
  const keywords = text
    .replace(/how (do i|to|can i)|what is|why is|fix|replace|change|install/g, "")
    .trim();
  if (keywords && keywords !== text) {
    queries.push({
      query: keywords,
      intent: "Keyword-focused search",
    });
  }

  // If image context provided, search for the identified item
  if (query.imageContext) {
    queries.push({
      query: query.imageContext,
      intent: "Search based on image identification",
    });
  }

  // Add troubleshooting-specific search if it's a problem
  if (/not working|broken|leak|stuck|won't|doesn't|problem|issue/.test(text)) {
    queries.push({
      query: keywords || query.text,
      intent: "Troubleshooting search",
      options: { chunkTypes: ["troubleshooting", "steps"] },
    });
  }

  return {
    reasoning: "Rule-based query decomposition",
    queries,
  };
}

/**
 * Step 2: Execute searches and collect results
 */
function executeSearches(
  db: Database,
  plan: SearchPlan
): { results: SearchResult[]; log: SearchStep[] } {
  const allResults: SearchResult[] = [];
  const seenIds = new Set<string>();
  const log: SearchStep[] = [];

  for (const q of plan.queries) {
    const results = search(db, q.query, {
      ...q.options,
      includeSteps: true,
      limit: 5,
    });

    log.push({
      query: q.query,
      intent: q.intent,
      resultsFound: results.length,
    });

    for (const r of results) {
      const key = `${r.source_type}-${r.id}`;
      if (!seenIds.has(key)) {
        seenIds.add(key);
        allResults.push(r);
      }
    }
  }

  return { results: allResults, log };
}

/**
 * Step 3: Evaluate if we have enough info — run more searches if not
 */
async function evaluateResults(
  query: AgentQuery,
  results: SearchResult[]
): Promise<EvalResult> {
  if (results.length === 0) {
    return {
      sufficient: false,
      missingInfo: ["No results found"],
      additionalQueries: [],
    };
  }

  // With API: ask Claude to evaluate
  if (ANTHROPIC_API_KEY) {
    const resultSummary = results
      .slice(0, 5)
      .map((r) => `- [${r.source_type}] ${r.title} (relevance: ${r.relevance})`)
      .join("\n");

    const prompt = `User asked: "${query.text}"

We found these results:
${resultSummary}

Is this sufficient to answer the user's question? What info might be missing?

Respond in JSON:
{
  "sufficient": true/false,
  "missingInfo": ["list of missing info"],
  "additionalQueries": [{"query": "...", "intent": "..."}]
}`;

    const result = await callClaude(
      "You evaluate search results. Output valid JSON only.",
      prompt
    );

    if (result) {
      try {
        return JSON.parse(result);
      } catch {
        // Fall through
      }
    }
  }

  // Rule-based: if top result has good relevance, we're good
  const topRelevance = results[0]?.relevance ?? 0;
  return {
    sufficient: topRelevance >= 3 && results.length >= 1,
    missingInfo: topRelevance < 3 ? ["Low relevance matches"] : [],
    additionalQueries: [],
  };
}

/**
 * Step 4: Synthesize final answer from all gathered results
 */
async function synthesize(
  query: AgentQuery,
  results: SearchResult[]
): Promise<{ answer: string; confidence: "high" | "medium" | "low" }> {
  if (results.length === 0) {
    return {
      answer:
        "I couldn't find any guides or content matching your query. Try describing the problem differently, or take a photo for AI diagnosis.",
      confidence: "low",
    };
  }

  // Build context from results
  const context = results
    .slice(0, 5)
    .map((r) => {
      let text = `## ${r.title} [${r.source_type}]\n`;
      if (r.difficulty) text += `Difficulty: ${r.difficulty} | Time: ${r.time_estimate}\n`;
      if (r.safety_warnings?.length) {
        text += `⚠️ Safety: ${r.safety_warnings.join("; ")}\n`;
      }
      if (r.tools_required?.length) {
        text += `Tools: ${r.tools_required.join(", ")}\n`;
      }
      if (r.steps?.length) {
        text += `Steps:\n${r.steps.map((s) => `${s.order}. ${s.instruction}${s.tip ? ` (Tip: ${s.tip})` : ""}${s.warning ? ` ⚠️ ${s.warning}` : ""}`).join("\n")}\n`;
      }
      if (r.matched_chunks?.length) {
        text += `Relevant content:\n${r.matched_chunks.map((c) => `[${c.chunk_type}] ${c.text}`).join("\n")}\n`;
      }
      return text;
    })
    .join("\n---\n");

  if (ANTHROPIC_API_KEY) {
    const prompt = `User asked: "${query.text}"
${query.imageContext ? `They uploaded a photo. AI identified it as: ${query.imageContext}` : ""}

Here's what we found in our knowledge base:

${context}

Give a clear, practical answer. Include:
1. What it is (if identification was needed)
2. Step-by-step instructions (if it's a how-to)
3. Safety warnings
4. What parts/tools they need
5. When to call a professional

Be concise and practical. UK-focused.`;

    const answer = await callClaude(
      "You are a helpful DIY home repair assistant. Give practical, safe advice based on the provided knowledge base content. Be concise.",
      prompt
    );

    if (answer) {
      return { answer, confidence: "high" };
    }
  }

  // Rule-based synthesis (no API)
  const top = results[0];
  let answer = `**${top.title}**\n`;
  if (top.difficulty) answer += `Difficulty: ${top.difficulty} | Time: ${top.time_estimate}\n\n`;

  if (top.safety_warnings?.length) {
    answer += `**Safety:**\n${top.safety_warnings.map((w) => `- ⚠️ ${w}`).join("\n")}\n\n`;
  }

  if (top.tools_required?.length) {
    answer += `**Tools needed:** ${top.tools_required.join(", ")}\n\n`;
  }

  if (top.steps?.length) {
    answer += `**Steps:**\n${top.steps.map((s) => `${s.order}. ${s.instruction}${s.tip ? `\n   💡 ${s.tip}` : ""}${s.warning ? `\n   ⚠️ ${s.warning}` : ""}`).join("\n")}\n`;
  }

  if (top.matched_chunks?.length) {
    answer += `\n**From our knowledge base:**\n${top.matched_chunks.map((c) => `> ${c.text.slice(0, 200)}...`).join("\n")}\n`;
  }

  const confidence = top.relevance >= 5 ? "high" : top.relevance >= 3 ? "medium" : "low";

  return { answer, confidence };
}

// ── Main Agent Entry Point ──

export async function agentSearch(
  db: Database,
  query: AgentQuery,
  maxIterations = 2
): Promise<AgentResponse> {
  const allSearchLog: SearchStep[] = [];
  let allResults: SearchResult[] = [];

  // Step 1: Plan initial searches
  const plan = await planSearches(query);

  // Step 2: Execute initial searches
  const { results, log } = executeSearches(db, plan);
  allResults = results;
  allSearchLog.push(...log);

  // Step 3: Evaluate and iterate if needed
  for (let i = 0; i < maxIterations; i++) {
    const evaluation = await evaluateResults(query, allResults);

    if (evaluation.sufficient || evaluation.additionalQueries.length === 0) {
      break;
    }

    // Run additional searches
    const additionalPlan: SearchPlan = {
      reasoning: `Iteration ${i + 1}: ${evaluation.missingInfo.join(", ")}`,
      queries: evaluation.additionalQueries,
    };

    const additional = executeSearches(db, additionalPlan);
    allSearchLog.push(...additional.log);

    // Merge results, dedup
    const seenIds = new Set(allResults.map((r) => `${r.source_type}-${r.id}`));
    for (const r of additional.results) {
      const key = `${r.source_type}-${r.id}`;
      if (!seenIds.has(key)) {
        seenIds.add(key);
        allResults.push(r);
      }
    }
  }

  // Step 4: Synthesize answer
  const { answer, confidence } = await synthesize(query, allResults);

  // Build sources
  const sources: AgentSource[] = allResults.slice(0, 5).map((r) => ({
    title: r.title,
    type: r.source_type,
    url: r.url ?? undefined,
    relevantExcerpt:
      r.matched_chunks?.[0]?.text?.slice(0, 150) ??
      r.steps?.[0]?.instruction?.slice(0, 150) ??
      "",
  }));

  return {
    answer,
    sources,
    searchLog: allSearchLog,
    confidence,
  };
}
