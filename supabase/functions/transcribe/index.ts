// Supabase Edge Function: transcribe
// Proxies an uploaded audio file to OpenAI Whisper and returns the transcript.
// The OpenAI key is a server-side secret (supabase secrets set OPENAI_API_KEY=...).

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const apiKey = Deno.env.get("OPENAI_API_KEY");
    if (!apiKey) {
      return json({ error: "Server missing OPENAI_API_KEY" }, 500);
    }

    // The app sends multipart/form-data with a "file" field (the recording).
    const incoming = await req.formData();
    const file = incoming.get("file");
    if (!(file instanceof File)) {
      return json({ error: "No audio file provided." }, 400);
    }

    const whisperForm = new FormData();
    whisperForm.append("file", file, file.name || "recording.m4a");
    whisperForm.append("model", "whisper-1");
    whisperForm.append("response_format", "json");

    const res = await fetch("https://api.openai.com/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body: whisperForm,
    });

    if (!res.ok) {
      const detail = await res.text();
      console.error("Whisper error:", res.status, detail);
      return json({ error: "Transcription provider error." }, 502);
    }

    const data = await res.json();
    return json({ transcript: data.text ?? "" });
  } catch (err) {
    console.error("transcribe error:", err);
    return json({ error: String(err) }, 500);
  }
});

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
