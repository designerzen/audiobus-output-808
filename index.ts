export {
	createDefaultTR808Settings,
	TR808_MIDI_NOTE_MAP,
	TR808_PARAMETERS,
	TR808_SCHEMATIC,
	TR808_VOICES,
	type TR808ParameterDef,
	type TR808ParameterKey,
	type TR808Settings,
	type TR808VoiceId,
	type TR808VoiceInfo
} from "./src/parameters.ts"
export {
	resolveTR808Kit,
	TR808_KIT_LIST,
	TR808_KITS,
	TR808_VOICE_PRESETS,
	type TR808Kit,
	type TR808Sound,
	type TR808VoicePreset
} from "./src/kits.ts"
export {
	TR808_PRESETS,
	TR808_PRESET_LIST,
	type StepState,
	type TR808Pattern,
	type TR808Preset
} from "./src/presets.ts"
export {
	EVENT_TR808_CONFIG,
	EVENT_TR808_TRIGGER,
	TR808Engine,
	type TR808TriggerDetail
} from "./src/tr-808-engine.ts"
export { TR808Element } from "./src/tr-808-element.ts"
export { default as registerTR808Processor } from "./src/processor.js"
