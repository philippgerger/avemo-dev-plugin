# Avemo Dev — Roadmap, Monetization & Chrome Web Store Plan

_Last updated: 2026-07-05 · status: living document_

This is the strategic plan for turning **Avemo Dev** from a working internal tool
into a polished, monetizable product shipped on the Chrome Web Store — using the
**same licensing infrastructure as the other avemo apps** (Player, Planner, CRM).

---

## 0. Where we are today

- **What it is:** an MV3 Chrome extension — a Figma-style design-debugging overlay
  (column/baseline/row grids, element outlines, VisBug-class hover inspector,
  measure, rulers/guides, eyedropper, grid presets) inside a draggable glass
  panel, styled to feel like the avemo apps. Everything lives in a Shadow DOM so
  page CSS can't leak in or out.
- **Health:** build green, 32/32 unit tests, two adversarial review passes done,
  per-domain persistence, top-layer (popover) host, Inter bundled.
- **Just fixed:** the inspector hover lag on heavy pages (Pinterest). Two dominant
  per-frame costs removed — a moving `backdrop-filter` blur, and 3× forced
  synchronous layouts per frame. See `perf(inspector)` commit.

**Verdict:** feature-complete enough for a v1.0 store launch after the polish +
store-readiness work below. Monetization can land as a fast-follow (v1.1) or at
launch — recommendation is **launch free, add Pro in v1.1** (see §4).

---

## 1. Product improvement roadmap

Grouped by theme, roughly in priority order. ⭐ = high leverage.

### 1.1 Performance & robustness
- ⭐ **Inspector "settle" fast-path (optional next perf step).** During a fast
  cursor sweep the content phase still runs `getComputedStyle` + a small DOM
  rebuild on every *new* element. We could draw only the highlight box while the
  pointer is moving fast and defer the full readout (rings + tooltip rows) until
  the cursor settles (~60ms without a node change). This is how DevTools/VisBug
  feel instant. Not needed for the Pinterest fix, but it's the last big lever.
- **Overlay paint budget.** "Outline every element" (`body *`) is pure CSS (cheap
  to compute) but forces a full-page repaint; fine, but worth a note in the UI
  ("may be heavy on large pages").
- **Content-script footprint.** Audit bundle size; lazy-load Tools-only code
  (eyedropper, rulers, measure) so grid users don't pay for it.
