import { describe, expect, it } from "vitest"
import {
	createDefaultTR808Settings,
	resolveTR808Kit,
	TR808_KIT_LIST,
	TR808_VOICE_PRESETS,
	registerTR808Processor,
	TR808_MIDI_NOTE_MAP,
	TR808_PARAMETERS,
	TR808_PRESETS,
	TR808_PRESET_LIST,
	TR808_VOICES,
	type TR808ParameterKey,
	type TR808Settings,
	type TR808VoiceId
} from "../index.ts"

interface ProcessorInstance {
	port: {
		onmessage: ((event: { data: unknown }) => void) | null
		postMessage: (msg: unknown) => void
	}
	process(
		inputs: Float32Array[][],
		outputs: Float32Array[][],
		parameters: Record<string, Float32Array>
	): boolean
}

function createTestProcessor(fs = 48000): ProcessorInstance {
	const g = globalThis as unknown as Record<string, unknown>
	const prevBase = g.AudioWorkletProcessor
	const prevRegister = g.registerProcessor
	const prevSampleRate = g.sampleRate

	let RegisteredCtor: (new () => ProcessorInstance) | undefined
	g.sampleRate = fs
	g.AudioWorkletProcessor = class MockAudioWorkletProcessor {
		port = {
			onmessage: null as ((event: { data: unknown }) => void) | null,
			postMessage() {}
		}
	}
	g.registerProcessor = (_name: string, ctor: new () => ProcessorInstance) => {
		RegisteredCtor = ctor
	}

	try {
		registerTR808Processor(TR808_PARAMETERS)
		if (!RegisteredCtor) {
			throw new Error("TR808Processor was not registered")
		}
		return new RegisteredCtor()
	} finally {
		g.AudioWorkletProcessor = prevBase
		g.registerProcessor = prevRegister
		g.sampleRate = prevSampleRate
	}
}

function makeParams(overrides: Partial<TR808Settings> = {}): Record<string, Float32Array> {
	const merged = { ...createDefaultTR808Settings(), ...overrides }
	const map: Record<string, Float32Array> = {}
	for (const key of Object.keys(TR808_PARAMETERS) as TR808ParameterKey[]) {
		map[key] = new Float32Array([merged[key]])
	}
	return map
}

function renderAudio(
	proc: ProcessorInstance,
	totalFrames: number,
	overrides: Partial<TR808Settings> = {}
): { left: Float32Array; right: Float32Array } {
	const left = new Float32Array(totalFrames)
	const right = new Float32Array(totalFrames)
	const params = makeParams(overrides)
	const block = 128

	for (let offset = 0; offset < totalFrames; offset += block) {
		const size = Math.min(block, totalFrames - offset)
		const outL = new Float32Array(size)
		const outR = new Float32Array(size)
		proc.process([], [[outL, outR]], params)
		left.set(outL, offset)
		right.set(outR, offset)
	}
	return { left, right }
}

function peakAbs(buf: Float32Array, start = 0, end = buf.length): number {
	let max = 0
	for (let i = start; i < end; i++) {
		const v = Math.abs(buf[i])
		if (v > max) max = v
	}
	return max
}

function rms(buf: Float32Array, start = 0, end = buf.length): number {
	let sum = 0
	const n = Math.max(1, end - start)
	for (let i = start; i < end; i++) {
		sum += buf[i] * buf[i]
	}
	return Math.sqrt(sum / n)
}

