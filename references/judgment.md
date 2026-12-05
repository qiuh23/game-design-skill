# Irreducible Design & UX Judgment

1. **Tactile Craft vs Generic AI Smell**
   - Build physical tabletop materiality (warm paper, parchment, felt, brass, crisp card edges, subtle tactile press feedback).
   - Reject purple-blue gradients, heavy glassmorphism (`backdrop-filter: blur`), emoji icons, and flat unresponsive blocks.
   - Never reuse a sibling game's signature palette or theme (`magical-athlete-online`, `wizard-friends`, `catan-friends`).

2. **Living Homepage Hierarchy**
   - Keep the mobile portrait landing screen zero-scroll: minimal icon-only topbar, living tabletop stage occupying ~60–70% visual centerpiece, compact bottom 3-slot dock, and collapsed/demoted secondary info (recoverable room link, collapsed public room list).
   - Keep room-join forms inside a dedicated modal rather than crowding the landing stage.
   - Atmospheric flavor phrases belong in headings/subtitles, never replacing standardized action verbs.

3. **In-Game Stage Economy & Camera Trade-offs**
   - Protect ≥90% pure playable stage: collapse room code into menu first row in-game, and keep non-turn views free of dead/disabled primary action bars.
   - Match visibility strategy to camera model: fixed-camera card tables rely on `36px` auto-peek hand edges; free-pan/zoom boards rely on `opacity: 0.12` drag-fade and yield auto-camera immediately on manual user drag.

4. **Irreversibility & Honest Semantics**
   - Use 1-step commit only for low-cost isolated actions; default to 2-step preview→confirm for dense touch grids or high-irreversibility moves.
   - Return-to-lobby confirmation and leave-room dialogs must describe actual server seat-retention rules without promising release behavior the server does not implement.
