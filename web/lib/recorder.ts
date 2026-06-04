"use client";

// Browser audio recording via the MediaRecorder API. This is the web
// equivalent of the native app's expo-av recorder — same idea, different
// platform API. Works in installed PWAs over HTTPS (Vercel) after a user tap.

export class Recorder {
  private mediaRecorder: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private chunks: Blob[] = [];

  get isRecording(): boolean {
    return this.mediaRecorder?.state === "recording";
  }

  /** Request mic permission and start recording. Throws if denied/unsupported. */
  async start(): Promise<void> {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      throw new Error("Microphone is not available in this browser.");
    }
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    this.chunks = [];

    // Let the browser pick its best supported container (Safari: mp4/aac,
    // Chrome/Firefox: webm/opus). Whisper accepts all of these.
    this.mediaRecorder = new MediaRecorder(this.stream);
    this.mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) this.chunks.push(e.data);
    };
    this.mediaRecorder.start();
  }

  /** Stop recording and resolve the captured audio as a Blob. */
  stop(): Promise<Blob> {
    return new Promise((resolve, reject) => {
      const mr = this.mediaRecorder;
      if (!mr) {
        reject(new Error("No active recording."));
        return;
      }
      mr.onstop = () => {
        const type = mr.mimeType || "audio/webm";
        const blob = new Blob(this.chunks, { type });
        this.cleanup();
        resolve(blob);
      };
      mr.stop();
    });
  }

  private cleanup() {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.mediaRecorder = null;
  }
}

/** Pick a sensible filename extension for the recorded blob's mime type. */
export function filenameForBlob(blob: Blob): string {
  if (blob.type.includes("mp4")) return "recording.mp4";
  if (blob.type.includes("ogg")) return "recording.ogg";
  if (blob.type.includes("wav")) return "recording.wav";
  return "recording.webm";
}
