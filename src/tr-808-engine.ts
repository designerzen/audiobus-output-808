import registerTR808Processor from "./processor.js"
import {
	createDefaultTR808Settings,
	TR808_MIDI_NOTE_MAP,
	TR808_PARAMETERS,
	type TR808ParameterKey,
	type TR808Settings,
	type TR808VoiceId
} from "./parameters.ts"

export const EVENT_TR808_CONFIG = "configurationchange"
export const EVENT_TR808_TRIGGER = "tr808-trigger"

export interface TR808TriggerDetail {
	voice: TR808VoiceId
	velocity: number
	at: number
}

const workletRegistrations = new WeakMap<BaseAudioContext, Promise<void>>()

function loadTR808Worklet(context: BaseAudioContext): Promise<void> {
	const existing = workletRegistrations.get(context)
	if (existing) {
		return existing
	}
	const code = `(${registerTR808Processor.toString()})(${JSON.stringify(TR808_PARAMETERS)})`
	const url = URL.createObjectURL(new Blob([code], { type: "application/javascript" }))
	const promise = Promise.resolve()
		.then(() => context.audioWorklet.addModule(url))
		.catch((error) => {
			workletRegistrations.delete(context)
			throw error
		})
		.finally(() => URL.revokeObjectURL(url))
	workletRegistrations.set(context, promise)
	return promise
}

function clamp(value: unknown, fallback: number, min: number, max: number): number {
	if (typeof value !== "number" || !Number.isFinite(value)) {
		return fallback
	}
	return Math.max(min, Math.min(max, value))
}

/**
 * Self-contained WebAudio engine for the Roland TR-808 AudioWorklet DSP.
 * Zero external dependencies — usable directly in HarmonEASY or any browser app.
 */
export class TR808Engine extends EventTarget {
	readonly context: AudioContext
	readonly output: GainNode
	private settings: TR808Settings = createDefaultTR808Settings()
	private node?: AudioWorkletNode
	private loading?: Promise<AudioWorkletNode>
	private destroyed = false
	private generation = 0

	constructor(audioContext: AudioContext, destination?: AudioNode) {
		super()
		this.context = audioContext
		this.output = this.context.createGain()
		if (destination) {
			this.output.connect(destination)
		}
	}

	get options(): TR808Settings {
		return { ...this.settings }
	}

	get isReady(): boolean {
		return Boolean(this.node) && !this.destroyed
	}

	configure(patch: Partial<TR808Settings>): void {
		let changed = false
		for (const key of Object.keys(TR808_PARAMETERS) as TR808ParameterKey[]) {
			if (patch[key] === undefined) continue
			const config = TR808_PARAMETERS[key]
			const raw = clamp(patch[key], this.settings[key], config.minValue, config.maxValue)
			const next = key === "channel" ? Math.round(raw) : raw
			if (next !== this.settings[key]) {
				this.settings[key] = next
				changed = true
			}
			this.node?.parameters
				.get(key)
				?.setValueAtTime(this.settings[key], this.context.currentTime)
		}
		if (changed) {
			this.dispatchEvent(new Event(EVENT_TR808_CONFIG))
		}
	}

	resetDefaults(): void {
		this.configure(createDefaultTR808Settings())
	}

	async initialize(): Promise<AudioWorkletNode> {
		if (this.destroyed) {
			throw new Error("TR-808 engine has been destroyed")
		}
		if (this.node) {
			return this.node
		}
		return (this.loading ??= (async () => {
			await loadTR808Worklet(this.context)
			if (this.destroyed) {
				throw new Error("TR-808 engine has been destroyed")
			}
			const node = new AudioWorkletNode(this.context, "tr-808", {
				numberOfInputs: 0,
				numberOfOutputs: 1,
				outputChannelCount: [2],
				parameterData: this.settings
			})
			node.connect(this.output)
			this.node = node
			return node
		})().finally(() => {
			this.loading = undefined
		}))
	}

	async trigger(voice: TR808VoiceId, velocity = 0.85, at = 0): Promise<void> {
		if (this.destroyed || !Number.isFinite(velocity) || velocity <= 0) {
			return
		}
		const generation = this.generation
		if (this.context.state === "suspended") {
			await this.context.resume()
		}
		const node = await this.initialize()
		if (this.destroyed || generation !== this.generation) {
			return
		}
		const now = this.context.currentTime
		const targetTime = Math.max(now, at)
		const clampedVelocity = Math.max(0.01, Math.min(1, velocity))
		node.port.postMessage({
			type: "trigger",
			voice,
			velocity: clampedVelocity,
			// Absolute, so delivery latency on the message port cannot shift the hit.
			atFrame: at > now ? Math.round(at * this.context.sampleRate) : 0
		})
		this.dispatchEvent(
			new CustomEvent<TR808TriggerDetail>(EVENT_TR808_TRIGGER, {
				detail: { voice, velocity: clampedVelocity, at: targetTime }
			})
		)
	}

	noteOn(midiNote: number, velocity = 100, at = 0): Promise<void> {
		const voice = TR808_MIDI_NOTE_MAP[midiNote]
		if (!voice || !Number.isFinite(velocity) || velocity <= 0) {
			return Promise.resolve()
		}
		return this.trigger(voice, Math.min(127, velocity) / 127, at)
	}

	allNotesOff(): void {
		this.generation++
		this.node?.port.postMessage({ type: "panic" })
	}

	destroy(): void {
		if (this.destroyed) {
			return
		}
		this.destroyed = true
		this.allNotesOff()
		this.node?.port.postMessage({ type: "destroy" })
		this.node?.disconnect()
		this.node?.port.close()
		this.node = undefined
		this.output.disconnect()
	}
}
