# सोच के बताता हूँ — 3D and interface redesign plan

**Status** — Proposed work based on [main at 04fe76c](https://github.com/Krishna-10-7/soch-ke-batata-hoon/commit/04fe76c41f6b875ce9e14ddb056ad932037ba60e). This revision adds the plan only. The guided demo, coaching and eight-product guide from [PR #9](https://github.com/Krishna-10-7/soch-ke-batata-hoon/pull/9) are already part of the game.

> A seller is at your door. Can you say no and keep ₹50,000?

A first-time player should understand the challenge, spot the money and start in one tap. The first playable milestone is **one complete visit with Mehul**, from the peephole to a coaching receipt, on a budget Android phone and a laptop. Review that visit before building the rest of the cast.

## 1. Protect the Cloudflare Free plan first

### What we measured

A fresh Chromium session at 390 × 844, device scale 2, loaded the default Hindi game with English controls. We served the checked-out files locally with Brotli quality 5 for text, simulated a successful health response and collected navigation and resource entries 8.5 seconds after load without interaction. The sizes below sum encoded response bodies, excluding headers.

| Local test | Requests | Font files | Encoded bytes |
| --- | ---: | ---: | ---: |
| Current landing page | 39 | 18 | 1,436,675 |
| Temporary system fonts on the language picker, its options and the rotating line | 31 | 10 | 644,358 |

That one experiment saved **55%** of the initial bytes. Production timing still needs measurement. Start with the language picker, remove the rotating line and load typefaces for the active scripts only. Verify that native names render on actual phones. Supply the appropriate local font when a device lacks glyphs. Keep all 11 languages available.

### Where requests go

Today [the Pages entry point](front/site/_worker.js) forwards **every request** through the [GAME service binding](front/wrangler.jsonc). The [game Worker](wrangler.jsonc) serves assets from `public/` and handles `/api/*`. Even a cached asset response can involve the Pages Function. The repository's [main workflow](.github/workflows/test.yml) deploys the game Worker after tests when configured. It does not publish a new Pages bundle.

**Proposed routing change, tested separately from the artwork**

1. Add `scripts/build-front.mjs` and a package script to assemble a clean Pages output directory from `public/`, including `_headers`. Keep the current source files separate from generated output. Never copy the repository root.
2. Serve the room, models, scripts, audio and fonts directly from Pages. Replace the catch-all proxy in that build with a Pages Function scoped to `/api/*`, backed by the existing `GAME` binding. Generate `_routes.json` with only `/api/*` included. Exclude the catch-all `_worker.js` from the new build.
3. Update `front/wrangler.jsonc`, the front deploy script and the workflow together. Check the Pages project root, output paths and service binding in a preview. Deploy a compatible Worker first, then the matching front from the same revision. Retain the previous working pair for rollback.
4. Check invocation metrics for a cold page visit, a repeat visit and a full demo. Static paths must generate zero Function invocations. Verify the health response, API POST bodies, streamed audio and WebSocket upgrades. Keep the existing route in production until these checks pass.
5. Keep HTML and stable filenames revalidatable. Give only content-hashed assets long immutable cache lifetimes. Keep the existing security headers. Never put personal replies, scan results or callback sessions into a shared static cache.

[Pages Functions pricing](https://developers.cloudflare.com/pages/functions/pricing/) lists 100,000 daily requests shared with Workers Free. [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) list 10 ms of CPU per HTTP request on Free. [Pages limits](https://developers.cloudflare.com/pages/platform/limits/) list 20,000 files and 25 MiB per asset on Free. Recheck before rollout. Keep all rendering, mesh preparation and animation off the request handler. Keep the existing spend controls and avoid retries or health polling on every turn.

### Proposed release budgets

| Check | Target | If over budget |
| --- | --- | --- |
| Cold landing through 8.5 seconds, no input | ≤ 900 KiB encoded bodies and ≤ 32 requests, including automatically loaded art | Trim fonts and materials, defer optional assets |
| First complete seller model | ≤ 450 KiB transferred, loaded on demand | Simplify geometry and use the existing procedural seller |
| First visit on mobile | Largest Contentful Paint ≤ 2.5 s, usable start button ≤ 3 s, layout shift ≤ 0.1 | Show the title and controls before optional artwork, remove blocking animation |
| Play on a budget Android device | At least 30 fps through a full visit, visible tap feedback within 200 ms | Lower pixel ratio, lens resolution and shadows, then reduce particles |
| Repeat visit | Unchanged hashed files served from browser cache, no duplicate audio or model downloads | Inspect cache headers, URLs and preload duplication |

Keep a lightweight procedural scene playable while optional assets load. On Save-Data or a slow connection, skip the enhanced model and high-resolution textures. Never preload the entire voice library. Fail the build if an exported asset exceeds its budget.

Measure five cold runs and one warm run per build on the same device, with 4 Mbps down and 150 ms round-trip latency. Record median and worst results, device, browser and build. Check the landing and first playable turn separately. Report real-device results separately from desktop emulation. Use these targets to decide whether to ship.

## 2. What the player sees

| Screen | Desktop | Phone |
| --- | --- | --- |
| Landing | Left-aligned title and challenge on deep teal plaster. Mehul peers through a brass lens in a blue door on the right, with ₹50,000 on a stool. | Crop around the eyes, money and door above the title. Keep the primary action inside thumb reach. |
| Conversation | Open door and expressive seller on the left. Ivory dialogue bubble and balance on the right. Three quick replies in one row above typing and speech. | Face and balance share the top. Put the bubble below, then stack bilingual replies above the input. Keep the active input visible when the keyboard opens. |
| Results | A paper receipt over the dimmed room. Highlight the amount kept, the most expensive line and a firmer answer. | One readable receipt with a torn edge and a stamped result. Keep retry visible and put detailed history below. |

Use dark petrol teal `#0B3533`, peacock blue `#155E90`, ivory `#FFF1D1` and marigold `#FFC13B` as starting colours. Test contrast on the actual background. Preserve the title as selectable, translated text with an offset shadow and a brush underline. Use the existing Rozha One, Mukta and Anek families. Reserve yellow for the main action and money at stake.

- **Answer the door** starts immediately. The existing five-second introduction becomes optional. Idle movement never blocks input.
- **Guided demo** stays beside the main action. Three taps demonstrate hesitation, a clear refusal and the final trap. Label recorded replies and keep the demo out of personal records.
- **More ways to play** opens one panel for a flyer scan, a custom seller and an available callback. Close with Escape or Back and restore focus.
- **8 Sarvam products** stays one tap away in the header. Keep language, interface translation and sound accessible. Preserve seller and language challenge links.
- **Why?** opens the actual turn explanation. Keep raw model timings and probabilities here so the conversation stays readable.

## 3. Build a room that responds to the player

The visual target is a handmade Indian apartment in late-afternoon light. Use the concept art to guide proportions, materials and expressions. Keep the door, face, money and camera interactive in Three.js.

| Moment | Direction | Gameplay constraint |
| --- | --- | --- |
| Knock | Mehul blinks, shifts his weight and leans close to the lens. A pair of small painted marks signals a knock even on mute. | No autoplay dependency. Pause when the tab is hidden. |
| Answer | Ease from the brass peephole to an eye-level view. Reveal the hallway as the door moves. | Skip the move for reduced motion. Leave space for the longest translated reply. |
| Listen | Brows lift, hands settle and the door reacts subtly to partial speech. | Only a final accepted verdict can deduct money. Silence and unrelated speech allow another try. |
| Hesitation | The door swings inward. Mehul leans in and a few notes drift towards him. | Drive opening and loss from the existing turn. Never infer a charge from an animation. |
| Refusal | His smile softens, his hand retreats and the latch catches. | Show the numerical result on mute and with motion disabled. |
| Finish or retry | The camera settles, the receipt appears and retry resets the room. | Stop old speech and animation, release the mic and ignore late responses. |

**Art and animation pipeline**

1. Rework the existing procedural room first. Add bevels to the cobalt panels, a brass bolt, a marigold and mango-leaf toran, patterned tiles and a small money plant. Use baked shadow detail, shared materials and instanced repeated props. Keep the wall behind text quiet.
2. Prototype Mehul in Blender with a readable silhouette, side-parted hair, moustache, expressive eyes, tie and clipboard. Export a compact rigged GLB with blink, brow, smile and jaw controls. Keep editable source art outside the served directory. Record provenance and export settings.
3. Reuse the current foot placement, hand targets and speech levels. Blend gestures with skeletal poses and facial morphs. Use voice energy for approximate mouth movement. Test that hands clear the door and clipboard and that the face sits correctly in the lens.
4. Keep the current procedural character available during loading and on failure. Avoid swapping a face mid-sentence. Load only the selected seller, dispose of old GPU resources and preserve the current adaptive resolution and context recovery.
5. After the Mehul review, give Sharma Uncle, Pinky and Chachaji individual posture, props and reaction timing. Preserve generated sellers and their actual document props. On devices without WebGL, offer a text-and-audio round using the same reply controls and score.

## 4. Make the consequence useful

Build the receipt from completed turns. For example, a ₹10,000 first-round loss followed by two firm refusals should show **₹40,000 of ₹50,000 kept**, three itemized costs and **2 of 3 held**. Label all money as simulated.

Show the costly phrase “सोच के बताता हूँ।” with a short explanation and a concrete replacement such as “नहीं जी, मुझे नहीं चाहिए।” Use an alternative only when it answers the actual question. For a perfect round, reinforce the successful behaviour. Keep the last-attempt comparison scoped to the same seller and language. Preserve retry, next seller, sharing and the optional live practice tools.

| Sarvam feature | How a player can verify it |
| --- | --- |
| Saaras and Prism | Speak or choose **Watch it listen**, then open **Why?** to see transcription and the refusal verdict. |
| Sarvam 105B and Bulbul | Give a hesitant answer in your own words. Show the generated follow-up and audio source when each runs. |
| Document AI and Mayura / Sarvam Translate | Scan the sample flyer. Show the extracted fee and original clause, and the translation when available. |
| Token Factory | Create a seller from a situation or flyer. Report the model actually used, including any 105B fallback. |
| Voice Agents | Start a callback only on request and when available. Show connection, speaking, listening and hang-up states. |

Delay PDF parsing, the call SDK and live microphone access until requested. A failed live service should leave the recorded demo accessible. Do not add background model requests for visual effects.

## 5. File map for implementation

| Area | Existing files to change | Planned work |
| --- | --- | --- |
| Navigation and accessibility | [index.html](public/index.html), [style.css](public/css/style.css), [fonts.css](public/css/fonts.css) | Simplify the first screen, add the mode panel, adapt the reply tray, manage font loading, focus and reduced motion. |
| Visit flow | [main.js](public/js/main.js) | Update `opening`, `layout`, `ring`, `offer` and `showCard`. Keep the existing turn lifecycle and distinguish the coaching receipt from the model explanation. |
| Room, camera and money | [scene.js](public/js/scene.js), [decor.js](public/js/decor.js) | Refine `renderLens`, `stepDoor`, `stepMoney`, `stepCamera`, `resize` and `pace`. Reuse the existing render loop. |
| Cast and sound | [person.js](public/js/person.js), [rig.js](public/js/rig.js), [sound.js](public/js/sound.js) | Preserve `createPerson`, `talk`, moods, stances and disposal. Synchronize knocks, hinges and speech with the poses. |
| Language and feedback | [words.js](public/js/words.js), [public/words/](public/words/), [words script](scripts/words.mjs) | Add localized screen copy and check all language bundles. Keep existing voice recordings. |
| Asset delivery | [vendor.mjs](scripts/vendor.mjs), [package.json](package.json), [public headers](public/_headers) | Bundle only required Three.js exports and a compatible loader. Avoid shipping a second Three.js runtime. Regenerate vendor output through the script. |
| Pages build | [front/](front/), [workflow](.github/workflows/test.yml) | Implement the scoped proxy and static build above in a separate reviewed change. |
| Proof and documentation | [test/](test/), [README](README.md), [docs/](docs/) | Add regression checks, new screenshots and loading measurements. Revise the current procedural-only asset description when models ship. |

**Proposed new files** — `public/js/avatar.js` for model loading and fallback, `public/js/receipt.js` for results, `public/models/` for optimized exports, `scripts/build-front.mjs` for Pages packaging, `front/functions/api/[[path]].js` for the proxy and `scripts/check-ui.mjs` for repeatable viewport and transfer checks.

**Keep stable** — [door rules](public/shared/door.js), [coach logic](public/shared/coach.js), [seller definitions](public/shared/sellers.js), [Worker APIs](src/index.js), [spend controls](src/purse.js) and existing saved progress. Exercise the mic, ear, paper and call modules through their current interfaces. Any required contract change gets separate review.

## 6. Order of work and release checks

- [ ] **Baseline and delivery.** Capture current screens, font requests and timings. Fix unnecessary downloads. Verify the static routing change in a preview and record Function usage.
- [ ] **One playable visit.** Build the landing, Mehul, three rounds and receipt. Review desktop and mobile captures plus a real-device recording. Stop expanding the cast if the frame or transfer budget fails.
- [ ] **Full cast and modes.** Complete the other sellers, custom practice, scan, callback, guided demo and product guide. Test a recorded visit with live services unavailable.
- [ ] **Regression pass.** Run `npm test`, the proposed UI checks and manual live smoke tests. Cover all 11 languages, keyboard navigation, screen reader announcements, reduced motion, mute, denied mic, slow assets, interrupted calls, retry and Back.
- [ ] **Device pass.** Check 320 × 568, 390 × 844, 844 × 390, 768 × 1024 and 1366 × 768. Verify 44 px touch targets, readable bilingual text, a visible face and balance, and no obscured controls. Repeat ten visits and watch for growing GPU memory.
- [ ] **Release.** Compare the preview with the baseline. Verify default and deep-linked entry, cold and warm loads, recorded and live labels, and the ₹40,000 receipt example. Ship through a reviewed implementation branch. Restore the previous front and compatible Worker if static routes, API calls or interaction regress.

The redesign succeeds when a new player can start without instruction, explain which reply cost money and try a stronger answer on the next visit.
