import {
	EVENT_TR808_CONFIG,
	EVENT_TR808_TRIGGER,
	TR808Engine,
	type TR808TriggerDetail
} from "./tr-808-engine.ts"
import {
	createDefaultTR808Settings,
	TR808_PARAMETERS,
	TR808_VOICES,
	type TR808ParameterKey,
	type TR808Settings,
	type TR808VoiceId
} from "./parameters.ts"
import {
	TR808_PRESETS,
	TR808_PRESET_LIST,
	type StepState,
	type TR808Preset
} from "./presets.ts"

interface ChannelStripDef {
	readonly title: string
	readonly voices: readonly TR808VoiceId[]
	readonly params: readonly { key: TR808ParameterKey; label: string }[]
}

const CHANNEL_STRIPS: readonly ChannelStripDef[] = [
	{
		title: "Bass Drum",
		voices: ["bd"],
		params: [
			{ key: "bdLevel", label: "Level" },
			{ key: "bdTone", label: "Tone" },
			{ key: "bdDecay", label: "Decay" },
			{ key: "bdTuning", label: "Tune" }
		]
	},
	{
		title: "Snare Drum",
		voices: ["sd"],
		params: [
			{ key: "sdLevel", label: "Level" },
			{ key: "sdTone", label: "Tone" },
			{ key: "sdSnappy", label: "Snappy" }
		]
	},
	{
		title: "Low Tom / Conga",
		voices: ["lt", "lc"],
		params: [
			{ key: "ltLevel", label: "Level" },
			{ key: "ltTuning", label: "Tuning" }
		]
	},
	{
		title: "Mid Tom / Conga",
		voices: ["mt", "mc"],
		params: [
			{ key: "mtLevel", label: "Level" },
			{ key: "mtTuning", label: "Tuning" }
		]
	},
	{
		title: "Hi Tom / Conga",
		voices: ["ht", "hc"],
		params: [
			{ key: "htLevel", label: "Level" },
			{ key: "htTuning", label: "Tuning" }
		]
	},
	{
		title: "Rim / Claves",
		voices: ["rs", "cl"],
		params: [
			{ key: "rsLevel", label: "RS Lvl" },
			{ key: "clLevel", label: "CL Lvl" }
		]
	},
	{
		title: "Clap / Maracas",
		voices: ["cp", "ma"],
		params: [
			{ key: "cpLevel", label: "CP Lvl" },
			{ key: "cpReverb", label: "Reverb" },
			{ key: "maLevel", label: "MA Lvl" }
		]
	},
	{
		title: "Cowbell",
		voices: ["cb"],
		params: [
			{ key: "cbLevel", label: "Level" },
			{ key: "cbDecay", label: "Decay" }
		]
	},
	{
		title: "Cymbal",
		voices: ["cy"],
		params: [
			{ key: "cyLevel", label: "Level" },
			{ key: "cyTone", label: "Tone" },
			{ key: "cyDecay", label: "Decay" }
		]
	},
	{
		title: "Open Hi-Hat",
		voices: ["oh"],
		params: [
			{ key: "ohLevel", label: "Level" },
			{ key: "ohDecay", label: "Decay" }
		]
	},
	{
		title: "Closed Hi-Hat",
		voices: ["ch"],
		params: [{ key: "chLevel", label: "Level" }]
	}
]

const KEY_TO_VOICE: Record<string, TR808VoiceId> = {
	Digit1: "bd",
	Digit2: "sd",
	Digit3: "lt",
	Digit4: "mt",
	Digit5: "ht",
	Digit6: "rs",
	Digit7: "cp",
	Digit8: "cb",
	KeyQ: "lc",
	KeyW: "mc",
	KeyE: "hc",
	KeyR: "cl",
	KeyT: "ma",
	KeyY: "cy",
	KeyU: "oh",
	KeyI: "ch"
}

