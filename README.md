# audiobus-output-808

Physically-informed **Roland TR-808 Rhythm Composer** WebAudio `AudioWorklet` DSP, standalone `<tr-808>` Web Component, and HarmonEASY / AudioBus output.

## DSP & Circuit Modeling
Grounded in the **Roland TR-808 Service Notes (VG3116-140)** and CCRMA papers by **Kurt James Werner, Jonathan S. Abel, and Julius O. Smith III** (*DAFx-14* Bass Drum, *ICMC/SMC-14* Cymbal & Swing-Type VCA, *AES 2014* Cowbell):

- **All 16 TR-808 Voices**: BD, SD, LT, MT, HT, LC, MC, HC, RS, CL, CP, MA, CB, CY, OH, CH
- **Zero-Delay Feedback TPT-SVF Bridged-T Resonators**: Unconditionally stable under audio-rate pitch modulation with continuous retrigger state
- **Bass Drum (DAFx-14)**: Pulse shaper `H_ps(s)`, asymmetric diode clamping, Q43 ~6 ms pitch-sigh into 56 Hz (`C41 = C42 = 15 nF`), VR6 decay Q control, VR5 Tone LPF
- **6-Oscillator Hex Schmitt Trigger Bank (HD14584)**: Free-running PolyBLEP square waves at 800, 540, 522.7, 369.6, 304.4, and 205.3 Hz
- **Asymmetric Swing-Type VCAs** & **Hardware Q23 Open→Closed Hi-Hat Choke**
- **Common Trigger Bus**: 1 ms pulse scaled from +4 V (normal) to +14 V (accented)
- **Sample-Accurate Scheduling**: `offsetFrames` trigger queue inside the AudioWorklet

## Standalone Web Component Usage
```html
<script type="module">
  import "audiobus-output-808/element"
</script>

<tr-808 preset="planet-rock" bpm="127"></tr-808>
```

## Development
```bash
pnpm install
pnpm dev         # Launch interactive demo & Voice Lab
pnpm type-check  # TypeScript check
pnpm test        # Vitest DSP suite
pnpm build       # Build GitHub Pages site to site/
```
