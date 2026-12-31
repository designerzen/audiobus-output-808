import { TR808_KIT_LIST, TR808_PRESET_LIST, type TR808Element } from "../index.ts"

const machine = document.querySelector<TR808Element>("#machine")!
const presetGrid = document.querySelector<HTMLElement>("#preset-grid")!
const midiBtn = document.querySelector<HTMLButtonElement>("#midi-btn")!
const midiStatus = document.querySelector<HTMLElement>("#midi-status")!

const cards = new Map<string, HTMLButtonElement>()

function setActiveCard(id: string) {
	for (const [presetId, card] of cards) {
		card.classList.toggle("active", presetId === id)
	}
}

for (const preset of TR808_PRESET_LIST) {
	const btn = document.createElement("button")
	btn.type = "button"
	btn.className = "preset-card" + (preset.id === "planet-rock" ? " active" : "")
	btn.setAttribute("role", "listitem")
	btn.innerHTML = `
		<div class="preset-head">
			<strong>${preset.name}</strong>
			<span class="preset-meta">${preset.era} · ${preset.bpm} BPM</span>
		</div>
		<span class="preset-meta">${preset.genre}</span>
		<span class="preset-desc">${preset.description}</span>
	`
	btn.addEventListener("click", () => {
		machine.loadPreset(preset.id, true)
		setActiveCard(preset.id)
		if (preset.id !== "clear" && !machine.playing) {
			void machine.play()
		}
	})
	presetGrid.append(btn)
	cards.set(preset.id, btn)
}

machine.addEventListener("tr808-preset", (event) => {
	const detail = (event as CustomEvent<{ id: string }>).detail
	if (detail?.id) {
		setActiveCard(detail.id)
	}
})

const kitGrid = document.querySelector<HTMLElement>("#kit-grid")!
for (const kit of TR808_KIT_LIST) {
	const btn = document.createElement("button")
	btn.type = "button"
	btn.className = "preset-card"
	btn.innerHTML = `<strong>${kit.name}</strong><span class="preset-desc">${kit.description}</span>`
	btn.addEventListener("click", () => {
		machine.loadKit(kit.id)
		if (!machine.playing) {
			void machine.trigger("bd", 0.9)
		}
	})
	kitGrid.append(btn)
}

// Optional Web MIDI controller support
midiBtn.addEventListener("click", async () => {
	if (!navigator.requestMIDIAccess) {
		midiStatus.textContent = "Web MIDI not supported in this browser"
		return
	}
	try {
		const access = await navigator.requestMIDIAccess()
		const inputs = Array.from(access.inputs.values())
		for (const input of inputs) {
			input.onmidimessage = (msg) => {
				const data = msg.data
				if (!data || data.length < 3) return
				const status = data[0] & 0xf0
				const note = data[1]
				const vel = data[2]
				if (status === 0x90 && vel > 0) {
					void machine.noteOn(note, vel)
				}
			}
		}
		midiStatus.textContent = inputs.length
			? `MIDI connected (${inputs.length} input${inputs.length > 1 ? "s" : ""})`
			: "No MIDI inputs detected"
	} catch {
		midiStatus.textContent = "MIDI permission denied"
	}
})
