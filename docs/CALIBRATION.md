# Calibration

The voices were fitted to Michael Fischer's 1994 sample set: 116 recordings of one TR-808 (serial no. 103852), made from the individual outputs with each sound-shaping knob at 0, 25, 50, 75 and 100 %. The recordings were used only for measurement. None are included here.

## What the machine measures

| Voice | Measured behaviour |
| --- | --- |
| Bass drum | Bridged-T at 133 Hz for 5 ms, then a glide from about 63 to 49.7 Hz. Part of the glide happens inside each cycle, because Q43 leaks on one half of the swing. Decay time constant 14 ms to 533 ms. Tone changes only the trigger click. |
| Snare drum | Two damped sines, 172.1 Hz (28.5 ms) and 340 Hz (8.9 ms), plus noise peaking around 3 kHz with a decay of about 37 ms. |
| Toms | 81–99, 125–154 and 170–211 Hz across the Tuning range, with a 1–9 % glide and quiet low-passed noise. |
| Congas | 185–225, 259–319 and 375–466 Hz, almost no glide. |
| Metal bank | Squares at 345.5, 486.2, 558.5, 630.7, 823.9 and 852.0 Hz with a constant 75 µs switching offset. The cowbell uses 558.5 and 823.9 Hz. |
| Claves | 2422 Hz, 9.6 ms. |

These are one unit's values. Trimmers and component tolerance move other machines by several percent; published SPICE figures for the metal bank differ from this unit's.

## Remaining error

Median level difference over time (2 ms frames at the attack) and nine frequency bands (eight for tonal voices), weighted towards the loud parts. "Before" is version 1.0.

| Voice | Before | Now |
| --- | --- | --- |
| Bass drum | 13.1 dB | 1.6 dB |
| Snare drum | 12.0 dB | 2.0 dB |
| Low / mid / high tom | 9.8 / 10.7 / 12.1 dB | 1.9 / 1.2 / 1.2 dB |
| Low / mid / high conga | 7.1 / 11.3 / 10.1 dB | 0.8 / 0.5 / 0.4 dB |
| Rim shot | 24.1 dB | 1.6 dB |
| Claves | 5.2 dB | 1.9 dB |
| Hand clap | 14.5 dB | 3.0 dB |
| Maracas | 16.0 dB | 1.7 dB |
| Cowbell | 17.6 dB | 1.9 dB |
| Cymbal | 14.1 dB | 2.7 dB |
| Open / closed hi-hat | 6.2 / 12.7 dB | 2.7 / 1.9 dB |

Noise and the metal oscillators free-run, so those voices can never match a recording sample for sample.

## Instability

At 0 % (the default) the engine is the calibrated machine. Above that it adds:

- **Unrecovered charge.** A hit that arrives before the voice has recovered (120 ms time constant) starts with a fuller envelope, a lower trigger and shifted filters. The two hats share this state.
- **Supply dip.** Each hit, the kick most, briefly slows the six metal oscillators by unequal amounts.
- **Wander.** The six oscillators drift slowly and independently, and each hit varies slightly in level and tone.

These amounts are modelled on how the circuit behaves and set by judgement. They are not measured, because the recordings contain only isolated hits.

## Limits

- The rim shot matches in spectrum and envelope, not waveform shape.
- The cymbal is weakest with Tone at 0 (up to about 4 dB).
- The recordings hold one accent level, so the response to softer hits is modelled, not measured.
- BD Tune, CP Tail, CB Decay, Drive and Width are not on the original. At their defaults they do nothing.
- Balance between voices is a conventional mix, not a measurement, because the recordings were made with every Level at maximum.