describe("Roland TR-808 DSP Processor", () => {
	it("synthesizes all 16 voices cleanly with finite, non-silent output", () => {
		const fs = 48000
		for (const voice of TR808_VOICES) {
			const proc = createTestProcessor(fs)
			proc.port.onmessage?.({ data: { type: "trigger", voice: voice.id, velocity: 0.9 } })
			const { left, right } = renderAudio(proc, Math.round(fs * 0.25))

			expect(left.every(Number.isFinite)).toBe(true)
			expect(right.every(Number.isFinite)).toBe(true)
			const peak = Math.max(peakAbs(left), peakAbs(right))
			expect(peak, `${voice.id} should be audible`).toBeGreaterThan(0.03)
			expect(peak, `${voice.id} should stay within headroom`).toBeLessThanOrEqual(1.2)
		}
	})

	// Expected values below were measured on recordings of a real TR-808: see docs/CALIBRATION.md.
	const clean = { volume: 0.5, bdLevel: 1, sdLevel: 1 }
	const hit = (voice: TR808VoiceId, sec: number, settings: Partial<TR808Settings>, fs = 48000) => {
		const proc = createTestProcessor(fs)
		proc.port.onmessage?.({ data: { type: "trigger", voice, velocity: 1 } })
		return renderAudio(proc, Math.round(fs * sec), { ...clean, ...settings }).left
	}
	/** Magnitude of one frequency (Hann-windowed DFT bin). */
	const level = (x: Float32Array, hz: number, fs: number, from: number, to: number) => {
		let re = 0
		let im = 0
		const [a, b] = [Math.round(from * fs), Math.round(to * fs)]
		for (let i = a; i < b; i++) {
			const w = x[i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * (i - a)) / (b - a)))
			re += w * Math.cos((2 * Math.PI * hz * i) / fs)
			im += w * Math.sin((2 * Math.PI * hz * i) / fs)
		}
		return Math.hypot(re, im) / (b - a)
	}
	/** Amplitude time constant between two windows of the tail. */
	const decayTime = (x: Float32Array, fs: number, t1: number, t2: number, width: number) => {
		const at = (t: number) => rms(x, Math.round(t * fs), Math.round((t + width) * fs))
		return (t2 - t1) / Math.log(at(t1) / at(t2))
	}

	it.each([44100, 48000, 96000])("kick matches the measured pitch sweep at %i Hz", (fs) => {
		const x = hit("bd", 0.7, { bdDecay: 0.75 }, fs)
		const crossings: number[] = []
		for (let i = 1; i < x.length; i++) if (x[i - 1] <= 0 && x[i] > 0) crossings.push(i / fs)
		const cycle = crossings.slice(1).map((t, i) => 1 / (t - crossings[i]))
		const real = [63.1, 57.3, 54.7, 53.1, 52, 51.2, 50.6, 50.2]
		const start = cycle.findIndex((hz) => hz < 80)
		real.forEach((hz, i) => expect(Math.abs(cycle[start + i] - hz)).toBeLessThan(1.5))
	})

	it("kick decay follows the measured knob positions", () => {
		for (const [bdDecay, sec] of [[0.25, 0.049], [0.75, 0.29], [1, 0.52]] as const) {
			const x = hit("bd", 0.6, { bdDecay })
			const measured = decayTime(x, 48000, 0.12, bdDecay < 0.5 ? 0.2 : 0.42, 0.0403)
			expect(measured / sec).toBeGreaterThan(0.85)
			expect(measured / sec).toBeLessThan(1.15)
		}
	})

	it("kick body is a clean sine, and Tone leaves it alone", () => {
		const x = hit("bd", 0.8, { bdDecay: 1, bdTone: 1 })
		const fundamental = level(x, 49.7, 48000, 0.4, 0.8)
		expect(level(x, 149.1, 48000, 0.4, 0.8) / fundamental).toBeLessThan(0.01)
		const dark = hit("bd", 0.8, { bdDecay: 1, bdTone: 0 })
		const ratio = rms(x, 9600, 28800) / rms(dark, 9600, 28800)
		expect(ratio).toBeGreaterThan(0.9)
		expect(ratio).toBeLessThan(1.2)
	})

	it("snare shells ring at 172 and 340 Hz and Tone balances them", () => {
		const balance = (sdTone: number) => {
			const x = hit("sd", 0.2, { sdTone, sdSnappy: 0 })
			return level(x, 340, 48000, 0.003, 0.05) / level(x, 172.1, 48000, 0.003, 0.05)
		}
		expect(balance(0)).toBeLessThan(0.2)
		expect(balance(1)).toBeGreaterThan(1)
		const x = hit("sd", 0.2, { sdTone: 0, sdSnappy: 0 })
		expect(decayTime(x, 48000, 0.04, 0.1, 0.0232)).toBeCloseTo(0.0285, 2)
	})

	it("snare wires sit between 2 and 6 kHz and outlast the attack", () => {
		const wires = hit("sd", 0.2, { sdSnappy: 1 })
		const shell = hit("sd", 0.2, { sdSnappy: 0 })
		const noise = wires.map((v, i) => v - shell[i])
		const band = (lo: number, hi: number) => {
			let sum = 0
			for (let hz = lo; hz < hi; hz += 50) sum += level(noise, hz, 48000, 0, 0.1) ** 2
			return sum
		}
		const total = band(100, 16000)
		expect(band(2000, 6500) / total).toBeGreaterThan(0.5)
		expect(band(100, 1000) / total).toBeLessThan(0.03)
		expect(rms(noise, 2400, 3360)).toBeGreaterThan(rms(noise, 480, 960) * 0.15)
	})

	it("accepts absolute frame times on the worklet clock", () => {
		const g = globalThis as unknown as Record<string, unknown>
		g.currentFrame = 1000
		try {
			const proc = createTestProcessor()
			proc.port.onmessage?.({ data: { type: "trigger", voice: "bd", velocity: 1, atFrame: 1300 } })
			const { left } = renderAudio(proc, 1024)
			expect(peakAbs(left, 0, 300)).toBe(0)
			expect(peakAbs(left, 300, 400)).toBeGreaterThan(0.05)
		} finally {
			delete g.currentFrame
		}
	})

	it("keeps sound presets inside the parameter ranges and links every groove to one", () => {
		const sounds = [
			...TR808_KIT_LIST.map((kit) => resolveTR808Kit(kit.id)),
			...Object.values(TR808_VOICE_PRESETS).flatMap((list) => list!.map((p) => p.settings))
		]
		for (const sound of sounds) {
			for (const [key, value] of Object.entries(sound)) {
				const def = TR808_PARAMETERS[key as TR808ParameterKey]
				expect(value).toBeGreaterThanOrEqual(def.minValue)
				expect(value).toBeLessThanOrEqual(def.maxValue)
			}
		}
		for (const groove of TR808_PRESET_LIST) {
			expect(TR808_KIT_LIST.some((kit) => kit.id === groove.kit)).toBe(true)
		}
	})

	it("instability changes quick hat repeats progressively and is off by default", () => {
		const fs = 48000
		expect(createDefaultTR808Settings().instability).toBe(0)
		/** Closed hats every `gap` seconds; returns the level of each hit. */
		const roll = (instability: number, gap: number) => {
			const proc = createTestProcessor(fs)
			return Array.from({ length: 8 }, () => {
				proc.port.onmessage?.({ data: { type: "trigger", voice: "ch", velocity: 0.8 } })
				const { left } = renderAudio(proc, Math.round(fs * gap), { ...clean, instability })
				expect(left.every(Number.isFinite)).toBe(true)
				return { attack: rms(left, 0, 480), tail: rms(left, 1440, 2400) }
			})
		}
		const mean = (hits: { attack: number; tail: number }[]) =>
			hits.slice(2).reduce((sum, h) => sum + h.tail / h.attack, 0) / (hits.length - 2)
		// Fast repeats sustain more relative to their attack than well-spaced ones.
		expect(mean(roll(1, 0.06)) / mean(roll(1, 0.8))).toBeGreaterThan(1.15)
		expect(mean(roll(0, 0.06)) / mean(roll(0, 0.8))).toBeLessThan(1.15)
	})

	it("kits leave instability alone", () => {
		for (const kit of TR808_KIT_LIST) expect(resolveTR808Kit(kit.id)).not.toHaveProperty("instability")
	})

	it("enforces hardware Q23 choke when Closed Hi-Hat interrupts Open Hi-Hat", () => {
		const fs = 48000
		const openProc = createTestProcessor(fs)
		openProc.port.onmessage?.({ data: { type: "trigger", voice: "oh", velocity: 0.9 } })
		const openOnly = renderAudio(openProc, Math.round(fs * 0.35), {
			ohDecay: 0.95,
			stereoSpread: 0
		})

		const chokedProc = createTestProcessor(fs)
		chokedProc.port.onmessage?.({ data: { type: "trigger", voice: "oh", velocity: 0.9 } })
		renderAudio(chokedProc, Math.round(fs * 0.03), { ohDecay: 0.95, stereoSpread: 0 })
		chokedProc.port.onmessage?.({ data: { type: "trigger", voice: "ch", velocity: 0.9 } })
		const afterChoke = renderAudio(chokedProc, Math.round(fs * 0.32), {
			ohDecay: 0.95,
			stereoSpread: 0
		})

		const openLateRms = rms(openOnly.left, Math.round(fs * 0.22), Math.round(fs * 0.32))
		const chokedLateRms = rms(afterChoke.left, Math.round(fs * 0.19), Math.round(fs * 0.29))
		expect(openLateRms).toBeGreaterThan(0.01)
		expect(chokedLateRms).toBeLessThan(openLateRms * 0.15)
	})

	it("scales output with common trigger accent voltage (4V..14V)", () => {
		const fs = 48000
		const softProc = createTestProcessor(fs)
		softProc.port.onmessage?.({ data: { type: "trigger", voice: "sd", velocity: 0.3 } })
		const soft = renderAudio(softProc, Math.round(fs * 0.1), { accent: 0.8, stereoSpread: 0 })

		const hardProc = createTestProcessor(fs)
		hardProc.port.onmessage?.({ data: { type: "trigger", voice: "sd", velocity: 1.0 } })
		const hard = renderAudio(hardProc, Math.round(fs * 0.1), { accent: 0.8, stereoSpread: 0 })

		expect(peakAbs(hard.left)).toBeGreaterThan(peakAbs(soft.left) * 1.25)
	})

	it("supports sample-accurate scheduled triggers via offsetFrames", () => {
		const fs = 48000
		const proc = createTestProcessor(fs)
		proc.port.onmessage?.({
			data: { type: "trigger", voice: "bd", velocity: 0.9, offsetFrames: 256 }
		})
		const { left } = renderAudio(proc, 1024, { stereoSpread: 0 })
		expect(peakAbs(left, 0, 256)).toBe(0)
		expect(peakAbs(left, 256, 512)).toBeGreaterThan(0.05)
	})

	it("remains numerically stable across 44.1 kHz and 96 kHz sample rates", () => {
		for (const fs of [44100, 96000]) {
			const proc = createTestProcessor(fs)
			for (const id of ["bd", "sd", "cp", "cb", "cy", "oh"] as TR808VoiceId[]) {
				proc.port.onmessage?.({ data: { type: "trigger", voice: id, velocity: 1.0 } })
			}
			const { left, right } = renderAudio(proc, Math.round(fs * 0.2))
			expect(left.every(Number.isFinite)).toBe(true)
			expect(right.every(Number.isFinite)).toBe(true)
			expect(peakAbs(left)).toBeGreaterThan(0.1)
		}
	})

	it("provides valid classic presets and complete GM/808 MIDI mappings", () => {
		expect(TR808_PRESET_LIST.length).toBeGreaterThanOrEqual(10)
		expect(TR808_PRESETS["planet-rock"]).toBeDefined()
		expect(TR808_PRESETS["sexual-healing"]).toBeDefined()
		expect(TR808_PRESETS["miami-bass"]).toBeDefined()
		for (const preset of TR808_PRESET_LIST) {
			expect(preset.bpm).toBeGreaterThanOrEqual(60)
			for (const steps of Object.values(preset.pattern)) {
				expect(steps?.length).toBe(16)
			}
		}
		for (const voice of TR808_VOICES) {
			expect(TR808_MIDI_NOTE_MAP[voice.midiNote]).toBe(voice.id)
		}
	})
})
