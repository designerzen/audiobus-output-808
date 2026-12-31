import { createDefaultTR808Settings, type TR808Settings, type TR808VoiceId } from "./parameters.ts"

/** Settings a sound preset may own: everything except output volume, instability and MIDI routing. */
export type TR808Sound = Omit<TR808Settings, "volume" | "instability" | "channel">

export interface TR808Kit {
	readonly id: string
	readonly name: string
	readonly description: string
	readonly settings: Partial<TR808Sound>
}

export interface TR808VoicePreset {
	readonly name: string
	readonly settings: Partial<TR808Sound>
}

/** Sound presets for the whole machine. They never touch the pattern. */
export const TR808_KIT_LIST: readonly TR808Kit[] = [
	{
		id: "factory",
		name: "Factory 808",
		description: "Every knob at 12 o'clock, clean mono bus: the calibrated reference sound.",
		settings: {}
	},
	{
		id: "clean-punch",
		name: "Clean Punch",
		description: "Clicky, medium-length kick and a cracking snare.",
		settings: { bdTone: 0.85, bdDecay: 0.4, sdTone: 0.6, sdSnappy: 0.8, ohDecay: 0.3, cyDecay: 0.35 }
	},
	{
		id: "electro-82",
		name: "Electro '82",
		description: "Round booming kick, bright snare and clap, loud cowbell.",
		settings: {
			accent: 0.8,
			bdTone: 0.6,
			bdDecay: 0.7,
			sdTone: 0.55,
			sdSnappy: 0.75,
			cbLevel: 0.88,
			cpLevel: 0.9,
			ohDecay: 0.4,
			stereoSpread: 0.2
		}
	},
	{
		id: "slow-jam",
		name: "Slow Jam",
		description: "Soft kick, woody snare, warm congas and gentle hats.",
		settings: {
			accent: 0.5,
			bdTone: 0.2,
			bdDecay: 0.5,
			sdTone: 0.25,
			sdSnappy: 0.45,
			ltTuning: 0.4,
			mtTuning: 0.45,
			htTuning: 0.4,
			chLevel: 0.6,
			ohLevel: 0.6,
			stereoSpread: 0.35
		}
	},
	{
		id: "miami",
		name: "Miami Bass",
		description: "Decay nearly wide open, for sub that rolls through the bar.",
		settings: {
			accent: 0.85,
			bdLevel: 1,
			bdTone: 0.45,
			bdDecay: 0.92,
			sdTone: 0.7,
			sdSnappy: 0.85,
			cpLevel: 0.92,
			cyDecay: 0.7,
			stereoSpread: 0.2
		}
	},
	{
		id: "acid-house",
		name: "Jack House",
		description: "Tight clicky kick, long open hat and a big clap.",
		settings: {
			bdTone: 0.75,
			bdDecay: 0.4,
			sdTone: 0.7,
			sdSnappy: 0.65,
			cpLevel: 0.92,
			cpReverb: 0.65,
			ohDecay: 0.6,
			ohLevel: 0.85
		}
	},
	{
		id: "detroit",
		name: "Detroit",
		description: "Dry and mechanical, with a hard rim and shimmering cymbal.",
		settings: {
			bdTone: 0.9,
			bdDecay: 0.3,
			sdTone: 0.8,
			sdSnappy: 0.7,
			rsLevel: 0.9,
			cyTone: 0.75,
			cyDecay: 0.65,
			ohDecay: 0.25,
			stereoSpread: 0.3
		}
	},
	{
		id: "boom-bap",
		name: "Boom Bap",
		description: "Heavy long kick and a fat low snare, with a touch of bus drive.",
		settings: {
			masterDrive: 0.12,
			bdLevel: 1,
			bdTone: 0.4,
			bdDecay: 0.78,
			sdLevel: 0.92,
			sdTone: 0.2,
			sdSnappy: 0.8,
			chLevel: 0.7
		}
	},
	{
		id: "trap",
		name: "Trap Sub",
		description: "Tuned-down kick at full decay, short bright snare, crisp hats.",
		settings: {
			accent: 0.85,
			bdLevel: 1,
			bdTone: 0.55,
			bdDecay: 1,
			bdTuning: -2.5,
			sdTone: 0.9,
			sdSnappy: 0.9,
			cpReverb: 0.35,
			ohDecay: 0.3
		}
	},
	{
		id: "latin",
		name: "Latin Percussion",
		description: "Congas, claves and maracas forward; tight kick underneath.",
		settings: {
			bdLevel: 0.8,
			bdTone: 0.4,
			bdDecay: 0.3,
			sdSnappy: 0.4,
			ltLevel: 0.95,
			mtLevel: 0.95,
			htLevel: 0.95,
			clLevel: 0.9,
			maLevel: 0.85,
			ltTuning: 0.6,
			mtTuning: 0.6,
			htTuning: 0.6,
			cbDecay: 0.35,
			stereoSpread: 0.7
		}
	},
	{
		id: "jungle",
		name: "Jungle Sub",
		description: "Smooth click-free sub under a sharp high snare.",
		settings: { bdLevel: 1, bdTone: 0, bdDecay: 0.92, bdTuning: -1, sdTone: 0.9, sdSnappy: 0.8, ohDecay: 0.25 }
	},
	{
		id: "overdriven",
		name: "Overdriven Bus",
		description: "The mix bus pushed into saturation, warehouse style.",
		settings: { masterDrive: 0.65, bdTone: 0.8, bdDecay: 0.6, sdTone: 0.5, sdSnappy: 0.8, cpLevel: 0.9 }
	}
]

