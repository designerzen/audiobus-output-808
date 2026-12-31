/**
 * Roland TR-808 Rhythm Composer — Parameters, Voice Definitions & Schematic Constants
 *
 * Grounded in:
 * - Roland TR-808 Service Notes (Voicing Board VG3116-140)
 * - K. J. Werner, J. S. Abel, J. O. Smith III, "A Physically-Informed, Circuit-Bendable,
 *   Digital Model of the Roland TR-808 Bass Drum Circuit", DAFx-14 (2014)
 * - K. J. Werner, J. S. Abel, J. O. Smith III, "The TR-808 Cymbal: A Physically-Informed,
 *   Circuit-Bendable, Digital Model", ICMC/SMC-14 (2014)
 * - K. J. Werner, J. S. Abel, J. O. Smith III, "More Cowbell: A Physically-Informed,
 *   Circuit-Bendable, Digital Model of the TR-808 Cowbell", AES 137th Convention (2014)
 */

export type TR808VoiceId =
	| "bd"
	| "sd"
	| "lt"
	| "mt"
	| "ht"
	| "lc"
	| "mc"
	| "hc"
	| "rs"
	| "cl"
	| "cp"
	| "ma"
	| "cb"
	| "cy"
	| "oh"
	| "ch"

export interface TR808VoiceInfo {
	readonly id: TR808VoiceId
	readonly shortName: string
	readonly name: string
	readonly midiNote: number
	readonly group: "bass" | "snare" | "tom" | "conga" | "perc" | "metal"
	readonly color: string
}

export const TR808_VOICES: readonly TR808VoiceInfo[] = [
	{ id: "bd", shortName: "BD", name: "Bass Drum", midiNote: 36, group: "bass", color: "#d94126" },
	{ id: "sd", shortName: "SD", name: "Snare Drum", midiNote: 38, group: "snare", color: "#d94126" },
	{ id: "lt", shortName: "LT", name: "Low Tom", midiNote: 43, group: "tom", color: "#e37625" },
	{ id: "mt", shortName: "MT", name: "Mid Tom", midiNote: 47, group: "tom", color: "#e37625" },
	{ id: "ht", shortName: "HT", name: "High Tom", midiNote: 50, group: "tom", color: "#e37625" },
	{ id: "lc", shortName: "LC", name: "Low Conga", midiNote: 64, group: "conga", color: "#e37625" },
	{ id: "mc", shortName: "MC", name: "Mid Conga", midiNote: 63, group: "conga", color: "#e37625" },
	{ id: "hc", shortName: "HC", name: "High Conga", midiNote: 62, group: "conga", color: "#e37625" },
	{ id: "rs", shortName: "RS", name: "Rim Shot", midiNote: 37, group: "perc", color: "#e6b830" },
	{ id: "cl", shortName: "CL", name: "Claves", midiNote: 75, group: "perc", color: "#e6b830" },
	{ id: "cp", shortName: "CP", name: "Hand Clap", midiNote: 39, group: "perc", color: "#e6b830" },
	{ id: "ma", shortName: "MA", name: "Maracas", midiNote: 70, group: "perc", color: "#e6b830" },
	{ id: "cb", shortName: "CB", name: "Cowbell", midiNote: 56, group: "metal", color: "#e8e3d5" },
	{ id: "cy", shortName: "CY", name: "Cymbal", midiNote: 49, group: "metal", color: "#e8e3d5" },
	{ id: "oh", shortName: "OH", name: "Open Hi-Hat", midiNote: 46, group: "metal", color: "#e8e3d5" },
	{ id: "ch", shortName: "CH", name: "Closed Hi-Hat", midiNote: 42, group: "metal", color: "#e8e3d5" }
] as const

/**
 * General MIDI & classic Roland TR-808 MIDI note map.
 * Includes standard GM aliases (e.g. 35/36 for BD, 38/40 for SD, 41/43/45 for LT, 49/51/52/55/57 for CY).
 */
