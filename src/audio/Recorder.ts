/**
 * Multi-strategy microphone recorder.
 * Prefers AudioWorkletNode for raw PCM capture (zero codec latency, exact sample count)
 * and gracefully falls back to MediaRecorder if AudioWorklet is unavailable.
 */
export class VocalRecorder {
  private ctx: AudioContext | null = null;
  private workletNode: AudioWorkletNode | null = null;
  private workletLoaded = false;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private pcmChunks: Float32Array[] = [];
  private isRecording = false;
  private mode: 'worklet' | 'mediarecorder' = 'worklet';

  private mediaRecorder: MediaRecorder | null = null;
  private encodedChunks: Blob[] = [];

  public async attachStream(ctx: AudioContext, stream: MediaStream): Promise<'worklet' | 'mediarecorder'> {
    this.detach();
    this.ctx = ctx;
    this.sourceNode = ctx.createMediaStreamSource(stream);

    if (ctx.audioWorklet) {
      try {
        if (!this.workletLoaded) {
          const workletUrl = `${import.meta.env.BASE_URL}audio-worklet-recorder.js`;
          await ctx.audioWorklet.addModule(workletUrl);
          this.workletLoaded = true;
        }
        this.workletNode = new AudioWorkletNode(ctx, 'vox-recorder-processor');
        this.workletNode.port.onmessage = (event: MessageEvent<Float32Array>) => {
          if (this.isRecording && event.data) {
            this.pcmChunks.push(event.data);
          }
        };
        this.sourceNode.connect(this.workletNode);
        this.mode = 'worklet';
        return 'worklet';
      } catch {
        // Fall through to MediaRecorder fallback
      }
    }

    this.mode = 'mediarecorder';
    this.setupMediaRecorder(stream);
    return 'mediarecorder';
  }

  private setupMediaRecorder(stream: MediaStream): void {
    const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', ''];
    let mimeType = '';
    for (const c of candidates) {
      if (!c || MediaRecorder.isTypeSupported(c)) {
        mimeType = c;
        break;
      }
    }
    this.mediaRecorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    this.mediaRecorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        this.encodedChunks.push(ev.data);
      }
    };
  }

  public start(): void {
    this.pcmChunks = [];
    this.encodedChunks = [];
    this.isRecording = true;

    if (this.mode === 'worklet' && this.workletNode) {
      this.workletNode.port.postMessage({ recording: true });
    } else if (this.mediaRecorder && this.mediaRecorder.state === 'inactive') {
      this.mediaRecorder.start(100);
    }
  }

  public async stop(): Promise<{ samples: Float32Array; sampleRate: number }> {
    this.isRecording = false;
    const sampleRate = this.ctx?.sampleRate ?? 44100;

    if (this.mode === 'worklet' && this.workletNode) {
      this.workletNode.port.postMessage({ recording: false });
      // Allow the final audio quantum message to flush
      await new Promise((r) => window.setTimeout(r, 40));
      const total = this.pcmChunks.reduce((acc, c) => acc + c.length, 0);
      const merged = new Float32Array(total);
      let offset = 0;
      for (const chunk of this.pcmChunks) {
        merged.set(chunk, offset);
        offset += chunk.length;
      }
      this.pcmChunks = [];
      return { samples: merged, sampleRate };
    }

    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive' && this.ctx) {
      const ctx = this.ctx;
      const blob = await new Promise<Blob>((resolve) => {
        const mr = this.mediaRecorder!;
        mr.onstop = () => {
          resolve(new Blob(this.encodedChunks, { type: mr.mimeType || 'audio/webm' }));
        };
        mr.stop();
      });
      const arrayBuffer = await blob.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arrayBuffer);
      const samples = new Float32Array(decoded.length);
      samples.set(decoded.getChannelData(0));
      this.encodedChunks = [];
      return { samples, sampleRate: decoded.sampleRate };
    }

    return { samples: new Float32Array(0), sampleRate };
  }

  public get captureMode(): 'worklet' | 'mediarecorder' {
    return this.mode;
  }

  public detach(): void {
    this.isRecording = false;
    try {
      this.workletNode?.port.postMessage({ recording: false });
      this.workletNode?.disconnect();
      this.sourceNode?.disconnect();
    } catch {
      // Ignore disconnect errors
    }
    this.workletNode = null;
    this.sourceNode = null;
    this.mediaRecorder = null;
    this.pcmChunks = [];
    this.encodedChunks = [];
  }
}
