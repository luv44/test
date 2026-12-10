# game-studio skill

Invoke in Claude Code with `/game-studio <concept>`. See `SKILL.md` for the 12-step workflow.

    scripts/analyse-concept.mjs   concept -> engine/libs/template recommendation (JSON)
    scripts/new-project.sh        scaffold games/<name> (--starter --physics --nav --demo)
    scripts/verify.mjs            SDK + certification checklist (pass/fail/warn/manual)
    scripts/responsive-test.mjs   browser responsiveness/input/FPS test, 4 viewports
    scripts/package.mjs           reproducible ZIPs + SHA256SUMS
    scripts/selftest.sh           unit tests (--e2e for full pipeline)
    assets/                       Controls, procedural graphics, original starter game
    references/                   engine choice, controls, YouTube Playables, testing
