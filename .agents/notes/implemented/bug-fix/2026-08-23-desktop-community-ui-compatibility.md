# Agent Note: Desktop community UI compatibility

Status: implemented

English | [中文](2026-08-23-desktop-community-ui-compatibility.zh.md)

## Problem

The Tauri desktop carrier composes `@linxin666/dsh-web-ui-all`, so its skin center, task board, and pet run in the browser surface rather than the Codex terminal TUI. The released community packages assume a wide settings canvas, duplicate server-injected skin stylesheets, expose four technical background sliders without a coherent user model, clip the pet to the workspace WebView, and expose a pet animation table without connecting pointer input, position updates, or 8×11 manifest metadata to the rendered pet. The shipped desktop profile also loaded both `dshmarket` and the aggregate's older community-plugin index as separate first-level marketplace sections, and the Android controller mirrored the same catalog twice as Market and Community tabs.

## Decision

The repository-owned settings shell contains the dialog within the viewport, switches to a horizontal section rail in narrow windows, keeps plugin children shrinkable, and gives the collapsed settings trigger an accessible name.

Community-package corrections ship as version-pinned pnpm `patchedDependencies`. The skin-center patch adopts the server-injected skin links into one reference-counted activation, preserves the composer seat's readability mask, and limits shared backdrop treatment to the composer card. It replaces the four raw occlusion and blur sliders with one reading-comfort card: Clear, Balanced, and Immersive presets, an effect switch, live background-brightness and content-clarity previews, and advanced per-region controls. The patch keeps the four legacy fields and their explicit-zero semantics, so existing settings need no migration. The task-board patch adds stable view/action markers and uses container-width layouts: five equal columns when they fit and a bounded snap-scrolling board when they do not.

The desktop aggregate patch omits the legacy `web-ui-community-plugins` row because the product profile already ships the fuller `dshmarket` implementation. A separate dshmarket patch merges the twelve source-validated legacy records still absent from its upstream registry into the successfully loaded catalog, with online name, repository, and npm identities taking precedence. The records use the existing market search, categories, cards, and install flow; malformed sources never enter the supplemental allowlist. The aggregate retains the separate plugin manager and every non-market feature. The Android settings surface likewise keeps its dshmarket-backed Plugin Market and removes the duplicate Community tab, static fallback catalog, state field, and model.

The Tauri carrier is the native desktop-pet host. It prepares a hidden transparent, frameless, always-on-top `pet` WebView on the active loopback runtime and injects a narrow `window.__DSH_PET_HOST__` bridge. The workspace may only show or hide that window; only the pet window may start native dragging, move, resize, or change whole-window input passthrough. Rust rejects other ports, caller labels, non-finite geometry, and oversized deltas, converts CSS pixels with the current scale factor, and keeps a usable hit target across mixed-DPI and negative-origin displays. The pet client reads the persisted visibility setting before showing the window, resizes its compact rectangle with the sprite and bubble, suppresses the workspace shell in pet-window mode, and leaves only a compact launcher plus concise settings in the main workspace.

The pet pointer runtime captures the active pointer and also owns window-level `pointermove`, `pointerup`, `pointercancel`, and `blur` fallbacks for ordinary browser mode. It stores the drag origin and current position, releases capture on every exit path, and drives `Idle`, `Dragging`, `DraggingLeft`, `DraggingRight`, `RunningLeft`, `RunningRight`, and `Released` through real animation selection. The independent window enters a thresholded left or right state from continuous `dx` before handing the drag to the operating system, so dragging continues outside the WebView. A committed `assistant/message` is reduced to bounded plain text for a reply bubble; reasoning blocks, tool arguments, links, and Markdown syntax are excluded.

The pet manifest reader retains 8×9 v1 behavior and accepts 8×11 v2 metadata through `spriteVersionNumber`, `atlasRows`, `frame`/`frames`, and `animations`/`tracks`. The two look rows affect atlas sizing; the nine standard animation rows remain the state machine's playable tracks.

## Verification

`scripts/ui-third-party-patches.spec.ts` executes the installed skin bundle, checks the installed task-board bundle, composes the actual desktop profile, and verifies that only dshmarket owns a marketplace section while the plugin manager and every aggregate sibling remain. `patches/tests/dshmarket-community-merge.test.mjs` executes the installed market patch and covers the 24-plus-12 merge, identity precedence, search/category visibility, install metadata, malformed-row rejection, and one-navigation contract. `patches/tests/dsh-skin-center-settings.test.mjs` executes the reading-comfort presets, legacy field reads, explicit zeroes, live preview, and persistence. `patches/tests/dsh-pet-runtime.test.mjs` executes the installed pet patch and the literal Rust bridge contract; the patched package suites cover direction thresholds, outside-element release, position persistence, idle recovery, assistant reply projection, and Nami-style v2 loading. Rust tests cover port isolation, caller authority, geometry, high DPI, and monitor bounds. The Android navigation unit test fixes the one-market contract, and the Android Debug build verifies the removed model and UI have no remaining compile-time consumers.

## Alternatives considered

**Modify `codex-rs` mouse handling.** Rejected because that code owns the terminal TUI and never hosts the Tauri browser pet; accepting terminal mouse events would not connect the desktop overlay.

**Inject one carrier-level global stylesheet.** Rejected because CSS can contain overflow but cannot repair stylesheet ownership, pointer capture, stale React drag state, or manifest parsing. Plugin-owned semantic markers and lifecycle cleanup remain necessary.

**Keep the pet as a fixed portal in the workspace.** Rejected because browser positioning cannot escape its owning WebView; a higher z-index still clips at the native window boundary and cannot produce a desktop pet.

**Expose the Tauri window API to the loopback page.** Rejected because the pet needs only five bounded host actions. The denied custom-navigation bridge preserves the existing no-general-IPC boundary and lets Rust authorize each caller and argument.

**Rename the four background sliders.** Rejected because copy alone would still make ordinary users coordinate four implementation fields. Presets and one clarity model make the common choice coherent while advanced controls preserve compatibility.

**Fork the community suite or regenerate Nami assets.** Rejected because the defects are compatibility and runtime defects in a pinned release. Package patches keep the shipped aggregate intact and preserve the reviewed spritesheet bytes.

**Rename one of the marketplace sections.** Rejected because both sections browse the same class of community plugins; different labels would preserve duplicate navigation and divergent installation behavior instead of establishing one source of truth.

## Consequences

Desktop installs receive the corrections reproducibly through the lockfile and fail visibly when a future community release no longer accepts the patches. Desktop and Android users have one Plugin Market backed by dshmarket, while plugin configuration and Web UI plugin management remain separate settings concerns. The supplemental records depend on a successful online registry load and do not create a complete offline market. The independent pet survives outside the workspace and can speak final replies, but its transparent host remains a compact rectangular hit-test area; pet-window reply bubbles are status text rather than session-navigation buttons until the native host owns an explicit cross-window navigation action. The repository carries patch maintenance until upstream releases equivalent fixes, and the v2 look rows remain reserved for a future pointer-look interaction instead of creating undocumented animation states.