const STYLES = `
:host {
	display: block;
	container-type: inline-size;
	width: 100%;
	color: #ece8dc;
	font: 11px/1.3 "Inter", system-ui, -apple-system, sans-serif;
	color-scheme: dark;
	user-select: none;
}
* { box-sizing: border-box; }
.chassis {
	background:
		repeating-linear-gradient(0deg, rgba(255,255,255,0.014) 0 1px, transparent 1px 3px),
		linear-gradient(180deg, #25272b 0%, #17191c 100%);
	border: 1px solid #3f434a;
	border-bottom: 7px solid #0e0f11;
	border-radius: 12px;
	padding: 16px 18px 18px;
	box-shadow: inset 0 1px 0 rgba(255,255,255,0.09), 0 12px 32px rgba(0,0,0,0.52);
}
header {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: space-between;
	gap: 12px;
	padding-bottom: 12px;
	border-bottom: 4px solid #d94126;
	position: relative;
}
header::after {
	content: "";
	position: absolute;
	left: 0;
	right: 0;
	bottom: -7px;
	height: 2px;
	background: linear-gradient(90deg, #d94126 0 25%, #e37625 25% 50%, #e6b830 50% 75%, #e8e3d5 75% 100%);
}
.brand {
	display: flex;
	align-items: center;
	gap: 14px;
}
.brand-text {
	display: flex;
	flex-direction: column;
	gap: 2px;
}
.brand-title {
	display: flex;
	align-items: baseline;
	gap: 9px;
}
.brand h2 {
	margin: 0;
	font-size: 28px;
	font-weight: 900;
	letter-spacing: -0.05em;
	color: #e37625;
	text-shadow: 0 1px 0 rgba(0,0,0,0.6);
}
.brand .badge {
	font-size: 10px;
	font-weight: 800;
	letter-spacing: 0.16em;
	text-transform: uppercase;
	color: #f0ebe0;
}
.brand .sub {
	font-size: 9px;
	letter-spacing: 0.09em;
	text-transform: uppercase;
	color: #9e998c;
}
.scope-wrap {
	background: #0d1012;
	border: 1px solid #383c42;
	border-radius: 6px;
	padding: 2px;
	box-shadow: inset 0 1px 6px rgba(0,0,0,0.8);
}
.scope {
	display: block;
	width: 148px;
	height: 36px;
	border-radius: 4px;
}
.master-bar {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 12px;
}
.master-control {
	display: flex;
	flex-direction: column;
	gap: 3px;
	min-width: 76px;
}
.master-control span {
	font-size: 9px;
	font-weight: 700;
	text-transform: uppercase;
	letter-spacing: 0.08em;
	color: #c2bdb0;
	display: flex;
	justify-content: space-between;
}
.master-control output {
	font-family: ui-monospace, monospace;
	color: #e6b830;
}
.strips {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
	gap: 8px;
	margin-top: 16px;
}
.strip {
	background: linear-gradient(180deg, #222428, #191b1e);
	border: 1px solid #35383f;
	border-radius: 7px;
	padding: 8px 7px;
	display: flex;
	flex-direction: column;
	gap: 6px;
	box-shadow: inset 0 1px 0 rgba(255,255,255,0.04);
}
.strip-title {
	font-size: 9px;
	font-weight: 800;
	text-transform: uppercase;
	letter-spacing: 0.06em;
	color: #e6b830;
	text-align: center;
	border-bottom: 1px solid #31343a;
	padding-bottom: 5px;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}
.pads {
	display: flex;
	gap: 4px;
}
.pad {
	flex: 1;
	position: relative;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	gap: 3px;
	padding: 6px 4px;
	border: 1px solid #4c5059;
	border-radius: 4px;
	background: linear-gradient(180deg, #35383e, #24262b);
	color: #f4f0e6;
	font-size: 10px;
	font-weight: 800;
	letter-spacing: 0.04em;
	cursor: pointer;
	transition: transform 0.05s ease, border-color 0.1s ease, background 0.08s ease;
}
.pad:hover { border-color: #e37625; }
.pad:focus-visible, .step:focus-visible, .seq-btn:focus-visible, .voice-tab:focus-visible, input:focus-visible, select:focus-visible {
	outline: 2px solid #e37625;
	outline-offset: 2px;
}
.pad:active, .pad.hit {
	transform: translateY(1px);
	border-color: #ff6242;
	background: linear-gradient(180deg, #4b2822, #2b1a17);
}
.pad .led {
	width: 7px;
	height: 7px;
	border-radius: 50%;
	background: #461c17;
	border: 1px solid #181010;
	transition: background 0.06s ease, box-shadow 0.06s ease;
}
.pad.hit .led {
	background: #ff3b22;
	box-shadow: 0 0 9px #ff472b;
}
.param {
	display: flex;
	flex-direction: column;
	gap: 2px;
}
.param-head {
	display: flex;
	justify-content: space-between;
	font-size: 9px;
	color: #b8b3a6;
}
.param-head output {
	font-family: ui-monospace, monospace;
	font-size: 9px;
	color: #ece8dc;
}
input[type="range"] {
	-webkit-appearance: none;
	appearance: none;
	width: 100%;
	height: 15px;
	background: transparent;
	margin: 0;
	cursor: pointer;
}
input[type="range"]::-webkit-slider-runnable-track {
	height: 4px;
	border-radius: 2px;
	background: #0e0f11;
	border: 1px solid #3a3d44;
}
input[type="range"]::-webkit-slider-thumb {
	-webkit-appearance: none;
	appearance: none;
	width: 11px;
	height: 15px;
	border-radius: 2px;
	background: linear-gradient(180deg, #ece7da 0 40%, #d94126 40% 60%, #cbc5b4 60%);
	border: 1px solid #141517;
	margin-top: -6px;
	box-shadow: 0 1px 3px rgba(0,0,0,0.6);
}
input[type="range"]::-moz-range-track {
	height: 4px;
	border-radius: 2px;
	background: #0e0f11;
	border: 1px solid #3a3d44;
}
input[type="range"]::-moz-range-thumb {
	width: 11px;
	height: 15px;
	border-radius: 2px;
	background: linear-gradient(180deg, #ece7da 0 40%, #d94126 40% 60%, #cbc5b4 60%);
	border: 1px solid #141517;
}
.sequencer {
	margin-top: 15px;
	padding-top: 13px;
	border-top: 2px solid #33363d;
}
.seq-toolbar {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
	margin-bottom: 10px;
}
.seq-btn {
	padding: 6px 13px;
	border-radius: 4px;
	border: 1px solid #555963;
	background: linear-gradient(180deg, #34383f, #26292f);
	color: #f3efe4;
	font-weight: 800;
	font-size: 10px;
	letter-spacing: 0.08em;
	text-transform: uppercase;
	cursor: pointer;
}
.seq-btn:hover { border-color: #e37625; }
.seq-btn.playing {
	background: linear-gradient(180deg, #e2492d, #b82f18);
	border-color: #ff876b;
	color: #fff;
	box-shadow: 0 0 12px rgba(217, 65, 38, 0.45);
}
.seq-btn.subtle {
	padding: 5px 9px;
	font-size: 9px;
	color: #cbc6b8;
}
.seq-select {
	background: #141619;
	color: #f0ebe0;
	border: 1px solid #484c54;
	border-radius: 4px;
	padding: 5px 9px;
	font-size: 10px;
	font-weight: 600;
}
.seq-inline {
	display: flex;
	align-items: center;
	gap: 6px;
	font-size: 10px;
	color: #c2bdb0;
}
.seq-inline input[type="range"] { width: 76px; }
.seq-inline output {
	font-family: ui-monospace, monospace;
	min-width: 44px;
	color: #ece8dc;
}
.voice-tabs {
	display: flex;
	flex-wrap: wrap;
	gap: 4px;
	margin-bottom: 9px;
}
.voice-tab {
	padding: 4px 7px;
	border-radius: 3px;
	border: 1px solid #3c3f46;
	background: #1d1f23;
	color: #bdb8ab;
	font-size: 9px;
	font-weight: 800;
	letter-spacing: 0.04em;
	cursor: pointer;
}
.voice-tab:hover { border-color: #e37625; color: #fff; }
.voice-tab.active {
	background: #e37625;
	border-color: #ff9c54;
	color: #161618;
}
.voice-tab.has-steps {
	border-bottom: 2px solid #e6b830;
}
.steps {
	display: grid;
	grid-template-columns: repeat(16, minmax(0, 1fr));
	gap: 5px;
}
.step {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 5px;
	padding: 7px 2px 9px;
	border-radius: 5px;
	border: 1px solid rgba(0,0,0,0.5);
	border-bottom: 3px solid rgba(0,0,0,0.55);
	cursor: pointer;
	font-size: 9px;
	font-weight: 800;
	color: #181818;
	transition: filter 0.08s ease, transform 0.05s ease;
}
.step:active { transform: translateY(1px); }
.step.bank-0 { background: #d94126; color: #fff; }
.step.bank-1 { background: #e37625; color: #161616; }
.step.bank-2 { background: #e6b830; color: #161616; }
.step.bank-3 { background: #e8e3d5; color: #161616; }
.step .led {
	width: 9px;
	height: 9px;
	border-radius: 50%;
	background: rgba(0,0,0,0.42);
	border: 1px solid rgba(0,0,0,0.6);
}
.step[data-state="1"] .led {
	background: #ff2c17;
	box-shadow: 0 0 8px #ff3b22;
}
.step[data-state="2"] .led {
	background: #fff4b8;
	box-shadow: 0 0 10px #ffe154;
}
.step.current {
	outline: 2px solid #ffffff;
	outline-offset: 1px;
	filter: brightness(1.18);
}
footer {
	margin-top: 11px;
	font-size: 9px;
	color: #8f8b80;
	display: flex;
	justify-content: space-between;
	flex-wrap: wrap;
	gap: 6px;
}
@container (max-width: 600px) {
	.steps { grid-template-columns: repeat(8, minmax(0, 1fr)); }
	.scope-wrap { display: none; }
}
`

