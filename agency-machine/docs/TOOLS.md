# Verified tool registry (checked 2026-12-11)
Verification = repo exists under the expected owner, not archived, active push in the last weeks, LICENSE file read from a
shallow clone. Stars are from GitHub search at check time. Commit SHAs of vendored copies are in `vendor/**/SOURCE`.

| Tool | Official repo | Licence (read from LICENSE) | Status here | Why / why not |
|---|---|---|---|---|
| Agent library | msitarzewski/agency-agents | MIT | **vendored** 15 agents | personas for the 15 roles |
| Scrapling | D4Vinci/Scrapling | BSD-3-Clause | **installed** (`.venv`, `scrapling[fetchers]`) | free local Apify replacement; used in HTTP-only mode, no stealth/browsers |
| Marketing Skills | coreyhaines31/marketingskills | MIT | **vendored** 12 of 53 skills | copy, offers, competitor-profiling, prospecting, cold-email, CRO... |
| UI/UX Pro Max | nextlevelbuilder/ui-ux-pro-max-skill | MIT | **vendored** + runs (python stdlib) | design-system generator for pages |
| Impeccable | pbakaus/impeccable | Apache-2.0 | **vendored** skill (`vendor/skills/impeccable/skill`) | design critique/polish vocabulary (used as guidance; its CLI not installed) |
| Playwright | microsoft/playwright | Apache-2.0 | **installed** (npm, uses preinstalled Chromium) | screenshots/tests of landing pages |
| HyperFrames | heygen-com/hyperframes | Apache-2.0 | **installed** (npm `hyperframes`) | HTML -> MP4 video rendering |
| Last30days | mvanhorn/last30days-skill | MIT | verified, **not installed** | most sources need API keys (paid/ToS-gated) and the sandbox blocks the web; revisit when approved |
| Whisper | openai/whisper | MIT | verified, **not installed** | pulls PyTorch (GBs); only needed for transcription. `pip install openai-whisper` when a job needs captions |
| OpenCut | OpenCut-app/OpenCut | MIT | verified, **not installed** | browser GUI editor; redundant with HyperFrames headless rendering |
| OpenMontage | OpenMontageInc/OpenMontage | **AGPL-3.0** | verified, **not installed** | network-copyleft; heavy; many pipelines call paid APIs. HyperFrames covers need |
| Voicebox | jamiepine/voicebox | MIT | verified, **not installed** | desktop voice-cloning app, GPU/model downloads; cloning a person's voice needs recorded consent |
| Activepieces | activepieces/activepieces | MIT + proprietary `ee/` dirs | verified, **not installed** | self-hosted Docker server; automation could publish/send, so deferred until you approve flows |
| "Claude-Memo" | **no repo with this exact name found.** Closest: thedotmack/claude-mem (Apache-2.0) | - | **ambiguous, not installed** | replaced by own Super Brain (`brain/`); tell me the intended repo if different |
