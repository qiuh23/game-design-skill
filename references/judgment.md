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

5. **Global Room Chat Anchoring & Live Message Previews**
   - Keep `cn` editions strictly chat-free (no trigger, panel, preview, or server chat acceptance).
   - On `global` editions, room chat must expand as a **non-modal popover anchored directly next to its trigger button** (borrowing `wizard-friends`'s pattern)—never a centered full-screen modal with dimmed backdrop blocking the tabletop. Mount the chat root outside frequent game-state re-renders so typing and scroll position are never interrupted; clamp within `visualViewport` (docking cleanly above virtual keyboards on mobile) and dismiss via Escape, close button, or outside click.
   - When chat is closed, live incoming messages from other players must surface a **clickable preview popup anchored near the chat trigger** (~8 s auto-dismiss + ~220 ms fade, pausing on hover/focus, avoiding HUD collisions; silent on own messages, initial room hydration, reconnect backlog, and while modal dialogs are open) alongside an unread indicator (`99+` cap or accessible count).

6. **At-a-Glance Strategic HUD vs. Pure Stage Balance**
   - Protect ≥90% pure stage without permanent cluttered sidebars, while surfacing high-frequency tactical state (building category counts, produced/tradeable resources, science/military summaries) in ultra-compact, clickable HUD strips/chips that drag-fade with the HUD and open full ledgers on demand.

7. **3D Stage Building Prominence & Category Readability**
   - Constructed 3D island/board buildings must stand generously scaled and sunlit above terrain with crisp material contrast and unmistakable rule-category visual cues (vibrant roof/accent saturation plus category-colored architectural plinth trim or banner finials), so city composition reads directly on the 3D stage without permanent floating text labels.