/**
 * Standalone & HarmonEASY-embeddable <tr-808> Web Component.
 *
 * Standalone usage:
 *   <tr-808 preset="planet-rock"></tr-808>
 *
 * HarmonEASY usage:
 *   const el = new TR808Element()
 *   el.attachEngine(output808.engine)
 */
const BaseElement = (
	typeof HTMLElement !== "undefined" ? HTMLElement : class {}
) as typeof HTMLElement

export class TR808Element extends BaseElement {
	static get observedAttributes() {
		return ["bpm", "preset", "hide-sequencer"]
	}

	private readonly root = this.attachShadow({ mode: "open" })
	private engine?: TR808Engine
	private ownsEngine = false
	private ownContext?: AudioContext
	private analyser?: AnalyserNode
	private scopeData?: Float32Array<ArrayBuffer>
	private scopeRaf?: number
	private listeners?: AbortController
	private engineListeners?: AbortController

	private selectedVoice: TR808VoiceId = "bd"
	private activePresetId = "planet-rock"
	private pattern: Record<TR808VoiceId, StepState[]> = this.createEmptyPattern()
	private bpm = 127
	private swing = 0.04
	private isPlaying = false
	private currentStep = 0
	private nextStepTime = 0
	private schedulerTimer?: ReturnType<typeof setInterval>

