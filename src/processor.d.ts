import type { TR808ParameterDef, TR808ParameterKey } from "./parameters.ts"

export default function registerTR808Processor(
	definitions: Record<TR808ParameterKey, TR808ParameterDef>,
	overrides?: Record<string, Record<string, unknown>>
): typeof AudioWorkletProcessor
