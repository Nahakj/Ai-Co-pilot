import { supabase } from "@/lib/supabase";

/**
 * Send a recorded audio file to the /transcribe Edge Function (which proxies
 * Whisper) and get back the transcript text. The OpenAI key lives server-side.
 */
export async function transcribeAudio(fileUri: string): Promise<string> {
  const form = new FormData();
  // React Native's FormData accepts this {uri, name, type} shape for files.
  form.append("file", {
    uri: fileUri,
    name: "recording.m4a",
    type: "audio/m4a",
  } as unknown as Blob);

  const { data, error } = await supabase.functions.invoke<{
    transcript: string;
  }>("transcribe", {
    body: form,
  });

  if (error) {
    throw new Error(`Transcription failed: ${error.message}`);
  }
  if (!data?.transcript) {
    throw new Error("Transcription returned no text.");
  }
  return data.transcript;
}
