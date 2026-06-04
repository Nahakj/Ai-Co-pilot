import { Audio } from "expo-av";

/**
 * Thin wrapper around expo-av recording so the UI doesn't deal with the
 * stateful Audio API directly. One recording at a time.
 */
export class Recorder {
  private recording: Audio.Recording | null = null;

  /** Request mic permission and start recording. Throws if denied. */
  async start(): Promise<void> {
    const { granted } = await Audio.requestPermissionsAsync();
    if (!granted) {
      throw new Error("Microphone permission denied.");
    }

    await Audio.setAudioModeAsync({
      allowsRecordingIOS: true,
      playsInSilentModeIOS: true,
    });

    const { recording } = await Audio.Recording.createAsync(
      Audio.RecordingOptionsPresets.HIGH_QUALITY,
    );
    this.recording = recording;
  }

  /**
   * Stop recording and return the local file URI of the captured audio.
   * Caller is responsible for uploading it to /transcribe.
   */
  async stop(): Promise<string> {
    if (!this.recording) {
      throw new Error("No active recording.");
    }
    await this.recording.stopAndUnloadAsync();
    await Audio.setAudioModeAsync({ allowsRecordingIOS: false });

    const uri = this.recording.getURI();
    this.recording = null;
    if (!uri) {
      throw new Error("Recording produced no file.");
    }
    return uri;
  }

  get isRecording(): boolean {
    return this.recording !== null;
  }
}
