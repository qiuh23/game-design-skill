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

8. **Quiet Luxury & Restraint (Anti-Kitsch Discipline)**
   - Bold 3D and UI overhauls must achieve elegance through sculpted architectural form, calm matte grounds (80–85% restrained neutral/tabletop area), hairline geometry, disciplined negative space, and honest material contrast—never tacky web-game gold glare, ornate filigree clutter, gaudy multi-color RGB sweeps, heavy bevel frames, or decorative particle spam.
   - Translate structural craft patterns into each game's L3 material palette with severe restraint: slim recessed light channels (1–2px subtle glow) over neon floodlights; whisper-subtle satin/metallic directional sheen on special cards over garish rainbow overlays; crisp geometric emblems over noisy ornamental borders.

9. **Diegetic Tabletop Telemetry & 3D Material Floor**
   - Anchor high-frequency table state inside the 3D table or board before adding floating DOM bars: per-seat recessed rim state channels, central recessed progress rings for ready/turn timers, a rotating central turn pointer, physical deck stack thickness with live count badges, and recessed seat life/score/token slots.
   - Separate scene depth cleanly across four layers (`environment-ground → sculpted-table-frame → matte-play-surface → high-contrast-pieces`). Main table card faces and pieces must respond to scene PBR lighting and standard-tier PMREM reflections rather than flat unlit materials; compact or smooth performance tiers may lower shadow resolution or secondary particles but must never strip core spatial anchors (rim state, center pointer, physical stacks).

10. **Non-Blocking Transient Feedback Triad**
    - Communicate phase transitions with brief, full-width horizontal slash banners (`≤1200ms`, zero dimmed modal backdrop, instant fade under `prefers-reduced-motion`) so the live tabletop remains unobstructed.
    - Route triggered abilities, blessings, and resolution steps into a compact edge-anchored stacked trigger feed (`≤3` visible items, `pointer-events: none`, auto-dismissing) paired with localized `+N / -N` delta pills anchored beside the modified readout.

11. **Tactical Decision Helpers & Ergonomic Action Splits**
    - For probability-, risk-, or cost-sensitive commits, dock a single-line tactical helper pill directly above the primary action button using semantic safe/caution/danger tiers and tabular numbers without leaking hidden information.
    - Separate frequent binary choices into opposing cool-vs-warm poles with unmistakable selected states while preserving the non-turn empty-dock rule.

12. **Structured Two-Column Inspectors & Visual Card Matrices**
    - Organize multi-faceted inspection overlays (player summary, abilities/blessings, hand, deck/discard/city ledgers) into a fixed summary column paired with tabbed detail panes, using muted watermarked empty slots to show capacity (e.g. `2/4`) and live target-slot arrows during shop/draft selection.
    - Render decks, played cards, and category inventories as visual mini-card matrices grouped by suit or rule category with clear drawn/discarded states rather than dense plain-text tables; isolate overlays via opaque/textured surfaces or clean scrims rather than heavy backdrop blur.

13. **Progressive 3D/UI Loading & Smooth Frame Pacing**
    - Never block first paint or home-dock interactivity on 3D downloads: render an immediate lightweight poster/2D stage first, then progressively cross-fade in either a curated lightweight 3D living-stage showcase (loading only the minimal showcase subset, never the full match asset library, with a `2D/3D` toggle and modal/background freeze) or defer 3D initialization until match entry when a static hero is chosen.
    - Pre-warm shaders and shared textures/geometries to prevent first-action stutter, reuse a single persistent `<canvas>` seamlessly from home showcase into live play (and across modal toggles, turns, and reconnects), batch repeated props via instancing, cache procedural Canvas textures instead of redrawing per frame, animate UI strictly via compositor-friendly `transform`/`opacity`, and throttle or pause RAF when idle, hidden, or behind modals.
