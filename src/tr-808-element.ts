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
	resolveTR808Kit,
	TR808_KIT_LIST,
	TR808_KITS,
	TR808_VOICE_PRESETS,
	type TR808Kit
} from "./kits.ts"
import { Knob } from "./knob.ts"
import { TR808_PRESETS, TR808_PRESET_LIST, type StepState, type TR808Preset } from "./presets.ts"
import { STYLES } from "./style.ts"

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
		title: "Low Tom / Low Conga",
		voices: ["lt", "lc"],
		params: [
			{ key: "ltLevel", label: "Level" },
			{ key: "ltTuning", label: "Tuning" }
		]
	},
	{
		title: "Mid Tom / Mid Conga",
		voices: ["mt", "mc"],
		params: [
			{ key: "mtLevel", label: "Level" },
			{ key: "mtTuning", label: "Tuning" }
		]
	},
	{
		title: "Hi Tom / Hi Conga",
		voices: ["ht", "hc"],
		params: [
			{ key: "htLevel", label: "Level" },
			{ key: "htTuning", label: "Tuning" }
		]
	},
	{
		title: "Rim Shot / Claves",
		voices: ["rs", "cl"],
		params: [
			{ key: "rsLevel", label: "RS Level" },
			{ key: "clLevel", label: "CL Level" }
		]
	},
	{
		title: "Hand Clap / Maracas",
		voices: ["cp", "ma"],
		params: [
			{ key: "cpLevel", label: "CP Level" },
			{ key: "cpReverb", label: "CP Tail" },
			{ key: "maLevel", label: "MA Level" }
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
		return ["bpm", "preset", "kit", "hide-sequencer"]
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

	/** Sound settings in use while no engine is attached yet. */
	private sound: TR808Settings = createDefaultTR808Settings()

	private readonly knobs = new Map<TR808ParameterKey, Knob>()
	private kitSelect?: HTMLSelectElement
	/** Amount the Unstable switch turns back on to. */
	private lastInstability = 0.5
	private readonly patchSelects = new Map<TR808VoiceId, HTMLSelectElement>()
	private readonly strips = new Map<TR808VoiceId, HTMLElement>()
	private readonly rows = new Map<
		TR808VoiceId,
		{ row: HTMLElement; cells: HTMLButtonElement[] }
	>()
	private readonly padButtons = new Map<TR808VoiceId, HTMLButtonElement>()
	private readonly padTimers = new Map<TR808VoiceId, ReturnType<typeof setTimeout>>()
	private readonly stepButtons: HTMLButtonElement[] = []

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

	get options(): TR808Settings {
		return this.engine?.options ?? { ...this.sound }
	}

	/** The kit matching the current knobs, or undefined once they have been edited. */
	get currentKit(): TR808Kit | undefined {
		return TR808_KIT_LIST.find((kit) => this.soundMatches(resolveTR808Kit(kit.id)))
	}

	private soundMatches(settings: Partial<TR808Settings>): boolean {
		const now = this.options
		return Object.entries(settings).every(
			([key, value]) => Math.abs(now[key as TR808ParameterKey] - value) < 1e-6
		)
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
		engine.configure(this.sound)
		this.engine = engine
		this.ownsEngine = true
		this.bindEngineListeners(engine)
		this.attachAnalyser(engine)
		this.syncAllControls()
		return engine
	}

	configure(patch: Partial<TR808Settings>): void {
		if (this.engine) {
			this.engine.configure(patch)
			return
		}
		// Creating an AudioContext before a user gesture would leave it suspended.
		for (const [key, value] of Object.entries(patch) as [TR808ParameterKey, number][]) {
			if (!(key in TR808_PARAMETERS) || !Number.isFinite(value)) continue
			const { minValue, maxValue } = TR808_PARAMETERS[key]
			this.sound[key] = Math.max(minValue, Math.min(maxValue, value))
		}
		this.syncAllControls()
	}

	/** Load a sound preset. The pattern, tempo and output volume are left alone. */
	loadKit(kitId: string): void {
		const kit = TR808_KITS[kitId]
		if (!kit) return
		this.configure(resolveTR808Kit(kitId))
		this.dispatchEvent(new CustomEvent("tr808-kit", { detail: kit }))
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
		this.renderSteps()
	}

	/** Load a groove. The sound it was written for is loaded too unless applySound is false. */
	loadPreset(presetId: string, applySound = true): void {
		const preset = TR808_PRESETS[presetId] ?? TR808_PRESET_LIST[0]
		this.activePresetId = preset.id
		this.applyPresetPattern(preset.id)
		if (applySound) this.loadKit(preset.kit)
		this.renderSteps()
		this.syncTransport()
		this.dispatchEvent(new CustomEvent("tr808-preset", { detail: preset }))
	}

	private syncTransport(): void {
		const set = (id: string, value: string, text?: string) => {
			const input = this.root.querySelector<HTMLInputElement | HTMLSelectElement>(`#${id}`)
			if (input) input.value = value
			const output = this.root.querySelector<HTMLOutputElement>(`#${id}-val`)
			if (output && text) output.value = text
		}
		const swing = Math.round(this.swing * 100)
		set("preset-select", this.activePresetId)
		set("bpm", String(this.bpm), String(this.bpm))
		set("swing", String(swing), `${swing}%`)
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
				this.syncTransport()
			}
		} else if (name === "preset" && newVal && TR808_PRESETS[newVal]) {
			this.loadPreset(newVal)
		} else if (name === "kit" && newVal) {
			this.loadKit(newVal)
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
		}
		this.syncAllControls()
		this.syncTransport()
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
			this.sound = this.options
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
		analyser.fftSize = 2048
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
		const canvas = this.root.querySelector<HTMLCanvasElement>(".scope")
		const ctx = canvas?.getContext("2d")
		if (!canvas || !ctx) return
		const draw = () => {
			this.scopeRaf = requestAnimationFrame(draw)
			const w = canvas.width
			const h = canvas.height
			ctx.fillStyle = "#11110f"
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
		const current = this.options
		for (const [key, knob] of this.knobs) knob.set(current[key])
		const unstable = this.root.querySelector<HTMLInputElement>("#unstable")
		if (unstable) {
			const percent = String(Math.round(current.instability * 100))
			unstable.checked = current.instability > 0
			this.root.querySelector<HTMLInputElement>("#instability")!.value = percent
			this.root.querySelector<HTMLOutputElement>("#instability-val")!.value = `${percent}%`
		}
		if (this.kitSelect) this.kitSelect.value = this.currentKit?.id ?? ""
		for (const [voice, select] of this.patchSelects) {
			const index = TR808_VOICE_PRESETS[voice]!.findIndex((p) => this.soundMatches(p.settings))
			select.value = index < 0 ? "" : String(index)
		}
	}

	private createKnob(key: TR808ParameterKey, label: string): HTMLElement {
		const def = TR808_PARAMETERS[key]
		const knob = new Knob({
			label,
			ariaLabel: def.label,
			min: def.minValue,
			max: def.maxValue,
			step: def.step,
			defaultValue: def.defaultValue,
			accent: key.endsWith("Level") || key === "volume",
			format: (value) => this.formatValue(key, value),
			onInput: (value) => this.configure({ [key]: value })
		})
		this.knobs.set(key, knob)
		return knob.element
	}

	private render(): void {
		const style = document.createElement("style")
		style.textContent = STYLES
		const chassis = document.createElement("div")
		chassis.className = "chassis"
		chassis.tabIndex = -1
		chassis.setAttribute("role", "region")
		chassis.setAttribute("aria-label", "TR-808 Rhythm Composer")
		const kits = TR808_KIT_LIST.map(
			(kit) => `<option value="${kit.id}" title="${kit.description}">${kit.name}</option>`
		).join("")
		const grooves = TR808_PRESET_LIST.map(
			(preset) => `<option value="${preset.id}">${preset.name}</option>`
		).join("")
		chassis.innerHTML = `
			<header>
				<div class="brand"><strong>TR-808</strong><span>Rhythm Composer</span></div>
				<div class="field">
					<span id="kit-label">Sound</span>
					<div class="picker">
						<button type="button" data-kit-step="-1" aria-label="Previous sound">&#9664;</button>
						<select id="kit-select" aria-labelledby="kit-label">
							<option value="" disabled hidden>Custom</option>${kits}
						</select>
						<button type="button" data-kit-step="1" aria-label="Next sound">&#9654;</button>
					</div>
				</div>
				<canvas class="scope" width="300" height="88" aria-hidden="true"></canvas>
				<div class="field instability">
					<label class="check" title="Lets hits vary like ageing hardware. Quick repeats, hats most of all, change timbre."><input type="checkbox" id="unstable"> Unstable</label>
					<span class="range"><input type="range" id="instability" min="0" max="100" step="1" aria-label="Instability amount"><output id="instability-val"></output></span>
				</div>
				<div class="masters"></div>
			</header>
			<div class="strips"></div>
			<section class="sequencer" aria-label="Step sequencer">
				<div class="transport">
					<button type="button" class="run" id="play-toggle">Start</button>
					<label class="field"><span>Groove</span><select id="preset-select">${grooves}</select></label>
					<label class="check"><input type="checkbox" id="link-kit" checked> Groove sets sound</label>
					<label class="field"><span>Tempo</span><span class="range">
						<input type="range" id="bpm" min="60" max="200" step="1"><output id="bpm-val"></output>
					</span></label>
					<label class="field"><span>Swing</span><span class="range">
						<input type="range" id="swing" min="0" max="45" step="1"><output id="swing-val"></output>
					</span></label>
					<span class="spacer"></span>
					<button type="button" class="flat" id="clear-track">Clear track</button>
					<button type="button" class="flat" id="show-all" aria-controls="overview" aria-expanded="false">All tracks</button>
				</div>
				<p class="editing">Editing <b id="editing"></b></p>
				<div class="steps" role="group" aria-label="16 steps"></div>
				<div class="overview" id="overview" hidden></div>
			</section>
			<footer>Steps cycle off, hit, accent. Keys 1–8 and Q–I play the pads, Shift accents, Space starts and stops.</footer>
		`

		const masters = chassis.querySelector(".masters")!
		for (const [key, label] of [
			["volume", "Volume"],
			["accent", "Accent"],
			["masterDrive", "Drive"],
			["stereoSpread", "Width"]
		] as const) {
			masters.append(this.createKnob(key, label))
		}

		const strips = chassis.querySelector(".strips")!
		for (const def of CHANNEL_STRIPS) strips.append(this.createStrip(def))

		const steps = chassis.querySelector(".steps")!
		this.stepButtons.length = 0
		for (let i = 0; i < 16; i++) {
			const btn = document.createElement("button")
			btn.type = "button"
			btn.className = `step bank-${i >> 2}`
			btn.innerHTML = `<span class="led"></span><span>${i + 1}</span>`
			steps.append(btn)
			this.stepButtons.push(btn)
		}

		const overview = chassis.querySelector(".overview")!
		for (const voice of TR808_VOICES) {
			const row = document.createElement("div")
			row.className = "row"
			row.innerHTML = `<button type="button"><span class="long">${voice.name}</span><span class="short">${voice.shortName}</span></button><div class="cells"></div>`
			const cells = Array.from({ length: 16 }, (_, i) => {
				const cell = document.createElement("button")
				cell.type = "button"
				cell.className = `cell bank-${i >> 2}`
				return cell
			})
			row.querySelector(".cells")!.append(...cells)
			overview.append(row)
			this.rows.set(voice.id, { row, cells })
		}

		this.root.append(style, chassis)
		this.kitSelect = this.root.querySelector<HTMLSelectElement>("#kit-select")!
		this.root.querySelector<HTMLElement>(".sequencer")!.hidden = this.hasAttribute("hide-sequencer")
		this.selectSequencerVoice(this.selectedVoice)
	}

	private createStrip(def: ChannelStripDef): HTMLElement {
		const strip = document.createElement("div")
		strip.className = "strip"
		const title = document.createElement("h3")
		title.textContent = def.title
		strip.append(title)

		const owner = def.voices[0]
		const patches = TR808_VOICE_PRESETS[owner]
		if (patches) {
			const select = document.createElement("select")
			select.className = "patch"
			select.title = `${def.title} sound presets`
			select.setAttribute("aria-label", `${def.title} sound`)
			select.innerHTML =
				'<option value="" disabled hidden>Custom</option>' +
				patches.map((patch, i) => `<option value="${i}">${patch.name}</option>`).join("")
			strip.append(select)
			this.patchSelects.set(owner, select)
		} else {
			const gap = document.createElement("div")
			gap.className = "patch-gap"
			strip.append(gap)
		}

		for (const { key, label } of def.params) strip.append(this.createKnob(key, label))

		const pads = document.createElement("div")
		pads.className = "pads"
		for (const voiceId of def.voices) {
			const info = TR808_VOICES.find((v) => v.id === voiceId)!
			const pad = document.createElement("button")
			pad.type = "button"
			pad.className = "pad"
			pad.title = `${info.name}, MIDI note ${info.midiNote}. Shift-click for accent.`
			pad.setAttribute("aria-label", `Play ${info.name}`)
			pad.innerHTML = `<span class="led"></span><span>${info.shortName}</span>`
			pads.append(pad)
			this.padButtons.set(voiceId, pad)
			this.strips.set(voiceId, strip)
		}
		strip.append(pads)
		return strip
	}

	private bindDomEvents(signal: AbortSignal): void {
		const chassis = this.root.querySelector<HTMLElement>(".chassis")
		chassis?.addEventListener(
			"keydown",
			(event) => {
				if (event.metaKey || event.ctrlKey || event.altKey) return
				if (
					event.target instanceof HTMLSelectElement ||
					(event.target instanceof HTMLInputElement && event.target.type !== "checkbox")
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
			// Keyboard activation has no pointer event; detail is 0 only for those clicks.
			pad.addEventListener(
				"click",
				(event) => {
					if (event.detail !== 0) return
					void this.trigger(voiceId, event.shiftKey ? 1 : 0.85)
					this.selectSequencerVoice(voiceId)
				},
				{ signal }
			)
		}

		for (const knob of this.knobs.values()) knob.bind(signal)

		this.kitSelect?.addEventListener("change", () => this.loadKit(this.kitSelect!.value), {
			signal
		})
		for (const button of this.root.querySelectorAll<HTMLElement>("[data-kit-step]")) {
			button.addEventListener(
				"click",
				() => {
					const count = TR808_KIT_LIST.length
					const step = Number(button.dataset.kitStep)
					const at = TR808_KIT_LIST.findIndex((kit) => kit === this.currentKit)
					// From an edited sound, "next" starts at the first kit and "previous" at the last.
					const next = at < 0 ? (step > 0 ? 0 : count - 1) : (at + step + count) % count
					this.loadKit(TR808_KIT_LIST[next].id)
				},
				{ signal }
			)
		}

		const unstable = this.root.querySelector<HTMLInputElement>("#unstable")
		const instability = this.root.querySelector<HTMLInputElement>("#instability")
		unstable?.addEventListener(
			"change",
			() => {
				if (!unstable.checked) this.lastInstability = this.options.instability || 0.5
				this.configure({ instability: unstable.checked ? this.lastInstability : 0 })
			},
			{ signal }
		)
		instability?.addEventListener(
			"input",
			() => this.configure({ instability: Number(instability.value) / 100 }),
			{ signal }
		)

		for (const [voice, select] of this.patchSelects) {
			select.addEventListener(
				"change",
				() => {
					this.configure(TR808_VOICE_PRESETS[voice]![Number(select.value)].settings)
					this.selectSequencerVoice(voice)
					if (!this.isPlaying) void this.trigger(voice, 0.85)
				},
				{ signal }
			)
		}

		const showAll = this.root.querySelector<HTMLButtonElement>("#show-all")
		showAll?.addEventListener(
			"click",
			() => {
				const overview = this.root.querySelector<HTMLElement>("#overview")!
				overview.hidden = !overview.hidden
				showAll.setAttribute("aria-expanded", String(!overview.hidden))
			},
			{ signal }
		)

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
				const link = this.root.querySelector<HTMLInputElement>("#link-kit")
				this.loadPreset(presetSelect.value, link?.checked ?? true)
			},
			{ signal }
		)

		const clearTrackBtn = this.root.querySelector<HTMLButtonElement>("#clear-track")
		clearTrackBtn?.addEventListener(
			"click",
			() => {
				this.pattern[this.selectedVoice] = Array.from({ length: 16 }, () => 0 as StepState)
				this.renderSteps()
			},
			{ signal }
		)

		const bpmInput = this.root.querySelector<HTMLInputElement>("#bpm")
		const bpmOut = this.root.querySelector<HTMLOutputElement>("#bpm-val")
		bpmInput?.addEventListener(
			"input",
			() => {
				this.bpm = Number(bpmInput.value)
				if (bpmOut) bpmOut.value = String(this.bpm)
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

		for (const [voiceId, { row, cells }] of this.rows) {
			row.querySelector("button")!.addEventListener(
				"click",
				() => {
					this.selectSequencerVoice(voiceId)
					if (!this.isPlaying) void this.trigger(voiceId, 0.85)
				},
				{ signal }
			)
			cells.forEach((cell, i) => {
				cell.addEventListener(
					"click",
					() => {
						this.selectSequencerVoice(voiceId)
						this.cycleStep(voiceId, i)
					},
					{ signal }
				)
			})
		}

		this.stepButtons.forEach((btn, i) => {
			btn.addEventListener("click", () => this.cycleStep(this.selectedVoice, i), { signal })
		})
	}

	private cycleStep(voice: TR808VoiceId, step: number): void {
		const next = ((this.pattern[voice][step] + 1) % 3) as StepState
		this.setStep(voice, step, next)
		if (next > 0 && !this.isPlaying) void this.trigger(voice, next === 2 ? 1 : 0.72)
	}

	private selectSequencerVoice(voiceId: TR808VoiceId): void {
		this.selectedVoice = voiceId
		for (const strip of this.strips.values()) strip.classList.remove("selected")
		this.strips.get(voiceId)?.classList.add("selected")
		for (const [id, { row }] of this.rows) row.classList.toggle("selected", id === voiceId)
		const editing = this.root.querySelector("#editing")
		if (editing) editing.textContent = TR808_VOICES.find((v) => v.id === voiceId)!.name
		this.renderSteps()
	}

	private renderSteps(): void {
		const names = ["off", "on", "accent"]
		const show = (el: HTMLElement | undefined, voice: TR808VoiceId, i: number) => {
			if (!el) return
			const state = this.pattern[voice][i] ?? 0
			el.dataset.state = String(state)
			el.setAttribute("aria-label", `${voice.toUpperCase()} step ${i + 1}: ${names[state]}`)
		}
		for (let i = 0; i < 16; i++) {
			show(this.stepButtons[i], this.selectedVoice, i)
			for (const [voice, { cells }] of this.rows) show(cells[i], voice, i)
		}
	}

	private highlightStep(step: number): void {
		this.stepButtons.forEach((btn, i) => btn.classList.toggle("current", i === step))
		for (const { cells } of this.rows.values()) {
			cells.forEach((cell, i) => cell.classList.toggle("current", i === step))
		}
	}

	private clearCurrentStepHighlight(): void {
		this.highlightStep(-1)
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
