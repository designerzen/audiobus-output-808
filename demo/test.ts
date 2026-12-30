import {
	createDefaultTR808Settings,
	registerTR808Processor,
	TR808_PARAMETERS,
	TR808_VOICES,
	TR808Engine,
	type TR808ParameterKey
} from "../index.ts"

let engine: TR808Engine | undefined
let analyser: AnalyserNode | undefined
let scopeData: Float32Array<ArrayBuffer> | undefined

function ensureAudio(): TR808Engine {
	if (engine) return engine
	const ctx = new AudioContext()
	engine = new TR808Engine(ctx, ctx.destination)
	analyser = ctx.createAnalyser()
	analyser.fftSize = 2048
	engine.output.connect(analyser)
	scopeData = new Float32Array(new ArrayBuffer(analyser.fftSize * 4))
	return engine
}

const voiceGrid = document.querySelector<HTMLElement>("#voice-grid")!
for (const voice of TR808_VOICES) {
	const card = document.createElement("div")
	card.className = "voice-card"
	card.innerHTML = `
		<div class="voice-card-head">
			<strong>${voice.shortName} · ${voice.name}</strong>
			<span>MIDI ${voice.midiNote}</span>
		</div>
		<div class="vel-row">
			<button type="button" class="vel-btn" data-vel="0.3">Soft 4V</button>
			<button type="button" class="vel-btn" data-vel="0.72">Norm 9V</button>
			<button type="button" class="vel-btn accent" data-vel="1.0">Acc 14V</button>
		</div>
	`
	for (const btn of card.querySelectorAll<HTMLButtonElement>(".vel-btn")) {
		btn.addEventListener("click", () => {
			void ensureAudio().trigger(voice.id, Number(btn.dataset.vel))
		})
	}
	voiceGrid.append(card)
}

document.querySelector("#run-all-voices")?.addEventListener("click", async () => {
	const eng = ensureAudio()
	await eng.initialize()
	const start = eng.context.currentTime + 0.05
	TR808_VOICES.forEach((voice, idx) => {
		void eng.trigger(voice.id, 0.9, start + idx * 0.24)
	})
})

document.querySelector("#test-choke")?.addEventListener("click", async () => {
	const eng = ensureAudio()
	eng.configure({ ohDecay: 0.9 })
	await eng.initialize()
	const now = eng.context.currentTime + 0.04
	void eng.trigger("oh", 0.95, now)
	void eng.trigger("ch", 0.95, now + 0.16)
})

document.querySelector("#test-retrigger")?.addEventListener("click", async () => {
	const eng = ensureAudio()
	eng.configure({ bdDecay: 0.85, bdTone: 0.55 })
	await eng.initialize()
	const now = eng.context.currentTime + 0.04
	void eng.trigger("bd", 0.95, now)
	void eng.trigger("bd", 1.0, now + 0.18)
	void eng.trigger("bd", 0.85, now + 0.36)
})

// Real-time oscilloscope
const scopeCanvas = document.querySelector<HTMLCanvasElement>("#lab-scope")!
const scopeCtx = scopeCanvas.getContext("2d")!
function drawScope() {
	requestAnimationFrame(drawScope)
	const w = scopeCanvas.width
	const h = scopeCanvas.height
	scopeCtx.fillStyle = "#0b0d10"
	scopeCtx.fillRect(0, 0, w, h)
	scopeCtx.strokeStyle = "rgba(230,184,48,0.16)"
	scopeCtx.beginPath()
	scopeCtx.moveTo(0, h / 2)
	scopeCtx.lineTo(w, h / 2)
	scopeCtx.stroke()
	if (!analyser || !scopeData) return
	analyser.getFloatTimeDomainData(scopeData)
	scopeCtx.strokeStyle = "#e37625"
	scopeCtx.lineWidth = 2
	scopeCtx.beginPath()
	for (let i = 0; i < scopeData.length; i++) {
		const x = (i / (scopeData.length - 1)) * w
		const y = h / 2 - scopeData[i] * (h * 0.44)
		if (i === 0) scopeCtx.moveTo(x, y)
		else scopeCtx.lineTo(x, y)
	}
	scopeCtx.stroke()
}
requestAnimationFrame(drawScope)