- **Error telemetry (opt-in).** A lightweight, privacy-respecting error beacon
  (or reuse avemo's `reportError`) to catch site-specific breakage in the wild.

### 1.2 Inspector & tooling depth (this is the product's core value)
- ⭐ **Copy-as design tokens** — copy a picked color / spacing as an avemo OKLCH
  token or Tailwind class, not just raw hex/px. (Natural avemo tie-in.)
- ⭐ **Font/typography inspector** — full font stack, computed vs used font,
  letter-spacing, and a "copy CSS type ramp" action.
- **Accessibility readout** — contrast ratio (WCAG AA/AAA pass/fail) between the
  hovered text color and its background, right in the tooltip. High demand,
  strong Pro candidate.
- **Distance-to-everything measure** — hold a modifier while hovering to measure
  the gap to sibling/parent edges (Figma-style), not just two clicked nodes.
- **Redlines export** — export the current measure/guide set as PNG or SVG spec.
- **Asset peek** — hover an image/svg to see intrinsic size, rendered size, DPR
  sharpness warning, and a download button.

### 1.3 Grid system
- **Grid from CSS** — detect an existing CSS Grid / flex container and mirror its
  real tracks as an overlay (read `grid-template-columns`).
- **Snap columns to a screenshot/reference image** overlaid at low opacity
  (pixel-perfect comparison against a Figma export).
- **Per-breakpoint preview** — a width ruler at the top with the active breakpoint
  labeled; already have the breakpoint editor, this closes the loop.

### 1.4 Workflow & sharing
- ⭐ **Config sync across machines** — sign in (reuse avemo auth) and sync presets
  + per-site setups. Strong Pro hook and it reuses existing infra.
- **Shareable overlay links** — encode a grid/overlay config in a URL param or
  short code so a teammate loads the exact same overlay.
- **Import Figma layout grids** — via the Figma MCP / REST, pull a frame's layout
  grid straight into a preset. (avemo already has Figma integration wired.)

### 1.5 Quality, a11y, i18n
- **i18n** — the avemo apps are localized (de/en). Add a locale layer so the panel
  matches. Low effort now, painful later.
- **Keyboard-first** — full keyboard nav in the panel; command palette (`⌘K`) to
  toggle any overlay.
- [x] **E2E tests (started 2026-07-15)** — a Playwright suite (`e2e/`) loads the
  built extension into a persistent Chromium context and drives it on a served
  fixture: asserts the shadow-DOM host mounts, the worker→content-script toggle
  opens the panel, and the column grid injects overlay elements. Run with
  `pnpm build && pnpm e2e`. Room to grow: measure/rulers drag, inspector readout,
  screenshot, light-theme parity.
- **Theme parity** — verify light theme across all new Tools surfaces.

---

## 2. Positioning & pricing

**Category:** developer/designer tools (competes with VisBug, Pesticide, CSS
Peeper, Perfect Pixel, GridRuler). Most are free-and-abandoned or clunky; the
opening is a **polished, well-designed, actively maintained** tool that feels
premium — which is exactly avemo's strength.

**Recommended model — freemium, matching the avemo license system:**

| Tier | Price | Who |
|------|-------|-----|
| **Free** | €0 | Hobbyists, evaluation. Enough to be genuinely useful. |
| **Pro** | **€19–29 one-time** (Gumroad, like the other avemo apps) or €3/mo | Working designers/devs who use it daily. |
| **Team** | per-seat, later | Sold via the CRM/workspace path once demand exists. |

One-time pricing matches the other avemo apps (Gumroad keys, device seats) and is
the lowest-friction choice for an extension. A one-time €24 with 2 device seats is
a clean default.

---

## 3. Free vs Pro — feature split

Design principle: **Free must be legitimately useful** (this drives installs,
reviews, and word-of-mouth on the Web Store) and **Pro unlocks depth + workflow**,
not basic function. Never paywall something that makes the tool feel crippled.

### Free (forever)
- Column / baseline / row grid overlays (full customization)
- Element outlines (containers / text / all)
- Basic hover inspector (tag, size, padding/margin, one class)
- Eyedropper + copy hex
- 1 saved preset + the built-in presets
- Per-site persistence

### Pro (locked) 🔒
- ⭐ **Full inspector** — all classes (Tailwind), typography, **contrast/a11y
  readout**, copy CSS / copy-as-token, pin + copy actions
- ⭐ **Measure, rulers & guides** (the whole Tools tab beyond eyedropper)
- ⭐ **Unlimited presets + responsive breakpoint editor**
- ⭐ **Config sync** across machines (needs sign-in)
- **Grid-from-CSS**, **reference-image overlay**, **redlines export**
- **Import Figma layout grids**

This split is honest: free is a solid grid + basic inspector; Pro is the
"pro workflow" — measurement, guides, deep inspection, sync, export.

> Implementation note: gating lives behind a single `entitled` computed (see §5),
> so moving a feature between tiers is a one-line change in a `PRO_FEATURES` map.

---

## 4. Monetization architecture (reuse avemo's licensing)

The other avemo apps already have a **shared Supabase licensing backend** — three
Edge Functions parameterized by an `app` string:

- `license-activate` → `{ app, license_key, device_id }` → returns a token, marks
  the seat used, flips entitlement to `active`.
- `license-validate` → best-effort re-check; returns `{ revoked }` on refund/dispute.
- `license-deactivate` → frees a device seat.

Keys are sold on **Gumroad** (case-sensitive keys), seats are **per-device**, and
entitlement is **server truth** with a **dev-bypass flag** for local builds. See
`avemo-crm/src/stores/license.ts` for the reference implementation.

**Plan: register the extension as a new `app: 'avemo-dev-plugin'` on the same
backend.** No new infrastructure — one Gumroad product, one row in whatever the
license service keys `app` against.

### 4.1 Extension-specific adaptations
Extensions are anonymous (no forced login), so:

1. **Activation UI** — a "Enter license key" field in Settings (mirror
   `LicenseEntry.vue` / `LicenseSection.vue`). Paste the Gumroad key → call
   `license-activate` with a generated `device_id`.
2. **Storage** — persist `license_key` + `device_id` + last-validated timestamp in
   `chrome.storage.local` (not `localStorage`; content scripts/service worker share
   `chrome.storage`). Device id via `crypto.randomUUID()`.
3. **Where validation runs** — in the **service worker**, not the content script
   (survives page navigations, one call per browser session). Cache the result and
   broadcast entitlement to content scripts via the existing message channel.
4. **Offline grace** — the tool must keep working offline. Cache `active` for a
   generous window (e.g. 14–30 days) between successful validations; only lock Pro
   features after the grace window elapses **and** a validation authoritatively
   returns revoked. Never hard-lock on a network error.
5. **Optional sign-in for sync** — Config Sync (Pro) is the one feature that needs
   an account; reuse avemo Supabase auth in a small OAuth popup. Everything else
   works with just a pasted key.

### 4.2 Entitlement gate (single source of truth)
A tiny Pinia store mirrors the CRM's:

```ts
// stores/license.ts (extension)
const entitled = computed(() => {
  if (import.meta.env.DEV && import.meta.env.VITE_LICENSE_DEV_BYPASS === '1') return true
  return status.value === 'active' && withinGrace.value
})
```

UI gates read one helper: `isPro('measure')`. A locked feature shows a subtle
"Pro" chip + a one-click "Unlock" that deep-links to the Gumroad product. Do the
**same visual treatment** the CRM uses for gated sections for brand consistency.

### 4.3 Anti-piracy realism
Client-side gating in an open-source-ish extension bundle is bypassable and that's
fine — the strategy is the avemo strategy: **make honesty easy and cheap.** Fair
one-time price, device seats generous enough for real use, server-side seat limits
to stop key-sharing at scale, and no aggressive DRM that punishes paying users
offline. Do **not** obfuscate to the point of breaking the tool.

### 4.4 Gumroad + Web Store payment policy note
Chrome retired its own payments API; extensions self-handle licensing. Selling a
license key via Gumroad and activating in-extension is compliant and is the
standard pattern. The store listing links out to Gumroad; the extension accepts
the key. (Confirm current CWS policy text at publish time.)

---

## 5. Chrome Web Store readiness checklist

### 5.1 Manifest / technical
- [x] **Permission audit done (2026-07-15).** Every declared permission is used;
      nothing is over-requested. `tabs` is deliberately *not* declared — the
      `chrome.tabs.*` calls work under the `<all_urls>` host grant. Justifications
      for the CWS review notes:

      | Permission | Why it's needed |
      |---|---|
      | `storage` | Persist per-site overlay config + panel state in `chrome.storage.local`. Never leaves the device. |
      | `activeTab` + `scripting` | On toolbar-click / shortcut, inject the content script into a tab that was already open before install/update (`scripting.executeScript` fallback in the service worker). Without it the panel wouldn't open on pre-existing tabs until reload. |
      | `<all_urls>` host | (a) The overlay content script must run on any page the user inspects; (b) `captureVisibleTab` for the full-page screenshot requires `<all_urls>` or an activeTab gesture — a plain `http/https` match pair does **not** satisfy it. |

      - Broad host access still triggers deeper review + a scarier install prompt.
        Optional: an **`optional_host_permissions`** model (grant per-site on first
        use) for a friendlier prompt — deferred; the tool is meant to run
        everywhere, and the review-notes justification above covers it.
- [ ] **No remote code.** MV3 forbids remotely-hosted code; confirm nothing is
      `eval`'d or fetched-and-executed. (We bundle Inter locally — good.)
- [ ] **CSP** clean; the font falls back gracefully on strict-CSP sites (already
      handled).
- [ ] **Version scheme** — set `1.0.0` for launch. Keep `package.json` as the
      single source (manifest already reads it).
- [ ] Test on a fresh Chrome profile from the packed `.zip` (not just unpacked).

### 5.2 Store listing assets
- [ ] Name, short (132 char) + full description (SEO: "grid overlay", "design
      inspector", "ruler", "pixel measure", "Tailwind class inspector").
- [ ] **Icon** — already have 16/32/48/128 (good).
- [ ] **Screenshots** (1280×800 or 640×400), 3–5: grid overlay on a real site,
      inspector tooltip, measure/redlines, rulers+guides, the panel itself.
- [ ] **Small promo tile** (440×280) + optional marquee.
- [ ] A short **demo GIF/video** (huge for conversion in this category).
- [ ] Category: **Developer Tools**. Language: en (+ de later).

### 5.3 Privacy & compliance (this is where extensions get rejected)
- [ ] **Privacy policy URL** (host on avemostudio.com/dev/privacy). Must state:
      no page content is collected/transmitted; settings stored locally; if
      licensing is on, only the license key + a random device id + email (for
      sync) leave the device, only to the avemo license backend.
- [ ] **Data-use disclosures** in the CWS dashboard must match reality. We read
      the DOM to draw overlays but **do not exfiltrate** it — say so explicitly.
- [ ] **"Single purpose"** statement — CWS requires a narrow single purpose:
      _"A design-debugging overlay for inspecting and measuring web page layout."_
- [ ] Justify each permission in the review notes (storage=save settings,
      activeTab/host=draw overlays on the current page, scripting=inject on toggle).
- [ ] If sync/auth ships: GDPR note (avemo is EU/Austria) — data processor terms,
      deletion path.

### 5.4 Publishing process
1. One-time **$5 developer registration** on the CWS.
2. Upload the packed zip, fill listing + privacy + data-use, submit.
3. Review for broad-host-permission extensions can take **days to weeks** — budget
   for it; don't promise a launch date until the first submission clears.
4. Roll out to a **percentage** first (CWS supports staged rollout) to catch
   site-specific breakage before 100%.
5. Set up a support email + a simple feedback path (the Settings → avemostudio.com
   link is a start).

---

## 6. Suggested sequencing

**Milestone A — Launch-ready free v1.0 (small):**
1. Merge `feat/tools-measure-rulers` → `main` after a review of the Tools code
   (measure/rulers/grid-snap/inspector-pin are still un-reviewed).
2. README + privacy policy + store assets.
3. Permission audit + fresh-profile packaged test.
4. Submit to CWS as **free**. Ship. Gather reviews/usage.

**Milestone B — Pro v1.1 (medium):**
1. Add the licensing store + activation UI (reuse avemo backend, `app:
   'avemo-dev-plugin'`, Gumroad product).
2. Wrap the §3 Pro features behind `isPro()`; add the "Pro" chips + unlock CTA.
3. Service-worker validation + offline grace.
4. Ship the contrast/a11y readout + copy-as-token as the flagship Pro hooks.

**Milestone C — Depth & stickiness (larger):**
1. Config sync (avemo auth).
2. Grid-from-CSS, reference-image overlay, Figma layout import.
3. i18n, command palette, Playwright E2E.

**Guiding rule:** free stays genuinely great; Pro earns its price on depth and
workflow; the license plumbing is 100% reused from the existing avemo apps, so
Milestone B is mostly UI + one `app` string, not new backend.

---

## 7. Open questions for Philipp
- One-time (€24, Gumroad, matches avemo) vs subscription? Recommendation: one-time.
- Launch free-first (recommended) or paid from day one?
- Is the license backend's `app` field an open enum we can just add
  `avemo-dev-plugin` to, or does it need a new Gumroad product + config row?
- Do we want forced sign-in for anything at launch, or key-only activation
  (recommended — lowest friction for an extension)?
