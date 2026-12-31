# audiobus-output-808

A Roland TR-808 for the browser: a synthesised `AudioWorklet` engine, a `<tr-808>` web component, and the TR-808 Output used by HarmonEASY / AudioBus.

## Sound

Every voice is modelled on the original circuit's topology and then calibrated against recordings of a real machine, taken at up to five positions of each knob. No samples are played or shipped. [docs/CALIBRATION.md](docs/CALIBRATION.md) lists the measurements, the remaining error per voice and what is not modelled.

## Web component

```html
<script type="module">
  import "audiobus-output-808/element"
</script>

<tr-808 preset="planet-rock" kit="factory" bpm="127"></tr-808>
```

- `kit` / `loadKit(id)` picks a **sound** (`TR808_KIT_LIST`); it never touches the pattern.
- `preset` / `loadPreset(id, applySound = true)` picks a **groove** (`TR808_PRESET_LIST`) and, by default, the kit it was written for.
- Each instrument also has its own sound menu (`TR808_VOICE_PRESETS`).
- `configure({ instability: 0.5 })`, or the **Unstable** switch and slider, makes hits vary and lets quick repeats change timbre, hats most of all. It is off by default, and kits leave it alone.
- `hide-sequencer` leaves only the instrument panel.

## Development
```bash
pnpm install
pnpm dev         # Launch interactive demo & Voice Lab
pnpm type-check  # TypeScript check
pnpm test        # Vitest DSP suite
pnpm build       # Build GitHub Pages site to site/
```