// In-browser offline DSP diagnostic suite
document.querySelector("#run-diagnostics")?.addEventListener("click", () => {
	const container = document.querySelector<HTMLElement>("#diag-results")!
	container.innerHTML = ""

	const fs = 48000
	const g = globalThis as unknown as Record<string, unknown>
	let Ctor: (new () => {
		port: { onmessage: ((e: { data: unknown }) => void) | null }
		process(i: Float32Array[][], o: Float32Array[][], p: Record<string, Float32Array>): boolean
	}) | undefined
	const prevBase = g.AudioWorkletProcessor
	const prevReg = g.registerProcessor
	const prevFs = g.sampleRate
	g.sampleRate = fs
	g.AudioWorkletProcessor = class {
		port = { onmessage: null, postMessage() {} }
	}
	g.registerProcessor = (_n: string, c: typeof Ctor) => {
		Ctor = c
	}
	try {
		registerTR808Processor(TR808_PARAMETERS)
	} finally {
		g.AudioWorkletProcessor = prevBase
		g.registerProcessor = prevReg
		g.sampleRate = prevFs
	}

	const addResult = (label: string, pass: boolean, detail: string) => {
		const item = document.createElement("div")
		item.className = `diag-item ${pass ? "pass" : "fail"}`
		item.innerHTML = `<span><strong>${label}</strong></span><span>${pass ? "PASS" : "FAIL"} · ${detail}</span>`
		container.append(item)
	}

	if (!Ctor) {
		addResult("Worklet Registration", false, "Failed to register")
		return
	}

	const defaults = createDefaultTR808Settings()
	const makeParams = () => {
		const p: Record<string, Float32Array> = {}
		for (const k of Object.keys(TR808_PARAMETERS) as TR808ParameterKey[]) {
			p[k] = new Float32Array([defaults[k]])
		}
		return p
	}

	let audibleVoices = 0
	for (const voice of TR808_VOICES) {
		const proc = new Ctor()
		proc.port.onmessage?.({ data: { type: "trigger", voice: voice.id, velocity: 0.9 } })
		const params = makeParams()
		let peak = 0
		for (let b = 0; b < 40; b++) {
			const outL = new Float32Array(128)
			const outR = new Float32Array(128)
			proc.process([], [[outL, outR]], params)
			for (let i = 0; i < 128; i++) {
				peak = Math.max(peak, Math.abs(outL[i]))
			}
		}
		if (peak > 0.03 && Number.isFinite(peak)) audibleVoices++
	}
	addResult("All 16 Voices Audible & Finite", audibleVoices === 16, `${audibleVoices}/16`)

	// BD frequency check
	const bdProc = new Ctor()
	bdProc.port.onmessage?.({ data: { type: "trigger", voice: "bd", velocity: 0.95 } })
	const bdParams = makeParams()
	bdParams.bdDecay[0] = 0.75
	const total = 16000
	const buf = new Float32Array(total)
	for (let off = 0; off < total; off += 128) {
		const l = new Float32Array(128)
		const r = new Float32Array(128)
		bdProc.process([], [[l, r]], bdParams)
		buf.set(l.subarray(0, Math.min(128, total - off)), off)
	}
	let zc = 0
	for (let i = 3001; i < 12000; i++) {
		if ((buf[i - 1] <= 0 && buf[i] > 0) || (buf[i - 1] >= 0 && buf[i] < 0)) zc++
	}
	const estHz = zc / (2 * ((12000 - 3000) / fs))
	addResult("BD Bridged-T Fundamental", estHz > 48 && estHz < 65, `${estHz.toFixed(1)} Hz`)
})
