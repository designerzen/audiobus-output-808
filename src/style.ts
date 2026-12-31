export const STYLES = `
:host {
	display: block;
	container-type: inline-size;
	color: #ece6d6;
	font: 11px/1.3 "Helvetica Neue", Helvetica, Arial, system-ui, sans-serif;
	color-scheme: dark;
	user-select: none;
	-webkit-user-select: none;
	--red: #d8392b;
	--orange: #ee7a22;
	--yellow: #f0bb2c;
	--ivory: #efe9d9;
	--panel: #2c2b29;
}
* { box-sizing: border-box; }
[hidden] { display: none !important; }
button, select { font: inherit; color: inherit; }
:focus-visible { outline: 2px solid var(--yellow); outline-offset: 2px; }
.chassis {
	background: linear-gradient(180deg, #353330 0, var(--panel) 90px, #242321 100%);
	border-radius: 10px;
	padding: 16px 18px 14px;
	box-shadow: inset 0 1px 0 #55524c, inset 0 -4px 0 #151413, 0 14px 34px rgba(0,0,0,.5);
	outline: none;
}

header { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 22px; }
.brand { margin-right: auto; }
.brand strong {
	display: block;
	font-size: 25px;
	line-height: 1;
	font-weight: 700;
	letter-spacing: -.02em;
	color: var(--orange);
}
.brand span { font-size: 11px; color: #cfc8b6; letter-spacing: .02em; }
.scope { width: 150px; height: 44px; border-radius: 5px; background: #11110f; box-shadow: inset 0 0 0 1px #000, 0 1px 0 #4a4843; }
.instability { gap: 0; }
.instability .check, .instability .range { height: 24px; }
.masters { display: flex; gap: 6px; }
.masters .knob { width: 54px; }

.field { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.field > span:first-child { font-size: 10px; color: #b9b2a1; }
.picker { display: flex; }
select {
	min-width: 0;
	height: 30px;
	padding: 0 8px;
	border: 1px solid #100f0e;
	border-radius: 5px;
	background: #181716;
	font-size: 12px;
	cursor: pointer;
}
select:hover { background-color: #211f1d; }
.picker select { width: 172px; border-radius: 0; border-inline-width: 0; font-weight: 600; color: var(--yellow); }
.picker button { width: 28px; border: 1px solid #100f0e; background: #3b3935; cursor: pointer; font-size: 10px; }
.picker button:first-child { border-radius: 5px 0 0 5px; }
.picker button:last-child { border-radius: 0 5px 5px 0; }
.picker button:hover { background: #4a4742; }

.strips {
	display: grid;
	grid-template-columns: repeat(11, minmax(0, 1fr));
	margin-top: 14px;
	border-top: 3px solid var(--orange);
	border-bottom: 1px solid #171615;
}
.strip {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 7px;
	min-width: 0;
	padding: 9px 5px 11px;
	border-left: 1px solid #1d1c1a;
	box-shadow: inset 1px 0 0 #3d3b37;
}
.strip:first-child { border-left: 0; box-shadow: none; }
.strip.selected { background: rgba(238,122,34,.09); }
.strip h3 {
	margin: 0;
	min-height: 28px;
	display: flex;
	align-items: center;
	text-align: center;
	font-size: 11px;
	line-height: 1.2;
	font-weight: 700;
	color: var(--ivory);
}
.patch {
	width: 100%;
	height: 22px;
	padding: 0 13px 0 5px;
	font-size: 10px;
	color: #d8d1bf;
	appearance: none;
	background-image: linear-gradient(45deg, transparent 50%, var(--orange) 50%), linear-gradient(-45deg, transparent 50%, var(--orange) 50%);
	background-size: 4px 4px;
	background-position: right 8px center, right 4px center;
	background-repeat: no-repeat;
}
.patch-gap { height: 22px; }

.knob { display: flex; flex-direction: column; align-items: center; gap: 1px; width: 100%; }
.dial { position: relative; width: 46px; height: 46px; cursor: ns-resize; touch-action: none; border-radius: 50%; }
.dial svg { position: absolute; inset: 0; stroke: #d3cbb8; stroke-width: 1.5; fill: none; }
.cap {
	position: absolute;
	inset: 8px;
	border-radius: 50%;
	background: radial-gradient(circle at 50% 50%, #e9e2cf 0 52%, #191816 54% 100%);
	box-shadow: 0 2px 4px rgba(0,0,0,.55);
	transform: rotate(var(--turn, 0deg));
}
.level .cap { background: radial-gradient(circle at 50% 50%, var(--orange) 0 52%, #191816 54% 100%); }
.cap::after { content: ""; position: absolute; left: 50%; top: 0; width: 3px; height: 13px; margin-left: -1.5px; border-radius: 1px; background: #fff; box-shadow: 0 0 0 .5px #191816; }
.dial:hover svg { stroke: var(--ivory); }
.knob-label { font-size: 10px; color: #cfc8b6; white-space: nowrap; }
.turning .knob-label { color: var(--yellow); font-variant-numeric: tabular-nums; }

.pads { display: flex; gap: 4px; width: 100%; margin-top: auto; }
.pad {
	flex: 1;
	min-width: 0;
	height: 44px;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	gap: 5px;
	border: 0;
	border-radius: 4px;
	background: linear-gradient(180deg, #56524b, #403d38);
	box-shadow: inset 0 1px 0 #756f65, 0 3px 0 #161513;
	font-weight: 700;
	cursor: pointer;
	touch-action: manipulation;
}
.pad:hover { background: linear-gradient(180deg, #635e56, #494640); }
.pad:active, .pad.hit { transform: translateY(2px); box-shadow: inset 0 1px 0 #756f65, 0 1px 0 #161513; }
.led { width: 8px; height: 8px; border-radius: 50%; background: #4a1712; box-shadow: inset 0 0 0 1px rgba(0,0,0,.45); }
.pad.hit .led { background: #ff4a2e; box-shadow: 0 0 8px #ff4a2e; }

.transport { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 10px 16px; margin: 14px 0 12px; }
.run {
	min-width: 116px;
	height: 40px;
	border: 0;
	border-radius: 5px;
	background: linear-gradient(180deg, #f4efe2, #d5cdb9);
	box-shadow: 0 3px 0 #161513;
	color: #1d1b18;
	font-size: 13px;
	font-weight: 700;
	cursor: pointer;
}
.run:active { transform: translateY(2px); box-shadow: 0 1px 0 #161513; }
.run.playing { background: linear-gradient(180deg, #ee5a41, var(--red)); color: #fff; }
.range { display: flex; align-items: center; gap: 8px; height: 30px; }
.range output { min-width: 34px; font-size: 13px; font-weight: 700; color: var(--yellow); font-variant-numeric: tabular-nums; }
input[type=range] { width: 104px; accent-color: var(--orange); }
.check { display: flex; align-items: center; gap: 6px; height: 30px; font-size: 11px; color: #cfc8b6; cursor: pointer; }
.check input { accent-color: var(--orange); }
.flat { height: 30px; padding: 0 11px; border: 1px solid #100f0e; border-radius: 5px; background: #3b3935; font-size: 11px; cursor: pointer; }
.flat:hover { background: #4a4742; }
.flat[aria-expanded=true] { background: var(--ivory); color: #1d1b18; }
.spacer { flex: 1; }

.editing { margin: 0 0 6px; font-size: 11px; color: #b9b2a1; }
.editing b { color: var(--ivory); }
.steps { display: grid; grid-template-columns: repeat(16, minmax(0, 1fr)); gap: 8px 6px; }
.step {
	height: 62px;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: space-between;
	padding: 9px 0 8px;
	border: 0;
	border-radius: 4px;
	background: var(--key);
	box-shadow: inset 0 1px 0 rgba(255,255,255,.4), inset 0 -10px 14px rgba(0,0,0,.12), 0 4px 0 #161513;
	color: #1d1b18;
	font-size: 12px;
	font-weight: 700;
	cursor: pointer;
	touch-action: manipulation;
}
.bank-0 { --key: var(--red); }
.bank-1 { --key: var(--orange); }
.bank-2 { --key: var(--yellow); }
.bank-3 { --key: var(--ivory); }
.step.bank-0 { color: #fff; }
.step:active { transform: translateY(2px); box-shadow: 0 2px 0 #161513; }
.step .led { width: 11px; height: 11px; background: #3a1410; }
.step[data-state="1"] .led { background: #ff3a22; box-shadow: 0 0 0 1.5px #1d1b18, 0 0 9px #ff3a22; }
.step[data-state="2"] .led { width: 26px; border-radius: 6px; background: #ff3a22; box-shadow: 0 0 0 1.5px #1d1b18, 0 0 9px #ff3a22; }
.step.current { box-shadow: 0 0 0 2px var(--panel), 0 0 0 4px #fff; }

.overview { margin-top: 14px; display: grid; gap: 3px; }
.row { display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: 8px; align-items: center; }
.row > button { height: 19px; padding: 0 6px; border: 0; border-radius: 3px; background: none; text-align: left; font-size: 11px; color: #cfc8b6; cursor: pointer; white-space: nowrap; }
.row > button:hover { background: #3b3935; }
.row.selected > button { background: var(--orange); color: #1d1b18; font-weight: 700; }
.cells { display: grid; grid-template-columns: repeat(16, minmax(0, 1fr)); gap: 3px 6px; }
.cell { height: 17px; padding: 0; border: 0; border-radius: 3px; background: #1a1917; cursor: pointer; }
.cell:nth-child(8n+1), .cell:nth-child(8n+2), .cell:nth-child(8n+3), .cell:nth-child(8n+4) { background: #22211e; }
.cell:hover { background: #45423c; }
.cell[data-state="1"] { background: var(--key); opacity: .72; }
.cell[data-state="2"] { background: var(--key); box-shadow: inset 0 0 0 2px #fff; }
.cell.current { outline: 1px solid #fff; }

footer { margin-top: 12px; font-size: 10.5px; color: #a59e8e; }

@container (max-width: 900px) {
	.strips { grid-template-columns: repeat(6, minmax(0, 1fr)); }
	.strip { border-bottom: 1px solid #1d1c1a; }
}
@container (min-width: 561px) { .row .short { display: none; } }
@container (max-width: 560px) {
	.chassis { padding: 14px 12px; }
	.strips { grid-template-columns: repeat(3, minmax(0, 1fr)); }
	.steps { grid-template-columns: repeat(8, minmax(0, 1fr)); }
	.scope, footer { display: none; }
	.row { grid-template-columns: 34px minmax(0, 1fr); gap: 4px; }
	.row > button { padding: 0 4px; }
	.row .long { display: none; }
	.cells { gap: 2px; }
}
@media (prefers-reduced-motion: no-preference) {
	.led { transition: background .08s, box-shadow .08s; }
}
`
