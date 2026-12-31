export interface KnobOptions {
	readonly label: string
	readonly ariaLabel: string
	readonly min: number
	readonly max: number
	readonly step: number
	readonly defaultValue: number
	readonly accent: boolean
	readonly format: (value: number) => string
	readonly onInput: (value: number) => void
}

/** Degrees swept from minimum to maximum, as on the hardware's eleven-mark dials. */
const SWEEP = 300
/** Vertical drag, in CSS pixels, that covers the full range. */
const DRAG_RANGE = 160

const TICKS = Array.from({ length: 11 }, (_, i) => {
	const angle = ((i / 10 - 0.5) * SWEEP * Math.PI) / 180
	const [sin, cos] = [Math.sin(angle), Math.cos(angle)]
	const at = (r: number) => `${(24 + sin * r).toFixed(1)} ${(24 - cos * r).toFixed(1)}`
	return `M${at(19)}L${at(i % 5 === 0 ? 23.5 : 22)}`
}).join("")

/** Rotary control: drag, wheel, arrow keys, double-click to reset. Shift is fine adjustment. */
export class Knob {
	readonly element: HTMLElement
	private readonly dial: HTMLElement
	private readonly readout: HTMLElement
	private value: number

	constructor(private readonly options: KnobOptions) {
		this.value = options.defaultValue
		this.element = document.createElement("div")
		this.element.className = `knob${options.accent ? " level" : ""}`
		this.element.innerHTML = `
			<div class="dial" role="slider" tabindex="0">
				<svg viewBox="0 0 48 48" aria-hidden="true"><path d="${TICKS}"/></svg>
				<div class="cap"></div>
			</div>
			<span class="knob-label"></span>
		`
		this.dial = this.element.querySelector<HTMLElement>(".dial")!
		this.readout = this.element.querySelector<HTMLElement>(".knob-label")!
		this.dial.setAttribute("aria-label", options.ariaLabel)
		this.dial.setAttribute("aria-valuemin", String(options.min))
		this.dial.setAttribute("aria-valuemax", String(options.max))
		this.set(this.value)
	}

	/** Show a value without reporting it as user input. */
	set(value: number): void {
		const { min, max, format, label, ariaLabel } = this.options
		this.value = value
		const turn = ((value - min) / (max - min) - 0.5) * SWEEP
		this.dial.style.setProperty("--turn", `${turn}deg`)
		this.dial.setAttribute("aria-valuenow", String(value))
		this.dial.setAttribute("aria-valuetext", format(value))
		this.dial.title = `${ariaLabel}: ${format(value)}\nDrag up/down · double-click to reset`
		this.readout.textContent = this.element.classList.contains("turning") ? format(value) : label
	}

	bind(signal: AbortSignal): void {
		const { min, max, step, defaultValue } = this.options
		const range = max - min
		let lastY = 0
		let raw = 0

		this.dial.addEventListener(
			"pointerdown",
			(event) => {
				if (event.button !== 0) return
				event.preventDefault()
				this.dial.focus({ preventScroll: true })
				this.dial.setPointerCapture(event.pointerId)
				lastY = event.clientY
				raw = this.value
				this.showValue(true)
			},
			{ signal }
		)
		this.dial.addEventListener(
			"pointermove",
			(event) => {
				if (!this.dial.hasPointerCapture(event.pointerId)) return
				const fine = event.shiftKey ? 0.2 : 1
				raw = Math.max(min, Math.min(max, raw + ((lastY - event.clientY) / DRAG_RANGE) * range * fine))
				lastY = event.clientY
				this.input(raw)
			},
			{ signal }
		)
		this.dial.addEventListener("lostpointercapture", () => this.showValue(false), { signal })
		this.dial.addEventListener("dblclick", () => this.input(defaultValue), { signal })
		this.dial.addEventListener(
			"wheel",
			(event) => {
				// Only a focused knob captures the wheel, so the page still scrolls past the panel.
				if (!this.element.contains((this.dial.getRootNode() as ShadowRoot).activeElement)) return
				event.preventDefault()
				this.input(this.value - Math.sign(event.deltaY) * range * (event.shiftKey ? 0.01 : 0.04))
			},
			{ signal, passive: false }
		)
		this.dial.addEventListener("focus", () => this.showValue(true), { signal })
		this.dial.addEventListener("blur", () => this.showValue(false), { signal })
		this.dial.addEventListener(
			"keydown",
			(event) => {
				const big = Math.max(step, range / 10)
				const small = event.shiftKey ? step : Math.max(step, range / 50)
				const next: Record<string, number> = {
					ArrowUp: this.value + small,
					ArrowRight: this.value + small,
					ArrowDown: this.value - small,
					ArrowLeft: this.value - small,
					PageUp: this.value + big,
					PageDown: this.value - big,
					Home: min,
					End: max
				}
				if (!(event.key in next)) return
				event.preventDefault()
				event.stopPropagation()
				this.input(next[event.key])
			},
			{ signal }
		)
	}

	private showValue(on: boolean): void {
		this.element.classList.toggle("turning", on)
		this.set(this.value)
	}

	private input(value: number): void {
		const { min, max, step, onInput } = this.options
		const clamped = Math.max(min, Math.min(max, value))
		const next = Number((min + Math.round((clamped - min) / step) * step).toFixed(4))
		if (next === this.value) return
		this.set(next)
		onInput(next)
	}
}
