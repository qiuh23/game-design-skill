# Agent Instructions

- Executable contracts live in `src/contracts/`, static linters in `src/linters/`, and geometry/protocol verifiers in `src/verifiers/`.
- Run `npm test` and `node src/cli.ts --repo <dir>` to verify changes.
- Read `SKILL.md` and `references/judgment.md` for aesthetic and UX judgment not captured by static checks.
- Guardrails:
  1. Never silently alter server/gameplay protocol during UI changes; isolate protocol conflicts first.
  2. Never treat a single-site (`cn` or `global` only) build as dual-site release readiness.
  3. Passing builds, tests, or screenshots do not replace real-device review; revert rejected PRs cleanly.
