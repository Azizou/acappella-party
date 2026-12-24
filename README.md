# VoxJam — A Cappella Party Studio

A mobile-first, offline-capable Progressive Web App (PWA) built with **React**, **TypeScript**, **Tailwind CSS**, **Zustand**, **Vite**, and the **Web Audio API**. Gather around one device (or pass it down the couch) to record, layer, harmonize, and export a cappella tracks in real time.

**Live App:** [https://azizou.github.io/acappella-party/](https://azizou.github.io/acappella-party/)

## Quick Start

```bash
npm install
npm run dev      # Start local dev server
npm test         # Run Vitest unit tests
npm run build    # Type-check & build production PWA bundle
npm run preview  # Preview the production build locally
```

## Architecture

```
src/
├── audio/                # Headless Web Audio API engine (decoupled from React)
│   ├── AudioEngine.ts    # Singleton managing AudioContext, master limiter, reverb, mic, playback
│   ├── Scheduler.ts      # Chris Wilson lookahead scheduler & procedural metronome clicks
│   ├── Recorder.ts       # AudioWorkletNode raw PCM capture (with MediaRecorder fallback)
│   ├── PitchDetector.ts  # YIN-inspired monophonic pitch detection + parabolic interpolation
│   ├── ReferenceTone.ts  # Starting pitch & chord tone pad generator
│   ├── TrackGraph.ts     # Per-track 3-band EQ, compression, pan, reverb send + procedural IR
│   ├── MixdownExporter.ts# OfflineAudioContext mixdown renderer → 16-bit PCM WAV
│   ├── DemoGenerator.ts  # Synthesized vocal-like chord/bass/beatbox demo jam generator
│   └── Calibration.ts    # Clap-test round-trip latency estimator
├── components/
│   ├── lobby/            # Home / Lobby screen (New Jam, Load Demo, Saved Jams, PWA Install)
│   ├── setup/            # Party Setup (BPM, Key/Scale, Loop Bars, Queue, Latency Wizard)
│   ├── studio/           # Transport bar, Pitch Tuner, Canvas Visualizer, Track Lanes, FX Rack
│   ├── export/           # Mixdown replay, waveform preview, WAV download & Web Share API
│   └── common/           # Headphone safety warning modal & PWA install banner
├── store/                # Separate Zustand stores (audio, session, tracks, party) + IndexedDB (idb)
├── hooks/                # usePWAInstall, useWakeLock
├── utils/                # Pure pitch math, WAV encoder, scheduler math, waveform peaks, prompts
├── types/                # Shared TypeScript interfaces
└── tests/                # Vitest suites (pitchMath, wavEncoder, schedulerMath)
```

## Key Features

- **Sample-Accurate Loop Clock**: Lookahead scheduler using `AudioContext.currentTime` for drift-free beats, count-ins, and loop-quantized overdubs (60–180 BPM; 4/4, 3/4, 6/8; 2, 4, 8, or 16 bars).
- **Multi-Track Overdubbing & Sync**: Captures clean vocal PCM via `AudioWorkletNode` (with `MediaRecorder` fallback) and includes a **Clap-Test Latency Calibration** wizard.
- **Real-Time Pitch Tuner & Harmony Guide**: Live YIN pitch detection with cents offset gauge, key/scale membership indicator, and a Reference Pitch / Chord Pad.
- **Per-Track Vocal FX & Master Bus**: 3-band EQ, compressor, stereo pan, shared procedural convolution reverb (zero external audio files), plus a brick-wall master limiter.
- **Party Mode**: Pass-the-phone singer queue with color-coded roles (`Lead`, `Harmony`, `Bass`, `Beatbox`, `Tenor`, `Alto`, `FX`) and randomized creative challenge prompts.
- **Instant Demo Jam**: Synthesized 4-lane a cappella demo so anyone can test mixing, FX, and WAV export without recording first.
- **Offline Persistence**: Auto-saves sessions and PCM audio buffers locally in IndexedDB via `idb`. Service Worker caches all static assets for offline play.
- **Mobile Polish**: Screen Wake Lock API during jams, headphone feedback warning, tab visibility safety, and `>= 44px` touch targets.

## License

MIT
