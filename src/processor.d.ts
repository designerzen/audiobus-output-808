import type { TR808ParameterDef, TR808ParameterKey } from "./parameters.ts"

export default function registerTR808Processor(
	definitions: Record<TR808ParameterKey, TR808ParameterDef>
): typeof AudioWorkletProcessor
