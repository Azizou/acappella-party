/**
 * AudioWorkletProcessor that captures raw mono PCM Float32 frames from the
 * microphone and posts them to the main thread for sample-accurate overdubbing.
 */
class VoxRecorderProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._recording = false;
    this.port.onmessage = (event) => {
      if (event.data && typeof event.data.recording === 'boolean') {
        this._recording = event.data.recording;
      }
    };
  }

  process(inputs) {
    if (!this._recording) return true;
    const input = inputs[0];
    if (input && input.length > 0) {
      const channelData = input[0];
      if (channelData && channelData.length > 0) {
        // Copy buffer before posting so the underlying audio thread buffer can be reused
        const copy = new Float32Array(channelData.length);
        copy.set(channelData);
        this.port.postMessage(copy, [copy.buffer]);
      }
    }
    return true;
  }
}

registerProcessor('vox-recorder-processor', VoxRecorderProcessor);
