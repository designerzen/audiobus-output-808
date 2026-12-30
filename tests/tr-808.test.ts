import { describe, expect, it } from "vitest"
import {
	createDefaultTR808Settings,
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

function estimateFreqZeroCrossings(
	buf: Float32Array,
	fs: number,
	start: number,
	end: number
): number {
	let crossings = 0
	for (let i = start + 1; i < end; i++) {
		if ((buf[i - 1] <= 0 && buf[i] > 0) || (buf[i - 1] >= 0 && buf[i] < 0)) {
			crossings++
		}
	}
	return crossings / (2 * ((end - start) / fs))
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

	it("models Bass Drum ~56 Hz bridged-T fundamental, Q43 attack pitch-sigh, and VR6 decay", () => {
		const fs = 48000
		const proc = createTestProcessor(fs)
		proc.port.onmessage?.({ data: { type: "trigger", voice: "bd", velocity: 0.95 } })
		const { left } = renderAudio(proc, Math.round(fs * 0.4), {
			bdDecay: 0.75,
			bdTone: 0.5,
			bdTuning: 0,
			stereoSpread: 0
		})

		const attackHz = estimateFreqZeroCrossings(left, fs, 0, Math.round(fs * 0.015))
		const tailHz = estimateFreqZeroCrossings(
			left,
			fs,
			Math.round(fs * 0.06),
			Math.round(fs * 0.26)
		)
		expect(tailHz).toBeGreaterThan(48)
		expect(tailHz).toBeLessThan(65)
		expect(attackHz).toBeGreaterThan(tailHz * 1.25)

		const shortProc = createTestProcessor(fs)
		shortProc.port.onmessage?.({ data: { type: "trigger", voice: "bd", velocity: 0.95 } })
		const shortBuf = renderAudio(shortProc, Math.round(fs * 0.4), {
			bdDecay: 0.1,
			stereoSpread: 0
		})

		expect(rms(left, Math.round(fs * 0.2), Math.round(fs * 0.35))).toBeGreaterThan(
			rms(shortBuf.left, Math.round(fs * 0.2), Math.round(fs * 0.35)) * 2.5
		)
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
