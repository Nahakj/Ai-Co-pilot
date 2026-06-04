// Supabase Edge Function: extract-tasks
// Takes a voice transcript + the user's list catalog and uses Claude to return
// structured, routed to-do items. Runs on Deno; the Anthropic key is a
// server-side secret (supabase secrets set ANTHROPIC_API_KEY=...).

import Anthropic from "npm:@anthropic-ai/sdk@^0.70.0";

interface ListCatalogEntry {
  name: string;
  subsections: string[];
}

interface ExtractRequest {
  transcript: string;
  catalog: ListCatalogEntry[];
  today: string; // YYYY-MM-DD, in the user's timezone
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

// Stable instructions live in the system prompt so they can be prompt-cached.
// Per-request volatile data (catalog, today's date, transcript) goes in the
// user turn — putting it in the system prompt would bust the cache every call.
//
// Note: prompt caching only activates once this prefix clears the model's
// minimum cacheable size (~4096 tokens on Opus 4.8). It's wired up correctly
// here and will start paying off as the instructions/few-shots grow.
const SYSTEM_PROMPT = `You convert a person's spoken brain-dump into a clean, actionable to-do list.

For each distinct task in the transcript, output one item with:
- title: a short imperative task ("Call the plumber"), not a transcription of filler words.
- list: which top-level list it belongs in. Choose from the provided catalog. If nothing fits, use the closest match — prefer "Personal".
- subsection: if the chosen list has subsections, pick the best one; otherwise null.
- due_date: an ISO date (YYYY-MM-DD) if the person mentioned or implied a deadline, resolved relative to today's date provided in the request. Otherwise null. Interpret things like "Friday", "tomorrow", "next week", "by the 15th".
- priority: "high", "medium", or "low". Infer from urgency and language ("ASAP", "urgent", a tight deadline => high). Default to "medium".

Rules:
- Split compound sentences into separate tasks.
- Ignore chit-chat that isn't a task.
- Never invent tasks that weren't said.
- Only use list and subsection names that appear in the catalog.`;

const RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    tasks: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: { type: "string" },
          list: { type: "string" },
          subsection: { type: ["string", "null"] },
          due_date: { type: ["string", "null"], format: "date" },
          priority: { type: "string", enum: ["low", "medium", "high"] },
        },
        required: ["title", "list", "subsection", "due_date", "priority"],
        additionalProperties: false,
      },
    },
  },
  required: ["tasks"],
  additionalProperties: false,
} as const;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { transcript, catalog, today }: ExtractRequest = await req.json();

    if (!transcript?.trim()) {
      return json({ tasks: [] });
    }

    const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!apiKey) {
      return json({ error: "Server missing ANTHROPIC_API_KEY" }, 500);
    }

    const client = new Anthropic({ apiKey });

    const catalogText = catalog
      .map((l) =>
        l.subsections.length
          ? `- ${l.name} (subsections: ${l.subsections.join(", ")})`
          : `- ${l.name}`,
      )
      .join("\n");

    const response = await client.messages.create({
      model: "claude-opus-4-8",
      max_tokens: 4000,
      // Keep latency/cost low — extraction is mechanical, not deep reasoning.
      output_config: {
        effort: "low",
        format: { type: "json_schema", schema: RESPONSE_SCHEMA },
      },
      system: [
        {
          type: "text",
          text: SYSTEM_PROMPT,
          cache_control: { type: "ephemeral" },
        },
      ],
      messages: [
        {
          role: "user",
          content:
            `Today's date is ${today}.\n\n` +
            `Available lists:\n${catalogText}\n\n` +
            `Transcript:\n"""${transcript}"""`,
        },
      ],
    });

    // output_config.format guarantees the first text block is valid JSON.
    const textBlock = response.content.find((b) => b.type === "text");
    const parsed = JSON.parse(textBlock?.text ?? '{"tasks":[]}');

    return json({ tasks: parsed.tasks ?? [] });
  } catch (err) {
    console.error("extract-tasks error:", err);
    return json({ error: String(err) }, 500);
  }
});

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
