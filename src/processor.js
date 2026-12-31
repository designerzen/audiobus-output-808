/**
 * Roland TR-808 Rhythm Composer — AudioWorkletProcessor.
 *
 * Each voice keeps the topology of the original circuit (bridged-T resonators struck by a 1 ms
 * trigger, a six-oscillator Schmitt bank, noise and metal shaped by "swing-type" transistor VCAs).
 * The component-level constants in CAL were identified by fitting those topologies to recordings
 * of a real machine (serial no. 103852, M. Fischer's 1994 sample set) taken at five positions of
 * every knob. No sample data is used or shipped. See docs/CALIBRATION.md.
 *
 * Self-contained factory: it is serialised with .toString() into the worklet, so it must not
 * reference anything outside its own body.
 *
 * @param definitions parameter descriptors (see parameters.ts)
 * @param overrides optional replacements for CAL entries, for circuit-bending and calibration
 */
export default function registerTR808Processor(definitions, overrides) {
	const TWO_PI = Math.PI * 2
	const DENORMAL = 1e-24
	/** Common trigger pulse width (s). */
	const PULSE_SEC = 0.00102

	/** Knob tables hold measured values at 0, 25, 50, 75 and 100 % rotation. */
	const CAL = {
		bd: {
			// Q43 holds the bridged-T at attackHz until attackSec, then lets go.
			attackHz: 133.4,
			attackSec: 0.004994,
			attackEdge: 0.000555,
			excite: [1.011, 1.032, 1.061, 1.08, 1.096],
			nominalHz: 49.65,
			decay: [0.0143, 0.0492, 0.17, 0.2901, 0.5327],
			// Q43 keeps leaking on one half of the swing: this is the "pitch sigh".
			leakEnv: 4.04,
			leakTau: 0.03793,
			leakBp: 0.7322,
			leakLp: 5.066,
			leakThreshold: 1.933,
			leakGain: 0.4118,
			leakDamp: -1.907,
			tail: -0.2984,
			tailTau: 0.003329,
			// Tone only reshapes the trigger feed-through ("click"), never the body.
			click: [0.4098, 0.24, 0.2335, 0.3195, 0.3659],
			clickTau: [0.00195, 0.0003, 0.0000575, 0.00003, 0.00001],
			hpfHz: 33.52
		},
		sd: {
			lowHz: 172.1,
			lowTau: 0.0285,
			highHz: 340,
			highTau: 0.00894,
			// Output mix of [low bp, low lp, high bp, high lp, trigger] against Tone.
			mix: [
				[-0.2168, -0.1851, -0.14, -0.1066, -0.09488],
				[0.3773, 0.2599, 0.1409, 0.04795, -0.03021],
				[-0.01017, -0.07208, -0.1592, -0.2564, -0.3813],
				[-0.04658, -0.02422, 0.005542, 0.03694, 0.09762],
				[-0.3188, -0.224, -0.1386, -0.07682, -0.04826]
			],
			clickTau: 0.00003,
			noiseDelay: 0.0009,
			noiseHpHz: 3314,
			noiseHpQ: 0.9133,
			noiseLpHz: 6599,
			noiseLpQ: 0.1097,
			noiseGain: 6.366,
			noiseTau: 0.03712,
			noiseThreshold: 0.02239,
			noiseVt: 0.01627,
			snappy: [0, 0.0341, 0.3486, 0.6923, 1]
		},
		lt: {
			hz: [81.36, 83.61, 88.36, 93.15, 99.36],
			glide: [0.0274, 0.032, 0.0436, 0.0642, 0.0878],
			bp: [0.6638, 0.7698, 0.7735, 0.9481, 0.9325],
			lp: [-0.6575, -0.7429, -0.7154, -0.8288, -0.802],
			click: [0.3458, 0.3887, 0.3977, 0.4084, 0.4048],
			tau: 0.087,
			noise: 0.22
		},
		mt: {
			hz: [124.5, 127.8, 135, 143.9, 153.5],
			glide: [0.0155, 0.0194, 0.0277, 0.0442, 0.0689],
			bp: [0.4044, 0.4206, 0.4566, 0.5068, 0.5352],
			lp: [-0.5286, -0.5491, -0.5975, -0.6594, -0.7265],
			click: [0.3622, 0.3845, 0.432, 0.4643, 0.4969],
			tau: 0.0566,
			noise: 0.18
		},
		ht: {
			hz: [170.1, 175.9, 187, 200.4, 211],
			glide: [0.0135, 0.0167, 0.0262, 0.0463, 0.0676],
			bp: [0.3013, 0.3047, 0.3351, 0.3454, 0.3312],
			lp: [-0.4907, -0.523, -0.5738, -0.6573, -0.7047],
			click: [0.3841, 0.4163, 0.4682, 0.5275, 0.5719],
			tau: 0.042,
			noise: 0.14
		},
		lc: {
			hz: [184.6, 189.4, 200.3, 211.5, 224.6],
			glide: [0.0036, 0.0045, 0.0063, 0.0101, 0.0152],
			bp: [0.372, 0.3541, 0.3826, 0.4143, 0.4399],
			lp: [-0.4069, -0.3943, -0.4339, -0.4816, -0.5196],
			click: [0.2971, 0.293, 0.3333, 0.385, 0.4292],
			tau: 0.0775,
			noise: 0
		},
		mc: {
			hz: [259.2, 265.1, 281, 299.8, 319],
			glide: [0.0011, 0.0018, 0.0036, 0.0069, 0.0123],
			bp: [0.1218, 0.1286, 0.1364, 0.1403, 0.1454],
			lp: [-0.2474, -0.2563, -0.291, -0.337, -0.3872],
			click: [0.2157, 0.2248, 0.2611, 0.3103, 0.3648],
			tau: 0.0385,
			noise: 0
		},
		hc: {
			hz: [375.1, 387.4, 412.2, 441.9, 465.6],
			glide: [0.0014, 0.0021, 0.004, 0.0073, 0.0111],
			bp: [0.0965, 0.094, 0.0975, 0.0888, 0.0782],
			lp: [-0.3134, -0.3341, -0.3786, -0.4317, -0.4736],
			click: [0.2935, 0.315, 0.3613, 0.4176, 0.4693],
			tau: 0.0343,
			noise: 0
		},
		tomNoise: { hz: 380, q: 0.6, tau: 0.15 },
		cl: {
			hz: 2421.9,
			tau: 0.00957,
			pulse: 0.0002,
			bp: 0.0897,
			lp: -0.3058,
			click: 0.3195
		},
		rs: {
			f1: 1759,
			t1: 0.001167,
			a1: 2.75,
			p1: 4.275,
			f2: 510.1,
			t2: 0.001991,
			a2: 1.08,
			p2: -0.4481,
			drive: 6.764,
			bias: 0.7389,
			asym: 0.6703,
			tau: 0.005338,
			hpfHz: 652.6,
			lpfHz: 3705,
			click: -0.8005
		},
		cp: {
			bpHz: 1215,
			bpQ: 1.7,
			lpHz: 17180,
			lpQ: 1,
			bursts: [0, 0.0109, 0.0233, 0.0305],
			burstGain: [1, 1.349, 1.115, 0.8512],
			burstTau: 0.002252,
			lastTau: 0.02099,
			reverbGain: 0.03007,
			reverbTau: 0.2456,
			gain: 2.635
		},
		ma: {
			hpHz: 5862,
			hpQ: 0.5718,
			lpHz: 13160,
			lpQ: 1.128,
			attack: 0.0107,
			hold: 0.02054,
			release: 0.00236,
			gain: 0.8841
		},
		cb: {
			bpHz: 858.1,
			bpQ: 2.57,
			hpHz: 2217,
			fastGain: 2.064,
			fastTau: 0.007558,
			slowGain: 0.3136,
			slowTau: 0.1138,
			attack: 0.0007109,
			gain: 1.82
		},
		cy: {
			lowHz: 4218,
			lowQ: 0.8259,
			lowHpHz: 3848,
			lowHpQ: 0.7022,
			highHz: 6251,
			highQ: 1.285,
			highHpHz: 8688,
			highHpQ: 0.8715,
			airHz: 12680,
			airQ: 1.548,
			airHpHz: 6355,
			airHpQ: 3.585,
			lowGain: [0.7768, 0.7981, 0.8194, 0.6037, 0.388],
			highGain: [3.695, 2.639, 1.584, 0.9766, 0.3695],
			airGain: [0.09616, 1.861, 3.626, 3.695, 3.764],
			lowTau: [0.3776, 0.5621, 0.8367, 1.003, 1.201],
			highTau: [0.1442, 0.1808, 0.2267, 0.2345, 0.2425],
			airTau: 0.03544,
			threshold: 0.09248,
			vt: 0.02344
		},
		oh: {
			bpHz: 7276,
			bpQ: 1.326,
			hpHz: 8516,
			hpQ: 0.9897,
			gain: 7.389,
			tau: [0.09992, 0.2314, 0.3783, 0.5211, 0.5787],
			threshold: 0.3392,
			vt: 0.006851,
			attack: 0.0003696
		},
		ch: {
			hpHz: 8746,
			hpQ: 1.118,
			hp1Hz: 12670,
			gain: 13.92,
			tau: 0.01776,
			threshold: 0.008211,
			vt: 0.006767,
			attack: 0.0005999
		},
		metal: {
			hz: [852.0, 823.92, 630.65, 558.48, 486.23, 345.47],
			// The Schmitt inverters switch a constant ~75 us late on one side.
			skewSec: 0.000075
		},
		// Voice balance on the mix bus with every Level knob equal.
		trim: {
			bd: 1,
			sd: 0.8,
			lt: 0.75,
			mt: 0.75,
			ht: 0.75,
			lc: 0.7,
			mc: 0.8,
			hc: 0.7,
			rs: 0.6,
			cl: 0.55,
			cp: 0.8,
			ma: 0.4,
			cb: 0.6,
			cy: 0.6,
			oh: 0.5,
			ch: 0.55
		}
	}
	if (overrides) {
		for (const key of Object.keys(overrides)) {
			CAL[key] = { ...CAL[key], ...overrides[key] }
		}
	}

	/**
	 * Instability: how far the machine strays from its calibrated state at 100 %. Unlike CAL these
	 * are modelled, not measured, because the reference recordings hold only isolated hits.
	 */
	const DRIFT = {
		/** Time (s) a voice's capacitors need to recover from a hit; quicker hits find them charged. */
		recoverySec: 0.12,
		charge: 0.45,
		chargeTone: 0.14,
		chargeLevel: 0.2,
		/** Hit-to-hit scatter. */
		tone: 0.035,
		level: 0.05,
		/** Shared supply: each hit pulls it down and slows the metal oscillators. */
		sagSec: 0.08,
		sagHz: 0.022,
		/** Slow, independent wander of the six metal oscillators. */
		wanderSec: 3,
		wanderHz: 0.009,
		/** Oscillators do not all lean on the supply equally, so sag also changes their intervals. */
		sagShare: [1, 0.55, 1.3, 0.75, 1.15, 0.4],
		/** Bridged-T pitch is set by passive parts and moves far less than the metal filters. */
		pitchShare: 0.12
	}

	const VOICE_PAN = {
		bd: 0,
		sd: 0,
		lt: -0.45,
		mt: 0.05,
		ht: 0.45,
		lc: -0.5,
		mc: 0,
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
	const VOICE_IDS = Object.keys(VOICE_PAN)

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

	/** Linear interpolation into a five-point knob table. */
	function knob(table, value) {
		const x = Math.max(0, Math.min(1, value)) * 4
		const i = Math.min(3, Math.floor(x))
		return table[i] + (table[i + 1] - table[i]) * (x - i)
	}
	/** As knob(), but geometric: for time constants. */
	function knobLog(table, value) {
		const x = Math.max(0, Math.min(1, value)) * 4
		const i = Math.min(3, Math.floor(x))
		return table[i] * Math.pow(table[i + 1] / table[i], x - i)
	}
	/** Per-sample multiplier of an exponential decay. */
	function decayOf(tau, fs) {
		return Math.exp(-1 / (Math.max(1e-6, tau) * fs))
	}
	/** Q of a resonator that rings at hz with amplitude time constant tau. */
	function ringQ(hz, tau) {
		return Math.PI * hz * tau
	}
	/**
	 * Transistor VCA control law: collector current follows the envelope only once it clears
	 * Vbe, so tails fall away faster than exponentially and then shut off.
	 */
	function vcaLaw(env, threshold, vt) {
		const u = (env - threshold) / vt
		if (u > 30) return env - threshold
		return vt * Math.log1p(Math.exp(u))
	}

	function polyBlep(t, dt) {
		if (t < dt) {
			const x = t / dt
			return x + x - x * x - 1
		}
		if (t > 1 - dt) {
			const x = (t - 1) / dt
			return x * x + x + x + 1
		}
		return 0
	}

	/** Zero-delay-feedback state-variable filter; bp and lp hold the latest outputs. */
	class Svf {
		s1 = 0
		s2 = 0
		bp = 0
		lp = 0
		k = 1
		a1 = 0
		a2 = 0
		a3 = 0

		set(hz, q, fs) {
			const g = Math.tan((Math.PI * Math.max(5, Math.min(hz, fs * 0.46))) / fs)
			this.k = 1 / q
			this.a1 = 1 / (1 + g * (g + this.k))
			this.a2 = g * this.a1
			this.a3 = g * this.a2
			return this
		}

		tick(x) {
			const v3 = x - this.s2
			const v1 = this.a1 * this.s1 + this.a2 * v3
			const v2 = this.s2 + this.a2 * this.s1 + this.a3 * v3
			this.s1 = 2 * v1 - this.s1 + DENORMAL
			this.s2 = 2 * v2 - this.s2 + DENORMAL
			this.bp = v1
			this.lp = v2
			return v1
		}

		/** Band-pass normalised to unity gain at the centre. */
		band(x) {
			return this.tick(x) * this.k
		}

		high(x) {
			this.tick(x)
			return x - this.k * this.bp - this.lp
		}

		low(x) {
			this.tick(x)
			return this.lp
		}

		get quiet() {
			return Math.abs(this.s1) < 1e-6 && Math.abs(this.s2) < 1e-6
		}

		reset() {
			this.s1 = this.s2 = this.bp = this.lp = 0
		}
	}

	/** One-pole low-pass; high() is its complement. */
	class Pole {
		s = 0
		a = 1

		tau(sec, fs) {
			this.a = 1 - Math.exp(-1 / (sec * fs))
			return this
		}

		hz(hz, fs) {
			this.a = 1 - Math.exp((-TWO_PI * Math.min(hz, fs * 0.45)) / fs)
			return this
		}

		low(x) {
			this.s += this.a * (x - this.s) + DENORMAL
			return this.s
		}

		high(x) {
			return x - this.low(x)
		}

		reset() {
			this.s = 0
		}
	}

	/** The common trigger: a rectangular pulse with a fractional last sample. */
	class Pulse {
		left = 0

		constructor(fs, sec = PULSE_SEC) {
			this.length = sec * fs
		}

		fire() {
			this.left = this.length
		}

		next() {
			if (this.left <= 0) return 0
			const v = this.left < 1 ? this.left : 1
			this.left -= 1
			return v
		}
	}

	class Noise {
		state = 0x13579bdf

		constructor(fs) {
			// Keep the spectral density, not the total power, constant across sample rates.
			this.scale = Math.sqrt(fs / 44100) / 2147483648
		}

		next() {
			let x = this.state
			x ^= x << 13
			x ^= x >>> 17
			x ^= x << 5
			this.state = x
			return x * this.scale
		}
	}

	/** Bridged-T share of a filter shift. */
	function pitchOf(tone) {
		return 1 + (tone - 1) * DRIFT.pitchShare
	}

	/** Six free-running Schmitt-trigger square oscillators. */
	class MetalBank {
		phase = [0, 0.17, 0.39, 0.61, 0.78, 0.91]
		all = 0
		cowbell = 0

		constructor(fs) {
			this.base = CAL.metal.hz.map((hz) => hz / fs)
			this.inc = this.base.slice()
			this.wander = [0.7, -0.9, 0.3, -0.4, 1, -0.7]
			this.duty = CAL.metal.hz.map((hz) => 0.5 - CAL.metal.skewSec * hz)
		}

		/** Set this block's oscillator rates; amount 0 is the calibrated bank. */
		drift(amount, sag, sec, random) {
			const k = Math.min(1, sec / DRIFT.wanderSec)
			for (let i = 0; i < 6; i++) {
				let shift = 0
				if (amount > 0) {
					// Mean-reverting random walk with unit variance.
					const step = random() + random() + random()
					this.wander[i] += Math.sqrt(2 * k) * step - k * this.wander[i]
					const wander = Math.max(-2, Math.min(2, this.wander[i]))
					shift = amount * (DRIFT.wanderHz * wander - DRIFT.sagHz * DRIFT.sagShare[i] * sag)
				}
				this.inc[i] = this.base[i] * (1 + shift)
			}
		}

		next() {
			let sum = 0
			let bell = 0
			for (let i = 0; i < 6; i++) {
				const dt = this.inc[i]
				const duty = this.duty[i]
				let p = this.phase[i] + dt
				if (p >= 1) p -= 1
				this.phase[i] = p
				let q = p - duty
				if (q < 0) q += 1
				const sq = (p < duty ? 1 : -1) + polyBlep(p, dt) - polyBlep(q, dt)
				sum += sq
				// Only the two trimmed oscillators reach the cowbell.
				if (i === 1 || i === 3) bell += sq
			}
			this.all = sum / 6
			this.cowbell = bell / 2
		}
	}

	class BassDrum {
		active = false
		tank = new Svf()
		clickPole = new Pole()
		hpf = new Pole()
		t = 0
		leak = 0
		tail = 0
		gain = 0
		pitch = 1

		constructor(fs) {
			this.fs = fs
			this.pulse = new Pulse(fs)
			this.hpf.hz(CAL.bd.hpfHz, fs)
			this.leakDecay = decayOf(CAL.bd.leakTau, fs)
			this.tailDecay = decayOf(CAL.bd.tailTau, fs)
		}

		trigger(gain, charge, tone) {
			this.gain = gain
			this.pulse.fire()
			this.t = 0
			this.leak = 1 + charge * 0.4
			this.pitch = pitchOf(tone)
			this.tail = gain
			this.active = true
		}

		control(p) {
			const c = CAL.bd
			const tune = Math.pow(2, p.bdTuning[0] / 12)
			this.hz = c.nominalHz * tune
			this.attackHz = c.attackHz * tune
			this.damp = 1 / knobLog(c.decay, p.bdDecay[0])
			this.excite = knob(c.excite, p.bdTone[0])
			this.click = knob(c.click, p.bdTone[0])
			this.clickPole.tau(knobLog(c.clickTau, p.bdTone[0]), this.fs)
		}

		next() {
			const c = CAL.bd
			const pulse = this.pulse.next() * this.gain
			const x = (this.t - c.attackSec) / c.attackEdge
			const held = x > 40 ? 0 : 1 / (1 + Math.exp(x))
			const u =
				c.leakEnv * this.leak +
				c.leakBp * this.tank.bp +
				c.leakLp * this.tank.lp -
				c.leakThreshold
			const leak = u > 0 ? Math.min(8, c.leakGain * u) : 0
			// Conductances add, so squared frequencies do.
			const hz =
				this.pitch *
				Math.sqrt(
					held * this.attackHz * this.attackHz + (1 - held) * this.hz * this.hz * (1 + leak)
				)
			const damp = Math.max(1, held + (1 - held) * (this.damp + c.leakDamp * leak))
			this.tank.set(hz, (Math.PI * hz) / damp, this.fs)
			const body = this.tank.tick(pulse * this.excite + c.tail * this.tail)
			this.tail *= this.tailDecay
			this.leak *= this.leakDecay
			this.t += 1 / this.fs
			const out = this.hpf.high(body + this.click * this.clickPole.low(pulse))
			if (this.t > 0.05 && this.tank.quiet) this.active = false
			return out
		}

		reset() {
			this.tank.reset()
			this.clickPole.reset()
			this.hpf.reset()
			this.pulse.left = 0
			this.tail = this.leak = 0
			this.active = false
		}
	}

	class SnareDrum {
		active = false
		low = new Svf()
		high = new Svf()
		clickPole = new Pole()
		noiseHp = new Svf()
		noiseLp = new Svf()
		env = 0
		peak = 1
		wait = 0
		gain = 0
		noiseGain = 0
		mix = [0, 0, 0, 0, 0]

		constructor(fs) {
			const c = CAL.sd
			this.fs = fs
			this.pulse = new Pulse(fs)
			this.clickPole.tau(c.clickTau, fs)
			this.noiseLp.set(c.noiseLpHz, c.noiseLpQ, fs)
			this.noiseDecay = decayOf(c.noiseTau, fs)
		}

		trigger(gain, charge, tone) {
			const c = CAL.sd
			const lowHz = c.lowHz * pitchOf(tone)
			const highHz = c.highHz * pitchOf(tone)
			this.low.set(lowHz, ringQ(lowHz, c.lowTau), this.fs)
			this.high.set(highHz, ringQ(highHz, c.highTau), this.fs)
			this.noiseHp.set(c.noiseHpHz * tone, c.noiseHpQ, this.fs)
			this.peak = 1 + charge
			this.gain = gain
			this.pulse.fire()
			this.wait = CAL.sd.noiseDelay * this.fs
			this.active = true
		}

		control(p) {
			const c = CAL.sd
			for (let i = 0; i < 5; i++) this.mix[i] = knob(c.mix[i], p.sdTone[0])
			this.snappy = knob(c.snappy, p.sdSnappy[0]) * c.noiseGain
		}

		next(noise) {
			const c = CAL.sd
			const m = this.mix
			const pulse = this.pulse.next() * this.gain
			this.low.tick(pulse)
			this.high.tick(pulse)
			const body =
				m[0] * this.low.bp +
				m[1] * this.low.lp +
				m[2] * this.high.bp +
				m[3] * this.high.lp +
				m[4] * this.clickPole.low(pulse)
			if (this.wait > 0) {
				this.wait -= 1
				if (this.wait <= 0) {
					this.env = this.peak
					this.noiseGain = this.gain
				}
			}
			const vca = vcaLaw(this.env, c.noiseThreshold, c.noiseVt) * this.noiseGain
			this.env *= this.noiseDecay
			const wires = this.noiseLp.low(this.noiseHp.high(noise * vca)) * this.snappy
			if (this.wait <= 0 && this.env < 1e-4 && this.low.quiet) this.active = false
			return body + wires
		}

		reset() {
			this.low.reset()
			this.high.reset()
			this.noiseHp.reset()
			this.noiseLp.reset()
			this.clickPole.reset()
			this.pulse.left = 0
			this.env = this.wait = 0
			this.active = false
		}
	}

	/** Toms and congas share a board: a bridged-T whose pitch settles slightly after the hit. */
	class TomConga {
		active = false
		tank = new Svf()
		clickPole = new Pole()
		noiseLp = new Svf()
		glide = 0
		env = 0
		gain = 0
		pitch = 1

		constructor(fs, id, knobName) {
			this.fs = fs
			this.cal = CAL[id]
			this.knobName = knobName
			this.pulse = new Pulse(fs)
			this.clickPole.tau(0.00005, fs)
			this.noiseLp.set(CAL.tomNoise.hz, CAL.tomNoise.q, fs)
			this.glideDecay = decayOf(0.03, fs)
			this.noiseDecay = decayOf(CAL.tomNoise.tau, fs)
		}

		trigger(gain, charge, tone) {
			this.pitch = pitchOf(tone)
			this.gain = gain
			this.pulse.fire()
			this.glide = 1 + charge
			this.env = gain
			this.active = true
		}

		control(p) {
			const c = this.cal
			const tuning = p[this.knobName][0]
			this.hz = knob(c.hz, tuning)
			this.bend = knob(c.glide, tuning)
			this.bp = knob(c.bp, tuning)
			this.lp = knob(c.lp, tuning)
			this.click = knob(c.click, tuning)
		}

		next(noise) {
			const c = this.cal
			const pulse = this.pulse.next() * this.gain
			const hz = this.hz * this.pitch * (1 + this.bend * this.glide)
			this.glide *= this.glideDecay
			this.tank.set(hz, ringQ(hz, c.tau), this.fs)
			this.tank.tick(pulse)
			let out =
				this.bp * this.tank.bp + this.lp * this.tank.lp + this.click * this.clickPole.low(pulse)
			if (c.noise > 0) {
				out += this.noiseLp.low(noise * this.env) * c.noise
				this.env *= this.noiseDecay
			}
			if (this.pulse.left <= 0 && this.tank.quiet) this.active = false
			return out
		}

		reset() {
			this.tank.reset()
			this.clickPole.reset()
			this.noiseLp.reset()
			this.pulse.left = 0
			this.glide = this.env = 0
			this.active = false
		}
	}

	/** Two resonators driving a VCA hard into its rails, then a high-pass. */
	class RimShot {
		active = false
		a = new Svf()
		b = new Svf()
		hpf = new Pole()
		lpf = new Pole()
		env = 0
		gain = 0

		constructor(fs) {
			const c = CAL.rs
			this.pulse = new Pulse(fs)
			this.fs = fs
			this.hpf.hz(c.hpfHz, fs)
			this.lpf.hz(c.lpfHz, fs)
			this.decay = decayOf(c.tau, fs)
		}

		trigger(gain, _charge, tone) {
			const c = CAL.rs
			const f1 = c.f1 * pitchOf(tone)
			const f2 = c.f2 * pitchOf(tone)
			this.a.set(f1, ringQ(f1, c.t1), this.fs)
			this.b.set(f2, ringQ(f2, c.t2), this.fs)
			this.gain = gain
			this.env = 1
			this.pulse.fire()
			this.active = true
		}

		control() {}

		next() {
			const c = CAL.rs
			const pulse = this.pulse.next()
			this.a.tick(pulse)
			this.b.tick(pulse)
			const osc = c.a1 * this.a.bp + c.p1 * this.a.lp + c.a2 * this.b.bp + c.p2 * this.b.lp
			const drive = (c.drive * osc) / this.env + c.bias
			const rail = drive > 0 ? 1 : c.asym
			const vca = this.env * rail * Math.tanh(drive / rail) + c.click * pulse
			this.env *= this.decay
			const out = this.hpf.high(this.lpf.low(vca)) * this.gain
			if (this.env < 1e-4) this.active = false
			return out
		}

		reset() {
			this.a.reset()
			this.b.reset()
			this.hpf.reset()
			this.lpf.reset()
			this.pulse.left = 0
			this.env = 0
			this.active = false
		}
	}

	class Claves {
		active = false
		tank = new Svf()
		clickPole = new Pole()
		gain = 0

		constructor(fs) {
			const c = CAL.cl
			this.pulse = new Pulse(fs, c.pulse)
			this.fs = fs
			this.clickPole.tau(0.00003, fs)
		}

		trigger(gain, _charge, tone) {
			const hz = CAL.cl.hz * pitchOf(tone)
			this.tank.set(hz, ringQ(hz, CAL.cl.tau), this.fs)
			this.gain = gain
			this.pulse.fire()
			this.active = true
		}

		control() {}

		next() {
			const c = CAL.cl
			const pulse = this.pulse.next() * this.gain
			this.tank.tick(pulse)
			const out =
				c.bp * this.tank.bp + c.lp * this.tank.lp + c.click * this.clickPole.low(pulse)
			if (this.pulse.left <= 0 && this.tank.quiet) this.active = false
			return out
		}

		reset() {
			this.tank.reset()
			this.clickPole.reset()
			this.pulse.left = 0
			this.active = false
		}
	}

	/** Band-passed noise through a four-tooth sawtooth envelope plus a "room" tail. */
	class HandClap {
		active = false
		bpf = new Svf()
		lpf = new Svf()
		t = 0
		burst = 0
		index = 0
		room = 0
		gain = 0

		constructor(fs) {
			const c = CAL.cp
			this.fs = fs
			this.lpf.set(c.lpHz, c.lpQ, fs)
			this.burstDecay = decayOf(c.burstTau, fs)
			this.lastDecay = decayOf(c.lastTau, fs)
		}

		trigger(gain, _charge, tone) {
			this.bpf.set(CAL.cp.bpHz * tone, CAL.cp.bpQ, this.fs)
			this.gain = gain * CAL.cp.gain
			this.t = 0
			this.index = 0
			this.active = true
		}

		control(p) {
			// The hardware has no control here: 50 % is the original tail.
			const scale = Math.pow(4, p.cpReverb[0] - 0.5)
			this.roomGain = CAL.cp.reverbGain * scale * scale
			this.roomDecay = decayOf(CAL.cp.reverbTau * scale, this.fs)
		}

		next(noise) {
			const c = CAL.cp
			if (this.index < 4 && this.t >= c.bursts[this.index]) {
				this.burst = c.burstGain[this.index]
				this.index++
				this.room = 1
			}
			this.t += 1 / this.fs
			const env = this.burst + this.room * this.roomGain
			this.burst *= this.index < 4 ? this.burstDecay : this.lastDecay
			this.room *= this.roomDecay
			const out = this.lpf.low(this.bpf.band(noise * env)) * this.gain
			if (this.index >= 4 && env < 1e-5) this.active = false
			return out
		}

		reset() {
			this.bpf.reset()
			this.lpf.reset()
			this.burst = this.room = 0
			this.index = 4
			this.active = false
		}
	}

	/** High-passed noise that swells for 20 ms before it stops: the "shake". */
	class Maracas {
		active = false
		hpf = new Svf()
		lpf = new Svf()
		t = 0
		env = 0
		gain = 0

		constructor(fs) {
			const c = CAL.ma
			this.fs = fs
			this.lpf.set(c.lpHz, c.lpQ, fs)
			this.attack = 1 - decayOf(c.attack, fs)
			this.release = decayOf(c.release, fs)
		}

		trigger(gain, _charge, tone) {
			this.hpf.set(CAL.ma.hpHz * tone, CAL.ma.hpQ, this.fs)
			this.gain = gain * CAL.ma.gain
			this.t = 0
			this.active = true
		}

		control() {}

		next(noise) {
			if (this.t < CAL.ma.hold) this.env += this.attack * (1 - this.env)
			else this.env *= this.release
			this.t += 1 / this.fs
			const out = this.lpf.low(this.hpf.high(noise * this.env)) * this.gain
			if (this.t > CAL.ma.hold && this.env < 1e-5) this.active = false
			return out
		}

		reset() {
			this.hpf.reset()
			this.lpf.reset()
			this.env = 0
			this.active = false
		}
	}

	class Cowbell {
		active = false
		bpf = new Svf()
		hpf = new Pole()
		rise = new Pole()
		fast = 0
		slow = 0
		gain = 0

		constructor(fs) {
			const c = CAL.cb
			this.fs = fs
			this.hpf.hz(c.hpHz, fs)
			this.rise.tau(c.attack, fs)
			this.fastDecay = decayOf(c.fastTau, fs)
		}

		trigger(gain, charge, tone) {
			this.bpf.set(CAL.cb.bpHz * tone, CAL.cb.bpQ, this.fs)
			this.gain = gain * CAL.cb.gain
			this.fast = CAL.cb.fastGain
			this.slow = CAL.cb.slowGain * (1 + charge)
			this.active = true
		}

		control(p) {
			// Not on the hardware: 50 % is the original decay.
			this.slowDecay = decayOf(CAL.cb.slowTau * Math.pow(4, p.cbDecay[0] - 0.5), this.fs)
		}

		next(osc) {
			const env = this.rise.low(this.fast + this.slow)
			this.fast *= this.fastDecay
			this.slow *= this.slowDecay
			const out = this.hpf.high(this.bpf.band(osc * env)) * this.gain
			if (env < 1e-5 && this.slow < 1e-5) this.active = false
			return out
		}

		reset() {
			this.bpf.reset()
			this.hpf.reset()
			this.rise.reset()
			this.fast = this.slow = 0
			this.active = false
		}
	}

	/** Three filtered copies of the metal bank with their own decays; Tone balances them. */
	class Cymbal {
		active = false
		low = new Svf()
		lowHp = new Svf()
		high = new Svf()
		highHp = new Svf()
		air = new Svf()
		airHp = new Svf()
		eLow = 0
		eHigh = 0
		eAir = 0
		gain = 0

		constructor(fs) {
			const c = CAL.cy
			this.fs = fs
			this.lowHp.set(c.lowHpHz, c.lowHpQ, fs)
			this.highHp.set(c.highHpHz, c.highHpQ, fs)
			this.airHp.set(c.airHpHz, c.airHpQ, fs)
			this.airDecay = decayOf(c.airTau, fs)
		}

		trigger(gain, charge, tone) {
			const c = CAL.cy
			this.low.set(c.lowHz * tone, c.lowQ, this.fs)
			this.high.set(c.highHz * tone, c.highQ, this.fs)
			this.air.set(c.airHz * tone, c.airQ, this.fs)
			this.gain = gain
			this.eLow = this.eHigh = this.eAir = 1 + charge
			this.active = true
		}

		control(p) {
			const c = CAL.cy
			const tone = p.cyTone[0]
			const decay = p.cyDecay[0]
			this.gLow = knob(c.lowGain, tone)
			this.gHigh = knob(c.highGain, tone)
			this.gAir = knob(c.airGain, tone)
			this.lowDecay = decayOf(knobLog(c.lowTau, decay), this.fs)
			this.highDecay = decayOf(knobLog(c.highTau, decay), this.fs)
		}

		next(metal) {
			const c = CAL.cy
			const low = this.lowHp.high(this.low.band(metal))
			const high = this.highHp.high(this.high.band(metal))
			const air = this.airHp.high(this.air.band(metal))
			const out =
				(low * vcaLaw(this.eLow, c.threshold, c.vt) * this.gLow +
					high * this.eHigh * this.gHigh +
					air * (this.eAir + this.eHigh * 0.3) * this.gAir) *
				this.gain
			this.eLow *= this.lowDecay
			this.eHigh *= this.highDecay
			this.eAir *= this.airDecay
			if (this.eLow < 1e-5 && this.eHigh < 1e-5) this.active = false
			return out
		}

		reset() {
			for (const f of [this.low, this.lowHp, this.high, this.highHp, this.air, this.airHp]) {
				f.reset()
			}
			this.eLow = this.eHigh = this.eAir = 0
			this.active = false
		}
	}

	class OpenHat {
		active = false
		bpf = new Svf()
		hpf = new Svf()
		rise = new Pole()
		env = 0
		choked = false
		gain = 0

		constructor(fs) {
			const c = CAL.oh
			this.fs = fs
			this.rise.tau(c.attack, fs)
			// Q23 discharges the envelope capacitor when the closed hat fires.
			this.chokeDecay = decayOf(0.003, fs)
		}

		trigger(gain, charge, tone) {
			const c = CAL.oh
			this.bpf.set(c.bpHz * tone, c.bpQ, this.fs)
			this.hpf.set(c.hpHz * tone, c.hpQ, this.fs)
			this.gain = gain * CAL.oh.gain
			this.env = 1 + charge
			this.choked = false
			this.active = true
		}

		choke() {
			this.choked = true
		}

		control(p) {
			this.decay = decayOf(knobLog(CAL.oh.tau, p.ohDecay[0]), this.fs)
		}

		next(metal) {
			const c = CAL.oh
			const vca = this.rise.low(vcaLaw(this.env, c.threshold, c.vt))
			this.env *= this.choked ? this.chokeDecay : this.decay
			const out = this.hpf.high(this.bpf.band(metal)) * vca * this.gain
			if (this.env < 0.001) this.active = false
			return out
		}

		reset() {
			this.bpf.reset()
			this.hpf.reset()
			this.rise.reset()
			this.env = 0
			this.active = false
		}
	}

	class ClosedHat {
		active = false
		hpf = new Svf()
		hp1 = new Pole()
		rise = new Pole()
		env = 0
		gain = 0

		constructor(fs) {
			const c = CAL.ch
			this.fs = fs
			this.hp1.hz(c.hp1Hz, fs)
			this.rise.tau(c.attack, fs)
		}

		trigger(gain, charge, tone) {
			this.hpf.set(CAL.ch.hpHz * tone, CAL.ch.hpQ, this.fs)
			this.gain = gain * CAL.ch.gain
			this.env = 1 + charge
			// This decay has almost no threshold, so extra charge has to lengthen it directly.
			this.decay = decayOf(CAL.ch.tau * (1 + charge), this.fs)
			this.active = true
		}

		control() {}

		next(metal) {
			const c = CAL.ch
			const vca = this.rise.low(vcaLaw(this.env, c.threshold, c.vt))
			this.env *= this.decay
			const out = this.hp1.high(this.hpf.high(metal)) * vca * this.gain
			if (this.env < 1e-5) this.active = false
			return out
		}

		reset() {
			this.hpf.reset()
			this.hp1.reset()
			this.rise.reset()
			this.env = 0
			this.active = false
		}
	}

	/** Transparent below 0.8, then a smooth knee that never exceeds 1. */
	function softLimit(x) {
		const a = Math.abs(x)
		if (a <= 0.8) return x
		const y = 0.8 + 0.2 * Math.tanh((a - 0.8) / 0.2)
		return x < 0 ? -y : y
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
			this.fs = fs
			this.noise = new Noise(fs)
			this.metal = new MetalBank(fs)
			this.voices = {
				bd: new BassDrum(fs),
				sd: new SnareDrum(fs),
				lt: new TomConga(fs, "lt", "ltTuning"),
				mt: new TomConga(fs, "mt", "mtTuning"),
				ht: new TomConga(fs, "ht", "htTuning"),
				lc: new TomConga(fs, "lc", "ltTuning"),
				mc: new TomConga(fs, "mc", "mtTuning"),
				hc: new TomConga(fs, "hc", "htTuning"),
				rs: new RimShot(fs),
				cl: new Claves(fs),
				cp: new HandClap(fs),
				ma: new Maracas(fs),
				cb: new Cowbell(fs),
				cy: new Cymbal(fs),
				oh: new OpenHat(fs),
				ch: new ClosedHat(fs)
			}
			this.levelNames = {
				bd: "bdLevel",
				sd: "sdLevel",
				lt: "ltLevel",
				mt: "mtLevel",
				ht: "htLevel",
				lc: "ltLevel",
				mc: "mtLevel",
				hc: "htLevel",
				rs: "rsLevel",
				cl: "clLevel",
				cp: "cpLevel",
				ma: "maLevel",
				cb: "cbLevel",
				cy: "cyLevel",
				oh: "ohLevel",
				ch: "chLevel"
			}
			this.destroyed = false
			this.accent = definitions.accent.defaultValue
			this.scheduled = []
			this.instability = definitions.instability.defaultValue
			// Separate from the audio noise, so using it cannot change the calibrated voices.
			this.scatter = new Noise(44100)
			this.random = () => this.scatter.next()
			this.clock = 0
			this.sag = 0
			this.sagDecay = decayOf(DRIFT.sagSec, fs)
			/** Unrecovered charge per voice, as { level, at }. */
			this.charge = {}
			this.port.onmessage = (event) => this.handleMessage(event.data)
		}

		/** Velocity (0..1) and the Accent knob set the common trigger voltage, 4 V to 14 V. */
		velocityToVolts(velocity) {
			const v = Math.max(0.05, Math.min(1, velocity))
			const boost = v > 0.78 ? ((v - 0.78) / 0.22) * this.accent : 0
			return 4 + 10 * Math.min(1, v * (0.65 + 0.35 * this.accent) + boost * 0.45)
		}

		triggerVoice(id, velocity = 0.8) {
			const voice = this.voices[id]
			if (!voice) return
			if (id === "ch") this.voices.oh.choke()
			const gain = this.velocityToVolts(velocity) / 14
			const amount = this.instability
			// Both hats hang off the same metal bank and trigger rail, so they disturb each other.
			const store = (this.charge[id === "oh" ? "ch" : id] ??= { level: 0, at: 0 })
			const left =
				store.level * Math.exp((store.at - this.clock) / (DRIFT.recoverySec * this.fs))
			store.level = left + gain
			store.at = this.clock
			this.sag = Math.min(1.5, this.sag + gain * (id === "bd" ? 1 : 0.35))
			if (amount <= 0) {
				voice.trigger(gain, 0, 1)
				return
			}
			const residue = Math.min(1, left)
			const tone =
				1 + amount * (DRIFT.chargeTone * residue + DRIFT.tone * this.random())
			const level =
				1 - amount * (DRIFT.chargeLevel * residue + DRIFT.level * this.random())
			voice.trigger(gain * level, amount * DRIFT.charge * residue, tone)
		}

		schedule(id, velocity, offsetFrames) {
			if (!this.voices[id]) return
			const delay = offsetFrames > 0 ? Math.round(offsetFrames) : 0
			if (delay) this.scheduled.push({ id, velocity, remaining: delay })
			else this.triggerVoice(id, velocity)
		}

		handleMessage(message) {
			if (!message || typeof message !== "object") return
			if (message.type === "destroy") {
				this.destroyed = true
				this.panic()
			} else if (message.type === "panic") {
				this.panic()
			} else if (message.type === "trigger") {
				const velocity = typeof message.velocity === "number" ? message.velocity : 0.85
				// currentFrame is the worklet's own clock; offsetFrames is relative to this block.
				const offset =
					message.atFrame > 0 ? message.atFrame - currentFrame : message.offsetFrames
				this.schedule(message.voice, velocity, offset)
			} else if (message.type === "noteOn") {
				const velocity = (typeof message.velocity === "number" ? message.velocity : 100) / 127
				this.schedule(MIDI_TO_VOICE[message.note], velocity, message.offsetFrames)
			}
		}

		panic() {
			this.scheduled.length = 0
			this.charge = {}
			this.sag = 0
			for (const id of VOICE_IDS) this.voices[id].reset()
		}

		runSchedule() {
			for (let s = this.scheduled.length - 1; s >= 0; s--) {
				const event = this.scheduled[s]
				if (event.remaining <= 0) {
					this.triggerVoice(event.id, event.velocity)
					this.scheduled.splice(s, 1)
				} else {
					event.remaining--
				}
			}
		}

		process(_inputs, outputs, parameters) {
			if (this.destroyed) return false
			const output = outputs[0]
			if (!output || !output[0]) return true
			const outL = output[0]
			const outR = output[1] || outL

			this.accent = parameters.accent[0]
			this.instability = parameters.instability[0]
			this.metal.drift(this.instability, this.sag, outL.length / this.fs, this.random)
			const volume = parameters.volume[0]
			const drive = parameters.masterDrive[0]
			const spread = parameters.stereoSpread[0]
			// Drive crossfades from a clean bus into saturation, so 0 % adds no distortion at all.
			const driveGain = 1 + drive * 4
			const driveNorm = 1 / Math.tanh(driveGain)

			const voices = this.voices
			const gainL = (this.gainL ??= new Float64Array(16))
			const gainR = (this.gainR ??= new Float64Array(16))
			for (let n = 0; n < 16; n++) {
				const id = VOICE_IDS[n]
				voices[id].control(parameters)
				const gain = parameters[this.levelNames[id]][0] * CAL.trim[id]
				const pan = VOICE_PAN[id] * spread * 0.65
				gainL[n] = gain * (1 - pan)
				gainR[n] = gain * (1 + pan)
			}

			for (let i = 0; i < outL.length; i++) {
				this.clock++
				this.sag *= this.sagDecay
				if (this.scheduled.length) this.runSchedule()
				// Noise and oscillators free-run, so no two hits are identical.
				const noise = this.noise.next()
				this.metal.next()

				let left = 0
				let right = 0
				for (let n = 0; n < 16; n++) {
					const voice = voices[VOICE_IDS[n]]
					if (!voice.active) continue
					const y = voice.next(n === 12 ? this.metal.cowbell : n > 12 ? this.metal.all : noise)
					left += y * gainL[n]
					right += y * gainR[n]
				}
				if (drive > 0) {
					left += drive * (Math.tanh(left * driveGain) * driveNorm - left)
					right += drive * (Math.tanh(right * driveGain) * driveNorm - right)
				}
				outL[i] = softLimit(left * volume)
				if (outR !== outL) outR[i] = softLimit(right * volume)
			}
			return true
		}
	}

	registerProcessor("tr-808", TR808Processor)
	return TR808Processor
}