	private readonly paramInputs = new Map<
		TR808ParameterKey,
		{ input: HTMLInputElement; output: HTMLOutputElement }
	>()
	private readonly padButtons = new Map<TR808VoiceId, HTMLButtonElement>()
	private readonly padTimers = new Map<TR808VoiceId, ReturnType<typeof setTimeout>>()
	private readonly stepButtons: HTMLButtonElement[] = []
	private readonly voiceTabButtons = new Map<TR808VoiceId, HTMLButtonElement>()

	constructor() {
		super()
		this.applyPresetPattern("planet-rock")
	}

	get audioContext(): AudioContext | null {
		return this.engine?.context ?? this.ownContext ?? null
	}

	get outputNode(): GainNode | null {
		return this.engine?.output ?? null
	}

	get options(): TR808Settings | null {
		return this.engine?.options ?? null
	}

	get currentPreset(): TR808Preset {
		return TR808_PRESETS[this.activePresetId] ?? TR808_PRESET_LIST[0]
	}

	get playing(): boolean {
		return this.isPlaying
	}

	/** Attach an existing TR808Engine (used by HarmonEASY Output808). */
	attachEngine(engine: TR808Engine): void {
		this.detachEngineListeners()
		this.detachAnalyser()
		if (this.ownsEngine) {
			this.engine?.destroy()
			this.ownsEngine = false
		}
		this.engine = engine
		this.bindEngineListeners(engine)
		this.attachAnalyser(engine)
		this.syncAllControls()
	}