export const TR808_MIDI_NOTE_MAP: Readonly<Record<number, TR808VoiceId>> = {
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

/** Reference values measured from the calibration machine (see docs/CALIBRATION.md). */
export const TR808_SCHEMATIC = {
	/** Common trigger: 1 ms, 4 V (soft) to 14 V (full accent). */
	triggerPulseSec: 0.001,
	triggerMinVolts: 4,
	triggerMaxVolts: 14,
	/** Schmitt-trigger bank; the cowbell uses only the 823.9 and 558.5 Hz pair. */
	metallicOscFreqsHz: [852.0, 823.92, 630.65, 558.48, 486.23, 345.47] as readonly number[],
	bd: { attackHz: 133.4, attackSec: 0.005, nominalHz: 49.65 },
	sd: { lowShellHz: 172.1, highShellHz: 340 },
	toms: {
		ltNominalHz: 88.4,
		mtNominalHz: 135,
		htNominalHz: 187,
		lcNominalHz: 200.3,
		mcNominalHz: 281,
		hcNominalHz: 412.2
	},
	cl: { nominalHz: 2421.9 }
} as const

export interface TR808ParameterDef {
	readonly defaultValue: number
	readonly minValue: number
	readonly maxValue: number
	readonly step: number
	readonly label: string
	readonly unit?: string
}

export const TR808_PARAMETERS = {
	// Master section
	volume: { defaultValue: 0.85, minValue: 0, maxValue: 1, step: 0.01, label: "Master Volume" },
	accent: { defaultValue: 0.65, minValue: 0, maxValue: 1, step: 0.01, label: "Global Accent (VR3)" },
	masterDrive: { defaultValue: 0, minValue: 0, maxValue: 1, step: 0.01, label: "Analog Bus Drive" },
	stereoSpread: { defaultValue: 0, minValue: 0, maxValue: 1, step: 0.01, label: "Stereo Spread" },
	/** 0 is the calibrated machine; above it, hits vary and quick repeats change timbre. */
	instability: { defaultValue: 0, minValue: 0, maxValue: 1, step: 0.01, label: "Instability" },
	channel: { defaultValue: 0, minValue: 0, maxValue: 16, step: 1, label: "MIDI Channel" },

	// Bass Drum (BD)
	bdLevel: { defaultValue: 0.9, minValue: 0, maxValue: 1, step: 0.01, label: "BD Level (VR4)" },
	bdTone: { defaultValue: 0.5, minValue: 0, maxValue: 1, step: 0.01, label: "BD Tone (VR5)" },
	bdDecay: { defaultValue: 0.5, minValue: 0, maxValue: 1, step: 0.01, label: "BD Decay (VR6)" },
	bdTuning: { defaultValue: 0, minValue: -12, maxValue: 12, step: 0.1, label: "BD Tuning", unit: "st" },

	// Snare Drum (SD)
	sdLevel: { defaultValue: 0.85, minValue: 0, maxValue: 1, step: 0.01, label: "SD Level" },
	sdTone: { defaultValue: 0.5, minValue: 0, maxValue: 1, step: 0.01, label: "SD Tone" },
	sdSnappy: { defaultValue: 0.6, minValue: 0, maxValue: 1, step: 0.01, label: "SD Snappy" },

	// Low Tom / Low Conga (LT / LC)
	ltLevel: { defaultValue: 0.8, minValue: 0, maxValue: 1, step: 0.01, label: "LT / LC Level" },
	ltTuning: { defaultValue: 0.5, minValue: 0, maxValue: 1, step: 0.01, label: "LT / LC Tuning" },

	// Mid Tom / Mid Conga (MT / MC)
	mtLevel: { defaultValue: 0.8, minValue: 0, maxValue: 1, step: 0.01, label: "MT / MC Level" },
	mtTuning: { defaultValue: 0.5, minValue: 0, maxValue: 1, step: 0.01, label: "MT / MC Tuning" },

	// High Tom / High Conga (HT / HC)
	htLevel: { defaultValue: 0.8, minValue: 0, maxValue: 1, step: 0.01, label: "HT / HC Level" },
	htTuning: { defaultValue: 0.5, minValue: 0, maxValue: 1, step: 0.01, label: "HT / HC Tuning" },

	// Rim Shot / Claves (RS / CL)
	rsLevel: { defaultValue: 0.8, minValue: 0, maxValue: 1, step: 0.01, label: "RS Level" },
	clLevel: { defaultValue: 0.8, minValue: 0, maxValue: 1, step: 0.01, label: "CL Level" },

	// Hand Clap / Maracas (CP / MA)
	cpLevel: { defaultValue: 0.8, minValue: 0, maxValue: 1, step: 0.01, label: "CP Level" },
	cpReverb: { defaultValue: 0.5, minValue: 0, maxValue: 1, step: 0.01, label: "CP Reverb Tail" },
	maLevel: { defaultValue: 0.8, minValue: 0, maxValue: 1, step: 0.01, label: "MA Level" },

	// Cowbell (CB)
	cbLevel: { defaultValue: 0.8, minValue: 0, maxValue: 1, step: 0.01, label: "CB Level" },
	cbDecay: { defaultValue: 0.5, minValue: 0, maxValue: 1, step: 0.01, label: "CB Decay" },

	// Cymbal (CY)
	cyLevel: { defaultValue: 0.8, minValue: 0, maxValue: 1, step: 0.01, label: "CY Level" },
	cyTone: { defaultValue: 0.5, minValue: 0, maxValue: 1, step: 0.01, label: "CY Tone" },
	cyDecay: { defaultValue: 0.5, minValue: 0, maxValue: 1, step: 0.01, label: "CY Decay" },

	// Open Hi-Hat (OH)
	ohLevel: { defaultValue: 0.8, minValue: 0, maxValue: 1, step: 0.01, label: "OH Level" },
	ohDecay: { defaultValue: 0.5, minValue: 0, maxValue: 1, step: 0.01, label: "OH Decay" },

	// Closed Hi-Hat (CH)
	chLevel: { defaultValue: 0.8, minValue: 0, maxValue: 1, step: 0.01, label: "CH Level" }
} as const satisfies Record<string, TR808ParameterDef>

export type TR808ParameterKey = keyof typeof TR808_PARAMETERS
export type TR808Settings = Record<TR808ParameterKey, number>

export function createDefaultTR808Settings(): TR808Settings {
	return Object.fromEntries(
		Object.entries(TR808_PARAMETERS).map(([key, def]) => [key, def.defaultValue])
	) as TR808Settings
}
