import type { TR808VoiceId } from "./parameters.ts"

/** 0 = off, 1 = normal, 2 = accented */
export type StepState = 0 | 1 | 2
export type TR808Pattern = Partial<Record<TR808VoiceId, readonly StepState[]>>

/** A groove: pattern, tempo and swing. */
export interface TR808Preset {
	readonly id: string
	readonly name: string
	readonly era: string
	readonly genre: string
	readonly description: string
	readonly bpm: number
	readonly swing: number
	/** Id of the sound preset (see kits.ts) this groove was written for. */
	readonly kit: string
	readonly pattern: TR808Pattern
}

export const TR808_PRESET_LIST: readonly TR808Preset[] = [
	{
		id: "planet-rock",
		name: "Planet Rock",
		era: "1982",
		genre: "Electro Funk",
		description:
			"Syncopated sub-bass kick, iconic cowbell hook, crisp handclap, and open/closed hi-hat choke groove.",
		bpm: 127,
		swing: 0.04,
		kit: "electro-82",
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
		kit: "slow-jam",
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
			"Kick decay near maximum for trunk-rattling sub, rapid 16th hi-hats, cowbell, and crash.",
		bpm: 130,
		swing: 0,
		kit: "miami",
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
		kit: "acid-house",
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
			"Egyptian Lover style driving 808 kick, tight slapback clap, cowbell counter-rhythm, and descending toms.",
		bpm: 128,
		swing: 0.02,
		kit: "electro-82",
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
		kit: "boom-bap",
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
		kit: "detroit",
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
		kit: "trap",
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
		kit: "latin",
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
		kit: "jungle",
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
		kit: "factory",
		pattern: {}
	}
] as const

export const TR808_PRESETS: Readonly<Record<string, TR808Preset>> = Object.fromEntries(
	TR808_PRESET_LIST.map((preset) => [preset.id, preset])
)