	/** Ensure an AudioContext + TR808Engine exist for standalone usage. */
	private ensureEngine(): TR808Engine {
		if (this.engine) {
			return this.engine
		}
		const AudioCtx =
			window.AudioContext ||
			(window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
		const ctx = new AudioCtx()
		this.ownContext = ctx
		const engine = new TR808Engine(ctx, ctx.destination)
		const preset = TR808_PRESETS[this.activePresetId]
		if (preset?.settings) {
			engine.configure({ ...createDefaultTR808Settings(), ...preset.settings })
		}
		this.engine = engine
		this.ownsEngine = true
		this.bindEngineListeners(engine)
		this.attachAnalyser(engine)
		this.syncAllControls()
		return engine
	}

	configure(patch: Partial<TR808Settings>): void {
		this.ensureEngine().configure(patch)
	}

	async trigger(voice: TR808VoiceId, velocity = 0.85, at = 0): Promise<void> {
		const engine = this.ensureEngine()
		await engine.trigger(voice, velocity, at)
	}

	async noteOn(midiNote: number, velocity = 100, at = 0): Promise<void> {
		const engine = this.ensureEngine()
		await engine.noteOn(midiNote, velocity, at)
	}

	setStep(voice: TR808VoiceId, step: number, state: StepState): void {
		if (step < 0 || step >= 16) return
		this.pattern[voice][step] = state
		if (voice === this.selectedVoice) {
			this.renderSteps()
		}
		this.updateVoiceTabBadges()
	}

	loadPreset(presetId: string, applySound = true): void {
		const preset = TR808_PRESETS[presetId] ?? TR808_PRESET_LIST[0]
		this.activePresetId = preset.id
		this.applyPresetPattern(preset.id)
		if (applySound && this.engine) {
			this.engine.configure({ ...createDefaultTR808Settings(), ...preset.settings })
		}
		this.renderSteps()
		this.updateVoiceTabBadges()
		const select = this.root.querySelector<HTMLSelectElement>("#preset-select")
		if (select) select.value = preset.id
		const bpmInput = this.root.querySelector<HTMLInputElement>("#bpm")
		const bpmOut = this.root.querySelector<HTMLOutputElement>("#bpm-val")
		if (bpmInput && bpmOut) {
			bpmInput.value = String(this.bpm)
			bpmOut.value = `${this.bpm} BPM`
		}
		const swingInput = this.root.querySelector<HTMLInputElement>("#swing")
		const swingOut = this.root.querySelector<HTMLOutputElement>("#swing-val")
		if (swingInput && swingOut) {
			swingInput.value = String(Math.round(this.swing * 100))
			swingOut.value = `${Math.round(this.swing * 100)}%`
		}
		this.dispatchEvent(new CustomEvent("tr808-preset", { detail: preset }))
	}

	async play(): Promise<void> {
		if (this.isPlaying) return
		const engine = this.ensureEngine()
		if (engine.context.state === "suspended") {
			await engine.context.resume()
		}
		await engine.initialize()
		this.isPlaying = true
		this.currentStep = 0
		this.nextStepTime = engine.context.currentTime + 0.03
		this.updatePlayButton()
		this.schedulerTimer = setInterval(() => this.scheduleAhead(), 25)
	}

	stop(): void {
		if (!this.isPlaying) return
		this.isPlaying = false
		if (this.schedulerTimer !== undefined) {
			clearInterval(this.schedulerTimer)
			this.schedulerTimer = undefined
		}
		this.clearCurrentStepHighlight()
		this.updatePlayButton()
	}

	attributeChangedCallback(name: string, _oldVal: string | null, newVal: string | null): void {
		if (name === "bpm" && newVal) {
			const parsed = Number(newVal)
			if (Number.isFinite(parsed) && parsed >= 40 && parsed <= 240) {
				this.bpm = Math.round(parsed)
			}
		} else if (name === "preset" && newVal && TR808_PRESETS[newVal]) {
			this.loadPreset(newVal)
		} else if (name === "hide-sequencer") {
			const seq = this.root.querySelector<HTMLElement>(".sequencer")
			if (seq) {
				seq.hidden = newVal !== null
			}
		}
	}

	connectedCallback(): void {
		if (!this.root.childElementCount) {
			this.render()
		}
		this.listeners = new AbortController()
		this.bindDomEvents(this.listeners.signal)
		if (this.engine) {
			this.bindEngineListeners(this.engine)
			this.attachAnalyser(this.engine)
			this.syncAllControls()
		}
		this.startScopeLoop()
	}

	disconnectedCallback(): void {
		this.stop()
		this.stopScopeLoop()
		this.detachAnalyser()
		this.listeners?.abort()
		this.detachEngineListeners()
		for (const timer of this.padTimers.values()) {
			clearTimeout(timer)
		}
		this.padTimers.clear()
		if (this.ownsEngine) {
			this.engine?.destroy()
			void this.ownContext?.close()
			this.engine = undefined
			this.ownContext = undefined
			this.ownsEngine = false
		}
	}

	private createEmptyPattern(): Record<TR808VoiceId, StepState[]> {
		const map = {} as Record<TR808VoiceId, StepState[]>
		for (const voice of TR808_VOICES) {
			map[voice.id] = Array.from({ length: 16 }, () => 0 as StepState)
		}
		return map
	}

	private applyPresetPattern(presetId: string): void {
		const preset = TR808_PRESETS[presetId] ?? TR808_PRESET_LIST[0]
		this.bpm = preset.bpm
		this.swing = preset.swing
		this.pattern = this.createEmptyPattern()
		for (const [voiceId, steps] of Object.entries(preset.pattern)) {
			if (steps && this.pattern[voiceId as TR808VoiceId]) {
				this.pattern[voiceId as TR808VoiceId] = Array.from(steps.slice(0, 16))
			}
		}
	}

	private scheduleAhead(): void {
		if (!this.isPlaying || !this.engine) return
		const lookaheadSec = 0.1
		const ctx = this.engine.context
		while (this.nextStepTime < ctx.currentTime + lookaheadSec) {
			const stepIndex = this.currentStep
			const stepTime = this.nextStepTime
			for (const voice of TR808_VOICES) {
				const state = this.pattern[voice.id][stepIndex]
				if (state > 0) {
					const velocity = state === 2 ? 1.0 : 0.72
					void this.engine.trigger(voice.id, velocity, stepTime)
				}
			}
			const delayMs = Math.max(0, (stepTime - ctx.currentTime) * 1000)
			setTimeout(() => {
				if (this.isPlaying) {
					this.highlightStep(stepIndex)
				}
			}, delayMs)

			const sixteenthSec = 60 / this.bpm / 4
			const isEven = stepIndex % 2 === 0
			const swingOffset = isEven ? sixteenthSec * this.swing : -sixteenthSec * this.swing
			this.nextStepTime += sixteenthSec + swingOffset
			this.currentStep = (this.currentStep + 1) % 16
		}
	}

	private attachAnalyser(engine: TR808Engine): void {
		this.detachAnalyser()
		if (typeof engine.context.createAnalyser !== "function") return
		const analyser = engine.context.createAnalyser()
		analyser.fftSize = 512
		engine.output.connect(analyser)
		this.analyser = analyser
		this.scopeData = new Float32Array(new ArrayBuffer(analyser.fftSize * 4))
	}

	private detachAnalyser(): void {
		if (this.analyser && this.engine) {
			try {
				this.engine.output.disconnect(this.analyser)
			} catch {
				/* Already disconnected */
			}
		}
		this.analyser = undefined
		this.scopeData = undefined
	}

	private startScopeLoop(): void {
		if (this.scopeRaf !== undefined || typeof requestAnimationFrame !== "function") return
		const draw = () => {
			this.scopeRaf = requestAnimationFrame(draw)
			const canvas = this.root.querySelector<HTMLCanvasElement>(".scope")
			if (!canvas) return
			const ctx = canvas.getContext("2d")
			if (!ctx) return
			const w = canvas.width
			const h = canvas.height
			ctx.fillStyle = "#0b0e10"
			ctx.fillRect(0, 0, w, h)
			// Center reference line
			ctx.strokeStyle = "rgba(230, 184, 48, 0.18)"
			ctx.lineWidth = 1
			ctx.beginPath()
			ctx.moveTo(0, h / 2)
			ctx.lineTo(w, h / 2)
			ctx.stroke()

			if (!this.analyser || !this.scopeData) return
			this.analyser.getFloatTimeDomainData(this.scopeData)
			ctx.strokeStyle = "#e37625"
			ctx.lineWidth = 1.6
			ctx.beginPath()
			const len = this.scopeData.length
			for (let i = 0; i < len; i++) {
				const x = (i / (len - 1)) * w
				const y = h / 2 - this.scopeData[i] * (h * 0.44)
				if (i === 0) ctx.moveTo(x, y)
				else ctx.lineTo(x, y)
			}
			ctx.stroke()
		}
		this.scopeRaf = requestAnimationFrame(draw)
	}

	private stopScopeLoop(): void {
		if (this.scopeRaf !== undefined && typeof cancelAnimationFrame === "function") {
			cancelAnimationFrame(this.scopeRaf)
			this.scopeRaf = undefined
		}
	}

	private bindEngineListeners(engine: TR808Engine): void {
		this.detachEngineListeners()
		this.engineListeners = new AbortController()
		const signal = this.engineListeners.signal
		engine.addEventListener(
			EVENT_TR808_CONFIG,
			() => {
				this.syncAllControls()
				this.dispatchEvent(new Event(EVENT_TR808_CONFIG))
			},
			{ signal }
		)
		engine.addEventListener(
			EVENT_TR808_TRIGGER,
			(event) => {
				const detail = (event as CustomEvent<TR808TriggerDetail>).detail
				if (!detail) return
				const delayMs = Math.max(0, (detail.at - engine.context.currentTime) * 1000)
				if (delayMs > 4) {
					setTimeout(() => this.flashPad(detail.voice), delayMs)
				} else {
					this.flashPad(detail.voice)
				}
				this.dispatchEvent(new CustomEvent(EVENT_TR808_TRIGGER, { detail }))
			},
			{ signal }
		)
	}

	private detachEngineListeners(): void {
		this.engineListeners?.abort()
		this.engineListeners = undefined
	}

	private flashPad(voice: TR808VoiceId): void {
		const btn = this.padButtons.get(voice)
		if (!btn) return
		btn.classList.add("hit")
		const prev = this.padTimers.get(voice)
		if (prev) clearTimeout(prev)
		this.padTimers.set(
			voice,
			setTimeout(() => {
				btn.classList.remove("hit")
				this.padTimers.delete(voice)
			}, 110)
		)
	}

	private formatValue(key: TR808ParameterKey, value: number): string {
		if (key === "bdTuning") {
			return `${value > 0 ? "+" : ""}${value.toFixed(1)} st`
		}
		return `${Math.round(value * 100)}%`
	}

	private syncAllControls(): void {
		const current = this.engine?.options
		for (const [key, { input, output }] of this.paramInputs) {
			const val = current ? current[key] : TR808_PARAMETERS[key].defaultValue
			input.value = String(val)
			output.value = this.formatValue(key, val)
		}
	}

	private render(): void {
		const style = document.createElement("style")
		style.textContent = STYLES

		const chassis = document.createElement("div")
		chassis.className = "chassis"
		chassis.tabIndex = 0
		chassis.setAttribute("role", "region")
		chassis.setAttribute("aria-label", "Roland TR-808 Rhythm Composer")

		const header = document.createElement("header")
		header.innerHTML = `
			<div class="brand">
				<div class="brand-text">
					<div class="brand-title">
						<h2>TR-808</h2>
						<span class="badge">Rhythm Composer</span>
					</div>
					<span class="sub">Computer Controlled · Physically-Informed Circuit DSP</span>
				</div>
				<div class="scope-wrap" aria-hidden="true">
					<canvas class="scope" width="296" height="72"></canvas>
				</div>
			</div>
			<div class="master-bar"></div>
		`
		const masterBar = header.querySelector(".master-bar")!
		const masterKeys: readonly { key: TR808ParameterKey; label: string }[] = [
			{ key: "volume", label: "Master" },
			{ key: "accent", label: "Accent" },
			{ key: "masterDrive", label: "Drive" },
			{ key: "stereoSpread", label: "Width" }
		]
		for (const { key, label } of masterKeys) {
			const def = TR808_PARAMETERS[key]
			const wrap = document.createElement("label")
			wrap.className = "master-control"
			const head = document.createElement("span")
			const out = document.createElement("output")
			out.value = this.formatValue(key, def.defaultValue)
			head.append(label, out)
			const input = document.createElement("input")
			input.type = "range"
			input.min = String(def.minValue)
			input.max = String(def.maxValue)
			input.step = String(def.step)
			input.value = String(def.defaultValue)
			input.dataset.param = key
			input.setAttribute("aria-label", def.label)
			wrap.append(head, input)
			masterBar.append(wrap)
			this.paramInputs.set(key, { input, output: out })
		}

		const strips = document.createElement("div")
		strips.className = "strips"
		for (const stripDef of CHANNEL_STRIPS) {
			const strip = document.createElement("div")
			strip.className = "strip"

			const title = document.createElement("div")
			title.className = "strip-title"
			title.textContent = stripDef.title
			strip.append(title)

			const pads = document.createElement("div")
			pads.className = "pads"
			for (const voiceId of stripDef.voices) {
				const info = TR808_VOICES.find((v) => v.id === voiceId)!
				const pad = document.createElement("button")
				pad.type = "button"
				pad.className = "pad"
				pad.dataset.voice = voiceId
				pad.title = `${info.name} (MIDI ${info.midiNote} · Shift+Click = Accent)`
				pad.setAttribute("aria-label", `Trigger ${info.name}`)
				pad.innerHTML = `<span class="led"></span><span>${info.shortName}</span>`
				pads.append(pad)
				this.padButtons.set(voiceId, pad)
			}
			strip.append(pads)

			for (const { key, label } of stripDef.params) {
				const def = TR808_PARAMETERS[key]
				const row = document.createElement("label")
				row.className = "param"
				const head = document.createElement("div")
				head.className = "param-head"
				const nameEl = document.createElement("span")
				nameEl.textContent = label
				const out = document.createElement("output")
				out.value = this.formatValue(key, def.defaultValue)
				head.append(nameEl, out)
				const input = document.createElement("input")
				input.type = "range"
				input.min = String(def.minValue)
				input.max = String(def.maxValue)
				input.step = String(def.step)
				input.value = String(def.defaultValue)
				input.dataset.param = key
				input.setAttribute("aria-label", def.label)
				row.append(head, input)
				strip.append(row)
				this.paramInputs.set(key, { input, output: out })
			}

			strips.append(strip)
		}

		const sequencer = document.createElement("section")
		sequencer.className = "sequencer"
		sequencer.setAttribute("aria-label", "16-Step Pattern Sequencer")
		sequencer.hidden = this.hasAttribute("hide-sequencer")

		const presetOptions = TR808_PRESET_LIST.map(
			(p) => `<option value="${p.id}">${p.name} (${p.genre} · ${p.bpm} BPM)</option>`
		).join("")

		sequencer.innerHTML = `
			<div class="seq-toolbar">
				<button type="button" class="seq-btn" id="play-toggle">Start</button>
				<select class="seq-select" id="preset-select" aria-label="Classic TR-808 preset">${presetOptions}</select>
				<label class="seq-inline">
					Tempo
					<input type="range" id="bpm" min="60" max="200" step="1" value="${this.bpm}">
					<output id="bpm-val">${this.bpm} BPM</output>
				</label>
				<label class="seq-inline">
					Swing
					<input type="range" id="swing" min="0" max="45" step="1" value="${Math.round(this.swing * 100)}">
					<output id="swing-val">${Math.round(this.swing * 100)}%</output>
				</label>
				<button type="button" class="seq-btn subtle" id="clear-track" title="Clear current voice track">Clear Track</button>
			</div>
			<div class="voice-tabs" role="tablist" aria-label="Sequencer voice track"></div>
			<div class="steps" role="group" aria-label="16 rhythm steps"></div>
		`

		const voiceTabs = sequencer.querySelector(".voice-tabs")!
		for (const voice of TR808_VOICES) {
			const tab = document.createElement("button")
			tab.type = "button"
			tab.className = "voice-tab" + (voice.id === this.selectedVoice ? " active" : "")
			tab.dataset.track = voice.id
			tab.textContent = voice.shortName
			tab.title = `${voice.name} (MIDI ${voice.midiNote})`
			voiceTabs.append(tab)
			this.voiceTabButtons.set(voice.id, tab)
		}

		const stepsEl = sequencer.querySelector(".steps")!
		this.stepButtons.length = 0
		for (let i = 0; i < 16; i++) {
			const bank = Math.floor(i / 4)
			const btn = document.createElement("button")
			btn.type = "button"
			btn.className = `step bank-${bank}`
			btn.dataset.step = String(i)
			btn.dataset.state = "0"
			btn.setAttribute("aria-label", `Step ${i + 1}`)
			btn.innerHTML = `<span class="led"></span><span>${i + 1}</span>`
			stepsEl.append(btn)
			this.stepButtons.push(btn)
		}

		const footer = document.createElement("footer")
		footer.innerHTML = `
			<span>Bridged-T Resonators · 6-Osc Schmitt Bank · Swing-Type VCAs · Q23 Hi-Hat Choke</span>
			<span>Click step: Off → Hit → Accent · Keys 1–8 / Q–I trigger · Space Play/Stop</span>
		`

		chassis.append(header, strips, sequencer, footer)
		this.root.append(style, chassis)

		this.renderSteps()
		this.updateVoiceTabBadges()
	}

	private bindDomEvents(signal: AbortSignal): void {
		const chassis = this.root.querySelector<HTMLElement>(".chassis")
		chassis?.addEventListener(
			"keydown",
			(event) => {
				if (
					event.target instanceof HTMLInputElement ||
					event.target instanceof HTMLSelectElement
				) {
					return
				}
				if (event.code === "Space") {
					event.preventDefault()
					if (this.isPlaying) this.stop()
					else void this.play()
					return
				}
				const voice = KEY_TO_VOICE[event.code]
				if (voice && !event.repeat) {
					event.preventDefault()
					void this.trigger(voice, event.shiftKey ? 1.0 : 0.85)
					this.selectSequencerVoice(voice)
				}
			},
			{ signal }
		)

		for (const [voiceId, pad] of this.padButtons) {
			pad.addEventListener(
				"pointerdown",
				(event) => {
					event.preventDefault()
					const accent = event.shiftKey ? 1.0 : 0.85
					void this.trigger(voiceId, accent)
					this.selectSequencerVoice(voiceId)
				},
				{ signal }
			)
		}

		for (const [key, { input, output }] of this.paramInputs) {
			input.addEventListener(
				"input",
				() => {
					const val = Number(input.value)
					output.value = this.formatValue(key, val)
					this.configure({ [key]: val })
				},
				{ signal }
			)
		}

		const playBtn = this.root.querySelector<HTMLButtonElement>("#play-toggle")
		playBtn?.addEventListener(
			"click",
			() => {
				if (this.isPlaying) this.stop()
				else void this.play()
			},
			{ signal }
		)

		const presetSelect = this.root.querySelector<HTMLSelectElement>("#preset-select")
		presetSelect?.addEventListener(
			"change",
			() => {
				this.loadPreset(presetSelect.value, true)
			},
			{ signal }
		)

		const clearTrackBtn = this.root.querySelector<HTMLButtonElement>("#clear-track")
		clearTrackBtn?.addEventListener(
			"click",
			() => {
				this.pattern[this.selectedVoice] = Array.from({ length: 16 }, () => 0 as StepState)
				this.renderSteps()
				this.updateVoiceTabBadges()
			},
			{ signal }
		)

		const bpmInput = this.root.querySelector<HTMLInputElement>("#bpm")
		const bpmOut = this.root.querySelector<HTMLOutputElement>("#bpm-val")
		bpmInput?.addEventListener(
			"input",
			() => {
				this.bpm = Number(bpmInput.value)
				if (bpmOut) bpmOut.value = `${this.bpm} BPM`
			},
			{ signal }
		)

		const swingInput = this.root.querySelector<HTMLInputElement>("#swing")
		const swingOut = this.root.querySelector<HTMLOutputElement>("#swing-val")
		swingInput?.addEventListener(
			"input",
			() => {
				this.swing = Number(swingInput.value) / 100
				if (swingOut) swingOut.value = `${swingInput.value}%`
			},
			{ signal }
		)

		for (const [voiceId, tab] of this.voiceTabButtons) {
			tab.addEventListener(
				"click",
				() => {
					this.selectSequencerVoice(voiceId)
				},
				{ signal }
			)
		}

		for (const btn of this.stepButtons) {
			btn.addEventListener(
				"click",
				() => {
					const idx = Number(btn.dataset.step)
					const prev = this.pattern[this.selectedVoice][idx]
					const next = ((prev + 1) % 3) as StepState
					this.setStep(this.selectedVoice, idx, next)
					if (next > 0 && !this.isPlaying) {
						void this.trigger(this.selectedVoice, next === 2 ? 1.0 : 0.75)
					}
				},
				{ signal }
			)
		}
	}

	private selectSequencerVoice(voiceId: TR808VoiceId): void {
		this.selectedVoice = voiceId
		for (const [id, tab] of this.voiceTabButtons) {
			tab.classList.toggle("active", id === voiceId)
		}
		this.renderSteps()
	}

	private renderSteps(): void {
		const row = this.pattern[this.selectedVoice]
		for (let i = 0; i < 16; i++) {
			const btn = this.stepButtons[i]
			if (!btn) continue
			const state = row[i] ?? 0
			btn.dataset.state = String(state)
			btn.setAttribute(
				"aria-label",
				`${this.selectedVoice.toUpperCase()} step ${i + 1}: ${state === 2 ? "accent" : state === 1 ? "on" : "off"}`
			)
		}
	}

	private updateVoiceTabBadges(): void {
		for (const [id, tab] of this.voiceTabButtons) {
			const hasAny = this.pattern[id].some((s) => s > 0)
			tab.classList.toggle("has-steps", hasAny)
		}
	}

	private highlightStep(step: number): void {
		for (let i = 0; i < this.stepButtons.length; i++) {
			this.stepButtons[i].classList.toggle("current", i === step)
		}
	}

	private clearCurrentStepHighlight(): void {
		for (const btn of this.stepButtons) {
			btn.classList.remove("current")
		}
	}

	private updatePlayButton(): void {
		const btn = this.root.querySelector<HTMLButtonElement>("#play-toggle")
		if (!btn) return
		btn.textContent = this.isPlaying ? "Stop" : "Start"
		btn.classList.toggle("playing", this.isPlaying)
	}
}

if (typeof customElements !== "undefined" && !customElements.get("tr-808")) {
	customElements.define("tr-808", TR808Element)
}
