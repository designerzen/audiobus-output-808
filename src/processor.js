/**
 * Roland TR-808 Rhythm Composer — Physically-Informed WebAudio AudioWorkletProcessor
 *
 * Implements circuit-derived models of all 16 TR-808 voices using:
 * - TPT/ZDF Bridged-T resonators (unconditionally stable under audio-rate pitch modulation)
 * - DAFx-14 Bass Drum pulse shaper H_ps(s), diode clamping, and Q43 transient pitch-sigh
 * - ICMC/SMC-14 6-oscillator HD14584 Schmitt-trigger metallic bank (PolyBLEP)
 * - ICMC/SMC-14 asymmetric Swing-Type VCA nonlinearities
 * - AES-2014 Cowbell dual-oscillator active BPF & two-stage RC decay
 * - Multi-burst (~10.5 ms) + reverb-tail Hand Clap circuit
 * - Hardware Open/Closed Hi-Hat Q23 choke interaction
 * - Common 1 ms trigger pulse scaled from +4 V (unaccented) to +14 V (accented)
 *
 * Self-contained factory so it can be serialized via .toString() into loadCaptureWorklet().
 */
export default function registerTR808Processor(definitions) {
	const ANTI_DENORMAL = 1e-24

	// Nominal 6-oscillator Schmitt trigger frequencies (Hz) from TR-808 Service Notes & SPICE
	const METALLIC_FREQS = [800.0, 540.0, 522.7, 369.6, 304.4, 205.3]
	// Slight HD14584 hysteresis duty-cycle offsets around 0.5
	const METALLIC_DUTY = [0.5, 0.495, 0.508, 0.492, 0.505, 0.497]

	// Stereo pan positions (-1..1) scaled by stereoSpread parameter
	const VOICE_PAN = {
		bd: 0.0,
		sd: 0.0,
		lt: -0.45,
		mt: 0.05,
		ht: 0.45,
		lc: -0.5,
		mc: 0.0,
		hc: 0.5,
		rs: -0.25,
		cl: 0.25,
		cp: 0.15,
		ma: 0.35,
		cb: -0.3,
		cy: 0.4,
		oh: -0.35,
		ch: -0.35
	}

	// Standard GM / TR-808 MIDI note map
	const MIDI_TO_VOICE = {
		35: "bd",
		36: "bd",
		37: "rs",
		38: "sd",
		39: "cp",
		40: "sd",
		41: "lt",
		42: "ch",
		43: "lt",
		44: "ch",
		45: "lt",
		46: "oh",
		47: "mt",
		48: "mt",
		49: "cy",
		50: "ht",
		51: "cy",
		52: "cy",
		55: "cy",
		56: "cb",
		57: "cy",
		62: "hc",
		63: "mc",
		64: "lc",
		70: "ma",
		75: "cl"
	}

	/** PolyBLEP residual for band-limited square wave transitions. */
	function polyBlep(t, dt) {
		if (t < dt) {
			const x = t / dt
			return x + x - x * x - 1.0
		}
		if (t > 1.0 - dt) {
			const x = (t - 1.0) / dt
			return x * x + x + x + 1.0
		}
		return 0.0
	}

	/**
	 * Zero-Delay Feedback Topology-Preserving Transform State-Variable Filter (TPT-SVF).
	 * Models bridged-T resonators, active BPFs, and multi-pole HPFs with unconditional
	 * stability under audio-rate frequency and Q modulation.
	 */
	class TptSvf {
		ic1 = 0
		ic2 = 0
		g = 0.01
		k = 1.0
		a1 = 0
		a2 = 0
		a3 = 0

		set(freq, q, fs) {
			const fc = Math.max(10, Math.min(freq, fs * 0.45))
			this.g = Math.tan((Math.PI * fc) / fs)
			this.k = 1.0 / Math.max(0.15, q)
			this.a1 = 1.0 / (1.0 + this.g * (this.g + this.k))
			this.a2 = this.g * this.a1
			this.a3 = this.g * this.a2
		}

		process(x) {
			const v3 = x - this.ic2
			const v1 = this.a1 * this.ic1 + this.a2 * v3
			const v2 = this.ic2 + this.a2 * this.ic1 + this.a3 * v3
			this.ic1 = 2.0 * v1 - this.ic1 + ANTI_DENORMAL
			this.ic2 = 2.0 * v2 - this.ic2 - ANTI_DENORMAL
			return { lp: v2, bp: v1, hp: x - this.k * v1 - v2 }
		}

		bp(x) {
			const v3 = x - this.ic2
			const v1 = this.a1 * this.ic1 + this.a2 * v3
			const v2 = this.ic2 + this.a2 * this.ic1 + this.a3 * v3
			this.ic1 = 2.0 * v1 - this.ic1 + ANTI_DENORMAL
			this.ic2 = 2.0 * v2 - this.ic2 - ANTI_DENORMAL
			return v1
		}

		hp(x) {
			const v3 = x - this.ic2
			const v1 = this.a1 * this.ic1 + this.a2 * v3
			const v2 = this.ic2 + this.a2 * this.ic1 + this.a3 * v3
			this.ic1 = 2.0 * v1 - this.ic1 + ANTI_DENORMAL
			this.ic2 = 2.0 * v2 - this.ic2 - ANTI_DENORMAL
			return x - this.k * v1 - v2
		}

		reset() {
			this.ic1 = 0
			this.ic2 = 0
		}
	}

	/** 1-pole TPT RC filter (lowpass / highpass). */
	class OnePole {
		s = 0
		g = 0.1

		set(freq, fs) {
			const fc = Math.max(5, Math.min(freq, fs * 0.45))
			const wd = Math.tan((Math.PI * fc) / fs)
			this.g = wd / (1.0 + wd)
		}

		lp(x) {
			const v = (x - this.s) * this.g
			const y = v + this.s
			this.s = y + v + ANTI_DENORMAL
			return y
		}

		hp(x) {
			return x - this.lp(x)
		}

		reset() {
			this.s = 0
		}
	}

	/**
	 * Asymmetric Swing-Type VCA (Werner, Abel, Smith, ICMC/SMC-14).
	 * Models the single-BJT common-emitter amplifier whose collector supply
	 * is driven directly by the envelope voltage V_env, producing authentic
	 * asymmetric rail compression as the envelope decays.
	 */
	function swingVca(x, env) {
		if (env <= 1e-6) return 0
		const driven = x * env
		const bound = driven >= 0 ? env * 1.18 : env * 0.84
		return bound * Math.tanh(driven / (bound + 1e-6))
	}

	/**
	 * Fast deterministic xorshift32 PRNG modeling the 2SC828 reverse-biased
	 * emitter-base junction white noise source (shared across SD, CP, MA).
	 */
	class AnalogNoise {
		state = 0x13579bdf
		lpf = new OnePole()

		constructor(fs) {
			this.lpf.set(Math.min(18500, fs * 0.44), fs)
		}

		next() {
			let x = this.state
			x ^= x << 13
			x ^= x >>> 17
			x ^= x << 5
			this.state = x >>> 0
			const white = (this.state / 2147483648.0) - 1.0
			return this.lpf.lp(white)
		}
	}

	/**
	 * 6-Oscillator Hex Schmitt Trigger Bank (HD14584).
	 * Free-running phases prevent artificial repetition across consecutive hits.
	 */
	class MetallicBank {
		phases = [0.0, 0.17, 0.39, 0.61, 0.78, 0.91]
		incs = [0, 0, 0, 0, 0, 0]

		constructor(fs) {
			for (let i = 0; i < 6; i++) {
				this.incs[i] = METALLIC_FREQS[i] / fs
			}
		}

		next() {
			let cowbellSum = 0
			let fullSum = 0
			for (let i = 0; i < 6; i++) {
				let p = this.phases[i] + this.incs[i]
				if (p >= 1.0) p -= 1.0
				this.phases[i] = p
				const dt = this.incs[i]
				const duty = METALLIC_DUTY[i]
				let sq = p < duty ? 1.0 : -1.0
				sq += polyBlep(p, dt)
				let p2 = p - duty
				if (p2 < 0) p2 += 1.0
				sq -= polyBlep(p2, dt)
				if (i < 2) cowbellSum += sq
				fullSum += sq
			}
			return { cowbell: cowbellSum * 0.5, all6: fullSum * (1.0 / 6.0) }
		}
	}

	/**
	 * 1. BASS DRUM (BD) — Werner, Abel, Smith (DAFx-14)
	 * - 1 ms common trigger pulse (4V..14V) -> pulse shaper H_ps(s) + diode clamping
	 * - Q43 attack transistor momentarily shorts R165 for ~6 ms -> signature pitch sigh
	 * - Bridged-T resonator (C41=C42=15nF, nominal 56 Hz, VR6 decay Q control)
	 * - VR5 Tone 1st-order LPF + subtle op-amp soft clipping
	 */
	class BassDrumVoice {
		bridgedT = new TptSvf()
		pulseShaper = new OnePole()
		toneLpf = new OnePole()
		dcBlock = new OnePole()
		trigSamples = 0
		trigVolts = 0
		pitchEnv = 0
		active = false

		constructor(fs) {
			this.fs = fs
			// H_ps(s): R162=4.7k, R163=33k, C40=1uF -> fc ~ 4.8 Hz highpass differentiation
			this.pulseShaper.set(42.0, fs)
			this.dcBlock.set(16.0, fs)
			this.toneLpf.set(600.0, fs)
			this.bridgedT.set(56.0, 45.0, fs)
		}

		trigger(volts) {
			this.trigSamples = Math.max(1, Math.round(0.001 * this.fs))
			this.trigVolts = volts
			this.pitchEnv = 1.0
			this.active = true
		}

		process(level, tone, decay, tuningSt) {
			if (!this.active) return 0
			// 1 ms trigger pulse scaled to 0.28..1.0 (representing 4V..14V)
			let vTrig = 0
			if (this.trigSamples > 0) {
				vTrig = this.trigVolts / 14.0
				this.trigSamples--
			}

			// Pulse shaper + DAFx-14 asymmetric diode clamping
			const vPlus = this.pulseShaper.hp(vTrig)
			const vShaped = vPlus >= 0 ? vPlus : 0.71 * (Math.exp(Math.max(vPlus, -12)) - 1.0)

			// Q43 transient pitch-sweep (~6 ms fast drop + subtle ~35 ms body settle)
			const pitchDecay = Math.exp(-1.0 / (0.0065 * this.fs))
			this.pitchEnv *= pitchDecay

			const baseFreq = 56.0 * Math.pow(2.0, tuningSt / 12.0)
			const fc = baseFreq * (1.0 + 1.38 * this.pitchEnv)
			// VR6 (500k linear) controls bridged-T Q from ~14 (short thump) to ~240 (long 808 sub)
			const q = 14.0 * Math.pow(17.5, decay)
			this.bridgedT.set(fc, q, this.fs)

			// Feed shaped trigger + subtle retrigger click into continuous bridged-T state
			const excitation = vShaped * 2.4 + vTrig * 0.45
			let y = this.bridgedT.bp(excitation)

			// VR5 Tone low-pass filter (110 Hz .. 1800 Hz exponential sweep)
			const toneHz = 110.0 * Math.pow(16.5, tone)
			this.toneLpf.set(toneHz, this.fs)
			y = this.toneLpf.lp(y)

			// Op-amp output headroom soft saturation
			y = Math.tanh(y * 1.45) * 0.95
			y = this.dcBlock.hp(y)

			// Sleep detection when ring dies below -100 dB
			if (
				this.trigSamples === 0 &&
				this.pitchEnv < 1e-5 &&
				Math.abs(this.bridgedT.ic1) < 1e-6 &&
				Math.abs(this.bridgedT.ic2) < 1e-6
			) {
				this.active = false
			}
			return y * level * 1.25
		}

		reset() {
			this.bridgedT.reset()
			this.pulseShaper.reset()
			this.toneLpf.reset()
			this.dcBlock.reset()
			this.trigSamples = 0
			this.pitchEnv = 0
			this.active = false
		}
	}

	/**
	 * 2. SNARE DRUM (SD)
	 * - Dual parallel bridged-T resonators (~180 Hz lower shell, ~330 Hz upper shell)
	 * - Tone pot crossfades lower/upper shell balance
	 * - Shared white noise -> 2-pole HPF (~2.2 kHz) -> exponential envelope -> Swing VCA (Snappy)
	 */
	class SnareDrumVoice {
		lowT = new TptSvf()
		highT = new TptSvf()
		noiseHpf = new TptSvf()
		trigSamples = 0
		trigVolts = 0
		noiseEnv = 0
		pitchEnv = 0
		active = false

		constructor(fs) {
			this.fs = fs
			this.lowT.set(180.0, 14.0, fs)
			this.highT.set(330.0, 12.0, fs)
			this.noiseHpf.set(2200.0, 0.85, fs)
		}

		trigger(volts) {
			this.trigSamples = Math.max(1, Math.round(0.001 * this.fs))
			this.trigVolts = volts
			this.noiseEnv = Math.min(1.3, (volts / 14.0) * 1.15)
			this.pitchEnv = 1.0
			this.active = true
		}

		process(level, tone, snappy, noise) {
			if (!this.active) return 0
			let pulse = 0
			if (this.trigSamples > 0) {
				pulse = (this.trigVolts / 14.0) * 0.95
				this.trigSamples--
			}

			this.pitchEnv *= Math.exp(-1.0 / (0.005 * this.fs))
			this.lowT.set(180.0 * (1.0 + 0.25 * this.pitchEnv), 15.0, this.fs)
			this.highT.set(330.0 * (1.0 + 0.2 * this.pitchEnv), 13.0, this.fs)

			const bodyLow = this.lowT.bp(pulse)
			const bodyHigh = this.highT.bp(pulse)
			// Tone pot blends lower and upper shell resonators
			const body = bodyLow * (1.0 - tone * 0.55) + bodyHigh * (0.45 + tone * 0.75)

			// Snappy noise path with Swing-type VCA
			this.noiseEnv *= Math.exp(-1.0 / (0.088 * this.fs))
			const hpNoise = this.noiseHpf.hp(noise)
			const snareWires = swingVca(hpNoise * 1.35, this.noiseEnv * snappy)

			const out = Math.tanh(body * 0.85 + snareWires * 0.95)

			if (
				this.trigSamples === 0 &&
				this.noiseEnv < 1e-5 &&
				Math.abs(this.lowT.ic1) < 1e-6 &&
				Math.abs(this.highT.ic1) < 1e-6
			) {
				this.active = false
			}
			return out * level * 0.95
		}

		reset() {
			this.lowT.reset()
			this.highT.reset()
			this.noiseHpf.reset()
			this.trigSamples = 0
			this.noiseEnv = 0
			this.active = false
		}
	}

	/**
	 * 3-8. TOMS (LT, MT, HT) & CONGAS (LC, MC, HC)
	 * - Bridged-T resonator with downward pitch-bend sweep on attack
	 * - Toms include a subtle pink-filtered noise attack thump; Congas ring cleaner & tighter
	 */
	class TomCongaVoice {
		bridgedT = new TptSvf()
		noiseLpf = new OnePole()
		trigSamples = 0
		trigVolts = 0
		pitchEnv = 0
		noiseEnv = 0
		active = false

		constructor(fs, baseHz, isConga) {
			this.fs = fs
			this.baseHz = baseHz
			this.isConga = isConga
			this.noiseLpf.set(isConga ? 900.0 : 520.0, fs)
			this.bridgedT.set(baseHz, isConga ? 24.0 : 28.0, fs)
		}

		trigger(volts) {
			this.trigSamples = Math.max(1, Math.round(0.001 * this.fs))
			this.trigVolts = volts
			this.pitchEnv = 1.0
			this.noiseEnv = (volts / 14.0) * (this.isConga ? 0.12 : 0.28)
			this.active = true
		}

		process(level, tuningNorm, noise) {
			if (!this.active) return 0
			let pulse = 0
			if (this.trigSamples > 0) {
				pulse = (this.trigVolts / 14.0) * 2.4
				this.trigSamples--
			}

			// Pitch-bend discharge circuit
			const bendMs = this.isConga ? 0.012 : 0.022
			this.pitchEnv *= Math.exp(-1.0 / (bendMs * this.fs))
			// Tuning pot sweeps roughly +/- 40% around nominal schematic frequency
			const tuneMult = Math.pow(2.0, (tuningNorm - 0.5) * 0.9)
			const bendAmount = this.isConga ? 0.18 : 0.42
			const fc = this.baseHz * tuneMult * (1.0 + bendAmount * this.pitchEnv)
			const q = this.isConga ? 26.0 : 32.0
			this.bridgedT.set(fc, q, this.fs)

			this.noiseEnv *= Math.exp(-1.0 / (0.024 * this.fs))
			const attackNoise = this.noiseLpf.lp(noise) * this.noiseEnv

			const body = this.bridgedT.bp(pulse + attackNoise * 0.35)
			const out = Math.tanh((body + attackNoise * 0.45) * 1.1)

			if (
				this.trigSamples === 0 &&
				this.noiseEnv < 1e-5 &&
				Math.abs(this.bridgedT.ic1) < 1e-6 &&
				Math.abs(this.bridgedT.ic2) < 1e-6
			) {
				this.active = false
			}
			return out * level * 0.95
		}

		reset() {
			this.bridgedT.reset()
			this.noiseLpf.reset()
			this.trigSamples = 0
			this.pitchEnv = 0
			this.noiseEnv = 0
			this.active = false
		}
	}

	/**
	 * 9. RIM SHOT (RS)
	 * - Dual bridged-T oscillators (~455 Hz body + ~1667 Hz metallic rim)
	 * - Sharp clipped trigger transient + 360 Hz HPF
	 */
	class RimShotVoice {
		lowT = new TptSvf()
		highT = new TptSvf()
		hpf = new OnePole()
		trigSamples = 0
		trigVolts = 0
		active = false

		constructor(fs) {
			this.fs = fs
			this.lowT.set(455.0, 14.0, fs)
			this.highT.set(1667.0, 22.0, fs)
			this.hpf.set(360.0, fs)
		}

		trigger(volts) {
			this.trigSamples = Math.max(1, Math.round(0.0006 * this.fs))
			this.trigVolts = volts
			this.active = true
		}

		process(level) {
			if (!this.active) return 0
			let pulse = 0
			if (this.trigSamples > 0) {
				pulse = (this.trigVolts / 14.0) * 3.0
				this.trigSamples--
			}

			const y1 = this.lowT.bp(pulse)
			const y2 = this.highT.bp(pulse)
			const mixed = this.hpf.hp(y1 * 0.8 + y2 * 1.15)
			const out = Math.tanh(mixed * 2.1) * 0.85

			if (
				this.trigSamples === 0 &&
				Math.abs(this.lowT.ic1) < 1e-6 &&
				Math.abs(this.highT.ic1) < 1e-6
			) {
				this.active = false
			}
			return out * level
		}

		reset() {
			this.lowT.reset()
			this.highT.reset()
			this.hpf.reset()
			this.trigSamples = 0
			this.active = false
		}
	}

	/**
	 * 10. CLAVES (CL)
	 * - High-Q single bridged-T resonator (~2500 Hz) producing dry wooden transient
	 */
	class ClavesVoice {
		bridgedT = new TptSvf()
		trigSamples = 0
		trigVolts = 0
		active = false

		constructor(fs) {
			this.fs = fs
			this.bridgedT.set(2500.0, 38.0, fs)
		}

		trigger(volts) {
			this.trigSamples = Math.max(1, Math.round(0.0005 * this.fs))
			this.trigVolts = volts
			this.active = true
		}

		process(level) {
			if (!this.active) return 0
			let pulse = 0
			if (this.trigSamples > 0) {
				pulse = (this.trigVolts / 14.0) * 2.8
				this.trigSamples--
			}

			const y = Math.tanh(this.bridgedT.bp(pulse) * 1.6) * 0.85

			if (
				this.trigSamples === 0 &&
				Math.abs(this.bridgedT.ic1) < 1e-6 &&
				Math.abs(this.bridgedT.ic2) < 1e-6
			) {
				this.active = false
			}
			return y * level
		}

		reset() {
			this.bridgedT.reset()
			this.trigSamples = 0
			this.active = false
		}
	}

	/**
	 * 11. HAND CLAP (CP)
	 * - Shared white noise -> active 1 kHz bandpass filter (IC21, Q ~ 2.1)
	 * - Dual parallel VCAs:
	 *   - VCA 1: Multi-peaked sawtooth envelope (3 rapid ~10.5 ms bursts simulating multiple hands)
	 *   - VCA 2: Exponential "reverb" tail envelope (~90..220 ms)
	 */
	class HandClapVoice {
		bpf = new TptSvf()
		hpf = new OnePole()
		elapsed = 0
		burstEnv = 0
		reverbEnv = 0
		burstIndex = 0
		burstTimer = 0
		scale = 0
		active = false

		constructor(fs) {
			this.fs = fs
			this.bpf.set(1000.0, 2.1, fs)
			this.hpf.set(420.0, fs)
		}

		trigger(volts) {
			this.scale = volts / 14.0
			this.burstIndex = 0
			this.burstTimer = 0
			this.burstEnv = 1.0
			this.reverbEnv = 0.72
			this.elapsed = 0
			this.active = true
		}

		process(level, reverbAmt, noise) {
			if (!this.active) return 0
			const burstSamples = Math.round(0.0105 * this.fs)

			// Multi-peaked ~10.5 ms sawtooth burst generator (3 initial snaps + 4th into tail)
			if (this.burstIndex < 3) {
				this.burstTimer++
				if (this.burstTimer >= burstSamples) {
					this.burstTimer = 0
					this.burstIndex++
					this.burstEnv = 1.0
					if (this.burstIndex === 3) {
						this.reverbEnv = 0.9
					}
				}
			}

			// Fast sawtooth-like exponential discharge inside each ~10.5 ms burst
			this.burstEnv *= Math.exp(-1.0 / (0.0048 * this.fs))

			// Reverb tail decay (80 ms .. 240 ms)
			const tailSec = 0.075 + reverbAmt * 0.175
			this.reverbEnv *= Math.exp(-1.0 / (tailSec * this.fs))

			const filtered = this.hpf.hp(this.bpf.bp(noise * 2.4))
			const snap = swingVca(filtered, this.burstEnv * this.scale)
			const tail = swingVca(filtered * 0.75, this.reverbEnv * this.scale * (0.35 + reverbAmt * 0.85))
			const out = Math.tanh((snap * 1.15 + tail) * 1.2)

			if (this.burstIndex >= 3 && this.burstEnv < 1e-5 && this.reverbEnv < 1e-5) {
				this.active = false
			}
			return out * level * 0.95
		}

		reset() {
			this.bpf.reset()
			this.hpf.reset()
			this.burstEnv = 0
			this.reverbEnv = 0
			this.active = false
		}
	}

	/**
	 * 12. MARACAS (MA)
	 * - Shared white noise -> 2nd-order HPF (~5.5 kHz) -> fast ~28 ms exponential VCA
	 */
	class MaracasVoice {
		hpf = new TptSvf()
		env = 0
		active = false

		constructor(fs) {
			this.fs = fs
			this.hpf.set(5500.0, 0.75, fs)
		}

		trigger(volts) {
			this.env = volts / 14.0
			this.active = true
		}

		process(level, noise) {
			if (!this.active) return 0
			this.env *= Math.exp(-1.0 / (0.026 * this.fs))
			const y = swingVca(this.hpf.hp(noise) * 1.6, this.env)
			if (this.env < 1e-5) {
				this.active = false
			}
			return y * level * 0.75
		}

		reset() {
			this.hpf.reset()
			this.env = 0
			this.active = false
		}
	}

	/**
	 * 13. COWBELL (CB) — Werner, Abel, Smith (AES 2014 "More Cowbell")
	 * - Uses ONLY Osc 1 (800 Hz) and Osc 2 (540 Hz) from the Schmitt-trigger bank
	 * - Active bandpass filter centered at ~840 Hz (Q ~ 2.7)
	 * - Two-stage RC decay envelope: fast ~48 ms "clunk" + slow ~460 ms metallic ring
	 */
	class CowbellVoice {
		bpf = new TptSvf()
		hpf = new OnePole()
		fastEnv = 0
		slowEnv = 0
		scale = 0
		active = false

		constructor(fs) {
			this.fs = fs
			this.bpf.set(840.0, 2.7, fs)
			this.hpf.set(420.0, fs)
		}

		trigger(volts) {
			this.scale = volts / 14.0
			this.fastEnv = 1.0
			this.slowEnv = 0.55
			this.active = true
		}

		process(level, decayNorm, cowbellOsc) {
			if (!this.active) return 0
			this.fastEnv *= Math.exp(-1.0 / (0.048 * this.fs))
			const slowSec = 0.18 + decayNorm * 0.56
			this.slowEnv *= Math.exp(-1.0 / (slowSec * this.fs))

			const env = (this.fastEnv * 0.65 + this.slowEnv * 0.55) * this.scale
			const shaped = swingVca(cowbellOsc * 1.4, env)
			const filtered = this.hpf.hp(this.bpf.bp(shaped * 2.2))
			const out = Math.tanh(filtered * 1.3) * 0.8

			if (this.fastEnv < 1e-5 && this.slowEnv < 1e-5) {
				this.active = false
			}
			return out * level
		}

		reset() {
			this.bpf.reset()
			this.hpf.reset()
			this.fastEnv = 0
			this.slowEnv = 0
			this.active = false
		}
	}

	/**
	 * 14. CYMBAL (CY) — Werner, Abel, Smith (ICMC/SMC-14)
	 * - All 6 Schmitt-trigger square oscillators summed
	 * - Two parallel active BPFs: BPF1 at 3440 Hz (long decay) & BPF2 at 7100 Hz (shimmer)
	 * - Asymmetric Swing-Type VCAs + high-pass filter network (~9.6 kHz)
	 * - Tone pot blends BPF1 metallic body vs BPF2 high sizzle; Decay sweeps 350–1250 ms
	 */
	class CymbalVoice {
		bpf1 = new TptSvf()
		bpf2 = new TptSvf()
		hpf1 = new OnePole()
		hpf2 = new OnePole()
		longEnv = 0
		shimmerEnv = 0
		scale = 0
		active = false

		constructor(fs) {
			this.fs = fs
			this.bpf1.set(3440.0, 2.2, fs)
			this.bpf2.set(7100.0, 2.4, fs)
			this.hpf1.set(3100.0, fs)
			this.hpf2.set(Math.min(9600.0, fs * 0.42), fs)
		}

		trigger(volts) {
			this.scale = volts / 14.0
			this.longEnv = 1.0
			this.shimmerEnv = 1.0
			this.active = true
		}

		process(level, tone, decayNorm, metallic6) {
			if (!this.active) return 0
			const longSec = 0.35 + decayNorm * 0.9
			const shimmerSec = 0.14 + decayNorm * 0.28
			this.longEnv *= Math.exp(-1.0 / (longSec * this.fs))
			this.shimmerEnv *= Math.exp(-1.0 / (shimmerSec * this.fs))

			const band1 = this.bpf1.bp(metallic6 * 2.4)
			const band2 = this.bpf2.bp(metallic6 * 2.6)

			const vca1 = swingVca(band1, this.longEnv * this.scale)
			const vca2 = swingVca(band2, this.shimmerEnv * this.scale)

			// Tone blends 3440 Hz metallic body vs 7100 Hz / 9.6 kHz sizzle
			const body = this.hpf1.hp(vca1) * (1.1 - tone * 0.5)
			const sizzle = this.hpf2.hp(vca2) * (0.5 + tone * 1.15)
			const out = Math.tanh((body + sizzle) * 1.25) * 0.72

			if (this.longEnv < 1e-5 && this.shimmerEnv < 1e-5) {
				this.active = false
			}
			return out * level
		}

		reset() {
			this.bpf1.reset()
			this.bpf2.reset()
			this.hpf1.reset()
			this.hpf2.reset()
			this.longEnv = 0
			this.shimmerEnv = 0
			this.active = false
		}
	}

	/**
	 * 15 & 16. OPEN HI-HAT (OH) & CLOSED HI-HAT (CH)
	 * - All 6 Schmitt-trigger oscillators -> 3rd-order HPF (~7.2–7.8 kHz) -> Swing-Type VCA
	 * - OH decay adjustable 90–620 ms; CH fixed ~48 ms
	 * - Hardware Q23 choke: triggering CH immediately discharges OH envelope
	 */
	class HiHatVoice {
		hpf2 = new TptSvf()
		hpf1 = new OnePole()
		env = 0
		scale = 0
		chokeRate = 0
		choking = false
		active = false

		constructor(fs, hpfHz) {
			this.fs = fs
			const fc = Math.min(hpfHz, fs * 0.42)
			this.hpf2.set(fc, 1.1, fs)
			this.hpf1.set(fc * 0.85, fs)
			// Fast 3 ms transistor Q23 discharge so choke is instant without a harsh DC pop
			this.chokeRate = Math.exp(-1.0 / (0.003 * fs))
		}

		trigger(volts) {
			this.scale = volts / 14.0
			this.env = 1.0
			this.choking = false
			this.active = true
		}

		choke() {
			if (this.active) {
				this.choking = true
			}
		}

		process(level, decaySec, metallic6) {
			if (!this.active) return 0
			const coeff = this.choking ? this.chokeRate : Math.exp(-1.0 / (decaySec * this.fs))
			this.env *= coeff

			const hp = this.hpf1.hp(this.hpf2.hp(metallic6 * 2.5))
			const out = swingVca(hp, this.env * this.scale) * 0.72

			if (this.env < 1e-5) {
				this.active = false
				this.choking = false
			}
			return out * level
		}

		reset() {
			this.hpf2.reset()
			this.hpf1.reset()
			this.env = 0
			this.choking = false
			this.active = false
		}
	}

	class TR808Processor extends AudioWorkletProcessor {
		static get parameterDescriptors() {
			return Object.entries(definitions).map(([name, config]) => ({
				name,
				defaultValue: config.defaultValue,
				minValue: config.minValue,
				maxValue: config.maxValue,
				automationRate: "k-rate"
			}))
		}

		constructor() {
			super()
			const fs = sampleRate
			this.noise = new AnalogNoise(fs)
			this.metallic = new MetallicBank(fs)
			this.voices = {
				bd: new BassDrumVoice(fs),
				sd: new SnareDrumVoice(fs),
				lt: new TomCongaVoice(fs, 92.0, false),
				mt: new TomCongaVoice(fs, 136.0, false),
				ht: new TomCongaVoice(fs, 188.0, false),
				lc: new TomCongaVoice(fs, 185.0, true),
				mc: new TomCongaVoice(fs, 278.0, true),
				hc: new TomCongaVoice(fs, 415.0, true),
				rs: new RimShotVoice(fs),
				cl: new ClavesVoice(fs),
				cp: new HandClapVoice(fs),
				ma: new MaracasVoice(fs),
				cb: new CowbellVoice(fs),
				cy: new CymbalVoice(fs),
				oh: new HiHatVoice(fs, 7200.0),
				ch: new HiHatVoice(fs, 7800.0)
			}
			this.destroyed = false
			this.lastAccent = definitions.accent.defaultValue
			this.scheduled = []
			this.port.onmessage = (event) => this.handleMessage(event.data)
		}

		/**
		 * Maps MIDI velocity (0..1) + global Accent knob (VR3) to the TR-808's
		 * physical 4 V .. 14 V common trigger pulse voltage.
		 */
		velocityToVolts(velocityNorm, accentKnob) {
			const v = Math.max(0.05, Math.min(1.0, velocityNorm))
			const accentBoost = v > 0.78 ? ((v - 0.78) / 0.22) * accentKnob : 0
			const effective = Math.min(1.0, v * (0.65 + 0.35 * accentKnob) + accentBoost * 0.45)
			return 4.0 + 10.0 * effective
		}

		triggerVoice(voiceId, velocityNorm = 0.8) {
			const voice = this.voices[voiceId]
			if (!voice) return
			const volts = this.velocityToVolts(velocityNorm, this.lastAccent)
			// Hardware Q23 choke: Closed Hi-Hat immediately chokes Open Hi-Hat
			if (voiceId === "ch") {
				this.voices.oh.choke()
			}
			voice.trigger(volts)
		}

		scheduleOrTrigger(voiceId, velocityNorm, offsetFrames) {
			if (!this.voices[voiceId]) return
			const delay = typeof offsetFrames === "number" && offsetFrames > 0 ? Math.round(offsetFrames) : 0
			if (delay <= 0) {
				this.triggerVoice(voiceId, velocityNorm)
			} else {
				this.scheduled.push({ voiceId, velocityNorm, remaining: delay })
			}
		}

		handleMessage(message) {
			if (!message || typeof message !== "object") return
			if (message.type === "destroy") {
				this.destroyed = true
				this.panic()
				return
			}
			if (message.type === "panic") {
				this.panic()
				return
			}
			if (message.type === "trigger") {
				const vel = typeof message.velocity === "number" ? message.velocity : 0.85
				this.scheduleOrTrigger(message.voice, vel, message.offsetFrames)
				return
			}
			if (message.type === "noteOn") {
				const voiceId = MIDI_TO_VOICE[message.note]
				if (voiceId) {
					const vel = (typeof message.velocity === "number" ? message.velocity : 100) / 127
					this.scheduleOrTrigger(voiceId, vel, message.offsetFrames)
				}
			}
		}

		panic() {
			this.scheduled.length = 0
			for (const voice of Object.values(this.voices)) {
				voice.reset()
			}
		}

		process(_inputs, outputs, parameters) {
			if (this.destroyed) return false
			const output = outputs[0]
			if (!output || !output[0]) return true

			const outL = output[0]
			const outR = output[1] || outL
			const frames = outL.length

			const volume = parameters.volume[0]
			const accent = parameters.accent[0]
			this.lastAccent = accent
			const drive = parameters.masterDrive[0]
			const spread = parameters.stereoSpread[0]

			const bdLevel = parameters.bdLevel[0]
			const bdTone = parameters.bdTone[0]
			const bdDecay = parameters.bdDecay[0]
			const bdTuning = parameters.bdTuning[0]

			const sdLevel = parameters.sdLevel[0]
			const sdTone = parameters.sdTone[0]
			const sdSnappy = parameters.sdSnappy[0]

			const ltLevel = parameters.ltLevel[0]
			const ltTuning = parameters.ltTuning[0]
			const mtLevel = parameters.mtLevel[0]
			const mtTuning = parameters.mtTuning[0]
			const htLevel = parameters.htLevel[0]
			const htTuning = parameters.htTuning[0]

			const rsLevel = parameters.rsLevel[0]
			const clLevel = parameters.clLevel[0]
			const cpLevel = parameters.cpLevel[0]
			const cpReverb = parameters.cpReverb[0]
			const maLevel = parameters.maLevel[0]
			const cbLevel = parameters.cbLevel[0]
			const cbDecay = parameters.cbDecay[0]
			const cyLevel = parameters.cyLevel[0]
			const cyTone = parameters.cyTone[0]
			const cyDecay = parameters.cyDecay[0]
			const ohLevel = parameters.ohLevel[0]
			const ohDecaySec = 0.09 + parameters.ohDecay[0] * 0.53
			const chLevel = parameters.chLevel[0]

			const driveGain = 1.0 + drive * 2.2
			const driveNorm = 1.0 / Math.tanh(driveGain)

			const v = this.voices

			for (let i = 0; i < frames; i++) {
				// Sample-accurate scheduled triggers
				if (this.scheduled.length > 0) {
					for (let s = this.scheduled.length - 1; s >= 0; s--) {
						const ev = this.scheduled[s]
						if (ev.remaining <= 0) {
							this.triggerVoice(ev.voiceId, ev.velocityNorm)
							this.scheduled.splice(s, 1)
						} else {
							ev.remaining--
						}
					}
				}

				// Always advance shared analog sources (free-running 6-osc bank + white noise)
				const noise = this.noise.next()
				const metal = this.metallic.next()

				let sumL = 0
				let sumR = 0

				const mix = (sample, panBase) => {
					if (sample === 0) return
					const pan = panBase * spread
					const gainL = 0.70710678 * (1.0 - pan * 0.65)
					const gainR = 0.70710678 * (1.0 + pan * 0.65)
					sumL += sample * gainL
					sumR += sample * gainR
				}

				if (v.bd.active) mix(v.bd.process(bdLevel, bdTone, bdDecay, bdTuning), VOICE_PAN.bd)
				if (v.sd.active) mix(v.sd.process(sdLevel, sdTone, sdSnappy, noise), VOICE_PAN.sd)
				if (v.lt.active) mix(v.lt.process(ltLevel, ltTuning, noise), VOICE_PAN.lt)
				if (v.mt.active) mix(v.mt.process(mtLevel, mtTuning, noise), VOICE_PAN.mt)
				if (v.ht.active) mix(v.ht.process(htLevel, htTuning, noise), VOICE_PAN.ht)
				if (v.lc.active) mix(v.lc.process(ltLevel, ltTuning, noise), VOICE_PAN.lc)
				if (v.mc.active) mix(v.mc.process(mtLevel, mtTuning, noise), VOICE_PAN.mc)
				if (v.hc.active) mix(v.hc.process(htLevel, htTuning, noise), VOICE_PAN.hc)
				if (v.rs.active) mix(v.rs.process(rsLevel), VOICE_PAN.rs)
				if (v.cl.active) mix(v.cl.process(clLevel), VOICE_PAN.cl)
				if (v.cp.active) mix(v.cp.process(cpLevel, cpReverb, noise), VOICE_PAN.cp)
				if (v.ma.active) mix(v.ma.process(maLevel, noise), VOICE_PAN.ma)
				if (v.cb.active) mix(v.cb.process(cbLevel, cbDecay, metal.cowbell), VOICE_PAN.cb)
				if (v.cy.active) mix(v.cy.process(cyLevel, cyTone, cyDecay, metal.all6), VOICE_PAN.cy)
				if (v.oh.active) mix(v.oh.process(ohLevel, ohDecaySec, metal.all6), VOICE_PAN.oh)
				if (v.ch.active) mix(v.ch.process(chLevel, 0.048, metal.all6), VOICE_PAN.ch)

				// Master summing op-amp headroom saturation + master volume
				outL[i] = Math.tanh(sumL * driveGain) * driveNorm * volume
				if (outR !== outL) {
					outR[i] = Math.tanh(sumR * driveGain) * driveNorm * volume
				}
			}

			return true
		}
	}

	registerProcessor("tr-808", TR808Processor)
	return TR808Processor
}