export const TR808_KITS: Readonly<Record<string, TR808Kit>> = Object.fromEntries(
	TR808_KIT_LIST.map((kit) => [kit.id, kit])
)

/** Complete sound for a kit, with defaults filled in. */
export function resolveTR808Kit(id: string): TR808Sound {
	const {
		volume: _volume,
		instability: _instability,
		channel: _channel,
		...sound
	} = createDefaultTR808Settings()
	return { ...sound, ...TR808_KITS[id]?.settings }
}

function tomPresets(key: "ltTuning" | "mtTuning" | "htTuning"): readonly TR808VoicePreset[] {
	return [
		{ name: "Factory", settings: { [key]: 0.5 } },
		{ name: "Deep", settings: { [key]: 0 } },
		{ name: "Low", settings: { [key]: 0.25 } },
		{ name: "Bright", settings: { [key]: 0.75 } },
		{ name: "High", settings: { [key]: 1 } }
	]
}

/** Sound presets for one instrument. Voices with only a Level knob have none, as on the original. */
export const TR808_VOICE_PRESETS: Readonly<
	Partial<Record<TR808VoiceId, readonly TR808VoicePreset[]>>
> = {
	bd: [
		{ name: "Factory", settings: { bdTone: 0.5, bdDecay: 0.5, bdTuning: 0 } },
		{ name: "Tight Punch", settings: { bdTone: 0.8, bdDecay: 0.25, bdTuning: 0 } },
		{ name: "Hard Click", settings: { bdTone: 1, bdDecay: 0.45, bdTuning: 0 } },
		{ name: "Round", settings: { bdTone: 0.2, bdDecay: 0.6, bdTuning: 0 } },
		{ name: "Long Boom", settings: { bdTone: 0.5, bdDecay: 1, bdTuning: 0 } },
		{ name: "Pure Sub", settings: { bdTone: 0, bdDecay: 0.85, bdTuning: 0 } },
		{ name: "Trap Sub", settings: { bdTone: 0.55, bdDecay: 1, bdTuning: -2.5 } },
		{ name: "Thud", settings: { bdTone: 0.4, bdDecay: 0, bdTuning: 0 } }
	],
	sd: [
		{ name: "Factory", settings: { sdTone: 0.5, sdSnappy: 0.6 } },
		{ name: "Crack", settings: { sdTone: 0.75, sdSnappy: 1 } },
		{ name: "Fat", settings: { sdTone: 0, sdSnappy: 0.7 } },
		{ name: "Woody", settings: { sdTone: 0.25, sdSnappy: 0.35 } },
		{ name: "Pingy", settings: { sdTone: 1, sdSnappy: 0.5 } },
		{ name: "No Snares", settings: { sdTone: 0.5, sdSnappy: 0 } }
	],
	lt: tomPresets("ltTuning"),
	mt: tomPresets("mtTuning"),
	ht: tomPresets("htTuning"),
	cp: [
		{ name: "Factory", settings: { cpReverb: 0.5 } },
		{ name: "Dry", settings: { cpReverb: 0.1 } },
		{ name: "Big Room", settings: { cpReverb: 0.85 } }
	],
	cb: [
		{ name: "Factory", settings: { cbDecay: 0.5 } },
		{ name: "Short", settings: { cbDecay: 0.1 } },
		{ name: "Long", settings: { cbDecay: 0.9 } }
	],
	cy: [
		{ name: "Factory", settings: { cyTone: 0.5, cyDecay: 0.5 } },
		{ name: "Dark Wash", settings: { cyTone: 0, cyDecay: 1 } },
		{ name: "Bright Ride", settings: { cyTone: 1, cyDecay: 0.6 } },
		{ name: "Splash", settings: { cyTone: 0.8, cyDecay: 0 } }
	],
	oh: [
		{ name: "Factory", settings: { ohDecay: 0.5 } },
		{ name: "Tight", settings: { ohDecay: 0.1 } },
		{ name: "Long", settings: { ohDecay: 1 } }
	]
}
