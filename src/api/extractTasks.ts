import { supabase } from "@/lib/supabase";
import type { ExtractedTask, ListCatalogEntry } from "@/types";

/**
 * Send a transcript + the user's list catalog to the /extract-tasks Edge
 * Function (which proxies Claude) and get back structured, routed tasks.
 *
 * We pass `today` so Claude can resolve relative dates ("Friday", "tomorrow")
 * in the user's own timezone.
 */
export async function extractTasks(
  transcript: string,
  catalog: ListCatalogEntry[],
): Promise<ExtractedTask[]> {
  const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD

  const { data, error } = await supabase.functions.invoke<{
    tasks: ExtractedTask[];
  }>("extract-tasks", {
    body: { transcript, catalog, today },
  });

  if (error) {
    throw new Error(`Task extraction failed: ${error.message}`);
  }
  return data?.tasks ?? [];
}
