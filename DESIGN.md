# DESIGN — "Dead Air at 04:04"

Direction file for the agent (antislop and Taste Skill read this). Written by the team from the chosen concept in AGENTS.md. Taste Skill may propose refinements (especially fonts); wait for approval before changing anything here.

## Mood
A dead radio station at four in the morning. Quiet, cold, a little tender. Restraint over spectacle: slow drift, long pauses, small precise movements. The scare is silence, not a jump.

## Palette (our own variant of the Haunted tone; contrast measured against the dark backgrounds)
| Token | Hex | Use | Contrast on #100b0d |
| --- | --- | --- | --- |
| --cabinet | #100b0d | Page background (panels may step up to #1a1214) | n/a |
| --bone | #ece3d3 | Primary text, station lettering | 15.3:1 |
| --muted | #a39a8d | Secondary text, labels, readout captions | 7.0:1 |
| --ink | #f0646a | Recording ink: alerts, the 404, active marks | 6.3:1 |
| --phosphor | #8fd68a | Signal locked, "on air", success only | 11.3:1 |
| --ink-dim | #b8474c | Decorative lines and large graphics ONLY (3.8:1, fails for body text) | 3.8:1 |

- Phosphor green is rare: it only appears when the signal is good, so it means something.
- No gradients as decoration. Texture comes from film-like grain and static, not glow or blur.
- No glassmorphism, no purple, no stacked shadows.

## Typography
- Two families maximum. A condensed station-lettering display face for the headline, callsign and frequency; a monospace for readouts, logs and the transmission text.
- Taste Skill proposes the specific fonts (open-license, e.g. Google Fonts), self-hosted or via next/font so nothing breaks offline. Credit them in the README.
- Hierarchy: frequency readout and callsign are the largest elements; the plain-language explanation is clearly readable body text (at least 16px); labels are small caps in --muted.

### Taste Skill font proposal (pending your approval)
Phase 1 uses **system UI fonts only** until you approve one pair below. Then wire with `next/font/google` in `app/layout.tsx` and credit in README.

| Role | Font | Weights | License | Notes |
| --- | --- | --- | --- | --- |
| **Display** (headline, callsign, frequency) | [Archivo Narrow](https://fonts.google.com/specimen/Archivo+Narrow) | 600, 700 | [SIL OFL 1.1](https://scripts.sil.org/OFL) | Condensed station-plate feel; stays legible large on dark cabinet. Not the default Geist/Inter stack. |
| **Mono** (readouts, logs, transmission) | [IBM Plex Mono](https://fonts.google.com/specimen/IBM+Plex+Mono) | 400, 500 | [SIL OFL 1.1](https://openfontlicense.org/) | Broadcast log clarity at small sizes; phosphor readouts stay crisp. |

**Alternate display** (if Archivo Narrow feels too corporate): [Pathway Gothic One](https://fonts.google.com/specimen/Pathway+Gothic+One) (OFL) — narrower, more roadside-sign / call letters.

**Rejected for this world:** Bebas Neue and Oswald (overused in AI layouts), Share Tech Mono (too sci-fi HUD), Space Grotesk as display (too startup-default).

## Layout
- A receiver front panel, not a centered error card. The tower and signal field sit left or top, the readout and controls anchor the lower area, the explanation and Home link are always in view.
- 1440px: asymmetric panel layout. 360px: single column, panel stacks, controls reachable with the thumb, no horizontal scroll.
- Home link: persistent, in the frame, never covered by an overlay, working in a fresh tab.

## Signature visual
The radio tower with its beacon, drawn as simple line art (SVG), plus the glowing frequency readout. The tower appears in the loader and stays as a small mark in the receiver frame.

## Motion
- Slow and deliberate: carrier drift, grain, the beacon pulse, rings radiating from the tower.
- The loader counter overshoots 100 and runs to 404 in about 2-3 seconds, then cuts to the receiver. Skippable.
- Cursor: a small antenna reticle is optional. The static-glyph trail grows noisy when far and resolves into a clean ring when close.
- prefers-reduced-motion: no flicker, drift or trail; the loader is skipped; readouts update instantly; the interaction still works with the slider and the "tune automatically" button.
- Pause all loops when the tab is hidden.

## Sound (Web Audio only, all synthesized)
- Silent until the first click on an "Enable receiver" control. Visible mute at all times. Low default volume, limiter on the master bus. Suspend the audio context when the tab is hidden.
- Hunt phase: noise bed through a band-pass that opens as the cursor warms up; tick rate rises as the cursor nears; carrier pitch rises with proximity; stereo pan follows cursor x.
- Fine-tune phase: reference tone vs station carrier; detune sets the beat rate; the beat slows to zero at 40.4 MHz; a soft "lock" cue. Detented dial clicks.
- Every cue has a visual twin (readout, meter, glyph trail) so the page works fully on mute.

## Copy voice
Dry, specific, atmospheric. Short sentences. No "Oops", no hype, no exclamation marks, no filler jokes. The humor is deadpan.

Drafts (to be sharpened with antislop-copywriting; the path and callsign are filled in at runtime):
- Headline: "Nothing is broadcasting at {path}."
- Explanation: "That address went off air at 04:04 and has not come back. The page you wanted is gone, or was never here."
- Primary escape link: "Back to the main broadcast"
- Hint after about 10 seconds with no progress: "Move slowly. The signal is closer to the warm side."
- Skip control: "Tune automatically"
- Transmission fragments (6-8 total, each under about 25 words, each ends by pointing home). Example seeds:
  - "This is the night desk. If you can hear this, the lights are still on somewhere. The way back is the front door."
  - "We signed off early. Nobody was listening, which is why we are glad it is you. Home is where the carrier is strongest."
  - "Log entry, 04:04. Transmitter fine, building quiet. Whoever finds this: the way home is one step from here."
- Tab-away title: "still transmitting…" (and the normal title on return).

## States to design and test
Loader, hunt (cold, warm, hot), revealed (callsign shown), fine-tune (off, near, locked), transmission resolving, final message with Home button, idle decay after lingering, keyboard focus-visible everywhere, muted/unmuted, reduced motion, 360px and 1440px, slow network.