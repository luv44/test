# Mars_Tornado_Final.mp4 - quality verification report

## Output (measured with ffprobe)
H.264 video 1080x1920, 30 fps, 1302 frames (43.40 s); AAC audio 43.49 s. Narration 42.99 s + ending. File 32.8 MB.
Frames were rendered with the uploaded kit engine (Three.js 0.170.0 from the uploaded package, headless Chromium via Playwright, software GL) in 10 resumable parts, then joined with FFmpeg.
Note: the video track is 3 frames (0.09 s) shorter than the audio; both end on black.

## What was reused
engine.js (renderer, toon look, human rig + canvas faces, camera fit(), caption engine), film-render.js (board/shots/part/all), align.py (pocketsphinx forced alignment), the
skill workflow. Added: Mars terrain/mountains/craters/rocks, astronaut with transparent helmet and backpack, particle dust-tornado character with face,
storm wall, rocket with animated door, cabin interior with observation window, 27 shots, mood/lighting changes, subscribe+bell overlay, synthesized sound effects.
Engine edits: caption scale-pop made time-based, and a filter that deletes U+0022/U+201C/U+201D from any caption text. No Blender, Roblox Studio, paid API or generator used.

## Checks that were performed
| Check | Result |
|---|---|
| Storyboard frame for every shot before the full render | done (board/sheet.jpg), 3 rounds of fixes |
| Start / middle / end frame of every one of the 27 shots inspected | done (checks sheets); fixed camera inside rocks/terrain/storm, backs-of-head interiors, rock-hide framing, storm wall, exterior cabin view direction |
| Final MP4 contact sheet (20 frames across the video) | done (final_contact.jpg) |
| Caption sync vs real audio | alignment from align.py on the uploaded WAV; all 18 sentence onsets compared with ffmpeg silencedetect speech onsets: within 0.1 s (largest: The door closed, 0.10 s) |
| Double quotation marks | 0 occurrences of U+0022, U+201C, U+201D in the SRT, in all 114 word tokens, and the engine strips them before drawing; the script has none |
| Captions 2-3 words, bold uppercase Inter, white with thick black outline, current word yellow, scale pop | in engine.js, visible in frames |
| Narration audible over effects | sfx mean -21.4 dB at gain 0.42 (about -29 dB) against narration mean -19.7 dB; final mix mean -19.8 dB, peak -0.9 dB |

## Checks that could NOT be performed / known flaws
* I cannot watch or listen to the video. Motion smoothness and audio balance were checked only from still frames and level measurements, not by playback.
* Caption position: captions sit at 72.7% of the frame height, below the main subjects, but were not checked against the live YouTube Shorts UI. A close-up face can approach the caption band in a few shots.
* On the first frame of each word the scale pop can make neighbouring words touch (seen at 0.3 s, STOPSCROLLING). It was found after rendering and not re-rendered.
* The interior and window shots show the astronaut only partly; the window scene 21 (tornado gone) shows the empty landscape with no astronaut face.
* The astronaut and dust tornado are stylized blocky characters; the tornado is a particle cone with a face, not a physical simulation. Footsteps may slide slightly; legs have no knees (rigid kit rig).
* The rock-hiding shot is a wide shot, so the astronaut is small.
* Sound effects are synthesized (wind, footsteps, whistles, thunder, door, click, bell); their timing is cue-based and was not auditioned.
* The pocketsphinx alignment was not independently re-transcribed; the audio was assumed to match the supplied script, which the onset comparison supports.
* Additional installs: @fontsource/inter (Inter font, required by the kit), pocketsphinx. Playwright/Chromium were reused.
