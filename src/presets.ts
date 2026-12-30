import type { TR808Settings, TR808VoiceId } from "./parameters.ts"

/** 0 = off, 1 = normal (+4V..+10V), 2 = accented (+14V) */
export type StepState = 0 | 1 | 2
export type TR808Pattern = Partial<Record<TR808VoiceId, readonly StepState[]>>

export interface TR808Preset {
	readonly id: string
	readonly name: string
	readonly era: string
	readonly genre: string
	readonly description: string
	readonly bpm: number
	readonly swing: number
	readonly settings: Partial<TR808Settings>
	readonly pattern: TR808Pattern
}

export const TR808_PRESET_LIST: readonly TR808Preset[] = [
	{
		id: "planet-rock",
		name: "Planet Rock",
		era: "1982",
		genre: "Electro Funk",
		description:
			"Syncopated sub-bass kick, iconic 540/800 Hz cowbell hook, crisp handclap, and open/closed hi-hat choke groove.",
		bpm: 127,
		swing: 0.04,
		settings: {
			accent: 0.78,
			masterDrive: 0.22,
			bdLevel: 0.94,
			bdTone: 0.58,
			bdDecay: 0.68,
			bdTuning: 0,
			sdLevel: 0.86,
			sdTone: 0.55,
			sdSnappy: 0.72,
			cpLevel: 0.85,
			cpReverb: 0.6,
			cbLevel: 0.82,
			cbDecay: 0.55,
			ohLevel: 0.75,
			ohDecay: 0.42,
			chLevel: 0.8
		},
		pattern: {
			bd: [2, 0, 0, 0, 0, 0, 1, 0, 0, 0, 2, 0, 0, 0, 0, 0],
			sd: [0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0],
			cp: [0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 1],
			ch: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 1],
			oh: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0],
			cb: [2, 0, 0, 1, 0, 0, 1, 0, 0, 0, 2, 0, 0, 1, 0, 0],
			cl: [0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0]
		}
	},
	{
		id: "sexual-healing",
		name: "Sexual Healing",
		era: "1982",
		genre: "Soul / R&B",
		description:
			"Laid-back 94 BPM pocket built on swung kick, woody rimshot & claves, warm congas, and continuous maracas.",
		bpm: 94,
		swing: 0.14,
		settings: {
			accent: 0.62,
			masterDrive: 0.15,
			bdLevel: 0.88,
			bdTone: 0.44,
			bdDecay: 0.52,
			bdTuning: -0.5,
			sdLevel: 0.78,
			sdTone: 0.48,
			sdSnappy: 0.52,
			rsLevel: 0.82,
			clLevel: 0.78,
			maLevel: 0.66,
			ltLevel: 0.76,
			htLevel: 0.74,
			chLevel: 0.72
		},
		pattern: {
			bd: [2, 0, 0, 0, 0, 0, 0, 1, 1, 0, 1, 0, 0, 0, 0, 0],
			sd: [0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0],
			rs: [0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0],
			cl: [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0],
			ch: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1],
			lc: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0],
			hc: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0],
			ma: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1]
		}
	},
	{
		id: "miami-bass",
		name: "Miami Bass",
		era: "1987",
		genre: "Bass Music",
		description:
			"Maxed-out VR6 bass drum decay for trunk-rattling 56 Hz sub sustain, rapid 16th hi-hats, cowbell, and crash.",
		bpm: 130,
		swing: 0,
		settings: {
			accent: 0.85,
			masterDrive: 0.3,
			bdLevel: 0.98,
			bdTone: 0.42,
			bdDecay: 0.92,
			bdTuning: -1.5,
			sdLevel: 0.85,
			sdTone: 0.62,
			sdSnappy: 0.78,
			cpLevel: 0.9,
			cpReverb: 0.65,
			cbLevel: 0.82,
			cbDecay: 0.5,
			cyLevel: 0.74,
			cyDecay: 0.7,
			chLevel: 0.82
		},
		pattern: {
			bd: [2, 0, 0, 1, 0, 0, 2, 0, 0, 0, 1, 0, 0, 1, 0, 0],
			sd: [0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0],
			cp: [0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0],
			ch: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1],
			oh: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0],
			cb: [2, 0, 1, 0, 0, 1, 0, 0, 2, 0, 0, 1, 0, 1, 0, 0],
			cy: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
		}
	},
	{
		id: "acid-house",
		name: "Chicago Acid House",
		era: "1987",
		genre: "House",
		description:
			"Relentless four-on-the-floor 808 kick, accented offbeat open hi-hat, layered snare/clap, and hypnotic tom turnaround.",
		bpm: 124,
		swing: 0.05,
		settings: {
			accent: 0.75,
			masterDrive: 0.25,
			bdLevel: 0.94,
			bdTone: 0.62,
			bdDecay: 0.56,
			bdTuning: 0,
			sdLevel: 0.78,
			sdTone: 0.58,
			sdSnappy: 0.68,
			cpLevel: 0.88,
			cpReverb: 0.7,
			ohLevel: 0.82,
			ohDecay: 0.48,
			chLevel: 0.76,
			ltLevel: 0.8,
			htLevel: 0.78
		},
		pattern: {
			bd: [2, 0, 0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 2, 0, 0, 0],
			sd: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
			cp: [0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0],
			ch: [1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1],
			oh: [0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 2, 0],
			lt: [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0],
			ht: [0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1]
		}
	},
	{
		id: "egypt-electro",
		name: "West Coast Electro",
		era: "1984",
		genre: "Electro",
		description:
			"Egyptian Lover style driving 808 kick, tight slapback clap, cowbell counter-rhythm, and descending bridged-T toms.",
		bpm: 128,
		swing: 0.02,
		settings: {
			accent: 0.8,
			masterDrive: 0.24,
			bdLevel: 0.92,
			bdTone: 0.65,
			bdDecay: 0.62,
			bdTuning: 0.5,
			cpLevel: 0.9,
			cpReverb: 0.45,
			cbLevel: 0.84,
			cbDecay: 0.45,
			ltLevel: 0.84,
			mtLevel: 0.84,
			htLevel: 0.84,
			chLevel: 0.78
		},
		pattern: {
			bd: [2, 0, 0, 1, 0, 0, 1, 0, 2, 0, 1, 0, 0, 0, 1, 0],
			cp: [0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0],
			ch: [1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0],
			cb: [0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0],
			ht: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0],
			mt: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0],
			lt: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2]
		}
	},
	{
		id: "golden-boom",
		name: "Golden-Era Boom",
		era: "1986",
		genre: "Old-School Hip-Hop",
		description:
			"Heavyweight 96 BPM hip-hop foundation with long warm 808 kick, raw snappy snare, and sparse open-hat accents.",
		bpm: 96,
		swing: 0.12,
		settings: {
			accent: 0.76,
			masterDrive: 0.28,
			bdLevel: 0.96,
			bdTone: 0.5,
			bdDecay: 0.78,
			bdTuning: -1,
			sdLevel: 0.9,
			sdTone: 0.45,
			sdSnappy: 0.82,
			cpLevel: 0.7,
			cpReverb: 0.55,
			chLevel: 0.74,
			ohLevel: 0.72,
			ohDecay: 0.5
		},
		pattern: {
			bd: [2, 0, 0, 0, 0, 0, 0, 1, 0, 0, 2, 0, 0, 0, 0, 0],
			sd: [0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0],
			cp: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
			ch: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 0],
			oh: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0]
		}
	},
	{
		id: "detroit-techno",
		name: "Detroit Techno",
		era: "1984",
		genre: "Techno",
		description:
			"Early Belleville/Cybotron machine pulse pairing crisp 132 BPM kicks with rimshot polyrhythms and shimmering 808 cymbal.",
		bpm: 132,
		swing: 0,
		settings: {
			accent: 0.72,
			masterDrive: 0.2,
			bdLevel: 0.9,
			bdTone: 0.68,
			bdDecay: 0.44,
			bdTuning: 1,
			sdLevel: 0.8,
			sdTone: 0.65,
			sdSnappy: 0.75,
			rsLevel: 0.86,
			cyLevel: 0.76,
			cyTone: 0.68,
			cyDecay: 0.65,
			chLevel: 0.78,
			ohLevel: 0.74,
			ohDecay: 0.35
		},
		pattern: {
			bd: [2, 0, 0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 2, 0, 1, 0],
			sd: [0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0],
			rs: [0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0],
			ch: [1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1],
			oh: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
			cy: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
		}
	},
	{
		id: "trap-808",
		name: "Modern Trap 808",
		era: "2015",
		genre: "Trap",
		description:
			"Half-time 140 BPM trap bounce with sustained sub-tuned 808 bass drum, tight snare/clap on beat 3, and rapid hi-hat rolls.",
		bpm: 140,
		swing: 0.03,
		settings: {
			accent: 0.88,
			masterDrive: 0.34,
			bdLevel: 1.0,
			bdTone: 0.36,
			bdDecay: 0.96,
			bdTuning: -2.5,
			sdLevel: 0.84,
			sdTone: 0.68,
			sdSnappy: 0.88,
			cpLevel: 0.88,
			cpReverb: 0.5,
			chLevel: 0.82,
			ohLevel: 0.7,
			ohDecay: 0.38
		},
		pattern: {
			bd: [2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 1, 0],
			sd: [0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0],
			cp: [0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0],
			ch: [1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 1, 1, 0],
			oh: [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1]
		}
	},
	{
		id: "afro-electro",
		name: "Electro Afrobeat",
		era: "1983",
		genre: "Polyrhythm",
		description:
			"3-2 clave spine interlocked with low, mid, and high congas, cowbell offbeats, and continuous maracas.",
		bpm: 115,
		swing: 0.08,
		settings: {
			accent: 0.7,
			masterDrive: 0.16,
			bdLevel: 0.86,
			bdTone: 0.52,
			bdDecay: 0.48,
			bdTuning: 0,
			ltLevel: 0.86,
			mtLevel: 0.86,
			htLevel: 0.86,
			clLevel: 0.88,
			cbLevel: 0.76,
			cbDecay: 0.42,
			maLevel: 0.72
		},
		pattern: {
			bd: [2, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0],
			cl: [2, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0],
			lc: [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 2, 0],
			mc: [0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
			hc: [0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1],
			cb: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
			ma: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
		}
	},
	{
		id: "jungle-sub",
		name: "808 Sub Jungle",
		era: "1994",
		genre: "Drum & Bass",
		description:
			"166 BPM UK rave/jungle breakbeat anchored by a long sustained 808 sub-bass kick and sharp two-step snare/hat syncopation.",
		bpm: 166,
		swing: 0,
		settings: {
			accent: 0.82,
			masterDrive: 0.28,
			bdLevel: 0.96,
			bdTone: 0.34,
			bdDecay: 0.94,
			bdTuning: -2,
			sdLevel: 0.88,
			sdTone: 0.7,
			sdSnappy: 0.85,
			chLevel: 0.78,
			ohLevel: 0.74,
			ohDecay: 0.3
		},
		pattern: {
			bd: [2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0],
			sd: [0, 0, 0, 0, 2, 0, 0, 1, 0, 1, 0, 0, 2, 0, 0, 0],
			ch: [1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0],
			oh: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1]
		}
	},
	{
		id: "clear",
		name: "Init / Empty",
		era: "1980",
		genre: "Blank Pattern",
		description: "Factory-calibrated TR-808 voice settings with a clean 16-step pattern.",
		bpm: 120,
		swing: 0,
		settings: {},
		pattern: {}
	}
] as const

export const TR808_PRESETS: Readonly<Record<string, TR808Preset>> = Object.fromEntries(
	TR808_PRESET_LIST.map((preset) => [preset.id, preset])
)
