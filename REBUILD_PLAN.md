# Klarity rebuild plan

**App:** Klarity: Mindful Pause  
**ASC id:** 6833163323  
**Repo:** `~/work/Klarity` (bundle `com.samayhuf.klarity`, Expo SDK 58, iOS)  
**Status of this document:** plan + mockups only. No EAS build, no store push, no submission until Samay approves this plan.  
**Mockups:** `~/apps-work/klarity-rebuild/` (6 PNGs)  
**Hold:** recorded in `~/pending-apps/DECISIONS.md` (2026-11-29, t1011u; Family Controls decision pt1021u).
**Interception:** Apple Family Controls (Screen Time API), not Shortcuts.

A build of Klarity is already in App Review (WORKLIST: WAITING_FOR_REVIEW, build 10). Do not cancel, reject, or replace that submission. If Apple approves it, leave it live and ship this rebuild later as a new version.

---

## 1. What's wrong today

Reviewed the repo (`src/app`, `src/components/ui.tsx`, `src/lib/*`) and the Nov 27 simulator captures in `docs/launch-archive/tester/klarity-sim/`.

**Design.** The UI is a dark green field with stacked text, generic chips, and mint pill buttons. No iconography, no motion, almost no hierarchy. The Today screen is a wall of cards and explanatory copy. The pause screen is two sentences and two buttons on an empty background — it does not feel like a pause. Several sim shots of Apps / Insights / Settings actually captured the pause screen, which itself says the secondary flows were not worth showing.

**Onboarding.** The captured build crammed welcome + app picking onto one screen, with the only CTA “Skip for now.” Current code has 10 screens, but most are lectures (“Most opens aren't choices”, “How the pause works”, “Private by design”). Checklist step 46 wants yes/no and input questions that record the customer's details. Today we barely collect a name (we don't), a why-chip, app picks, a goal number, a pause length, and a tips opt-in.

**Functionality.** The product idea is sound, but the experience around it is thin:

- Connecting apps is a five-step wall of Shortcuts instructions. Easy to abandon. The home screen then nags “Setup not finished.”
- The pause has no breathing visual or haptic rhythm, so it feels like a roadblock, not a mindful beat.
- Insights are a short text summary, not a chart you can read at a glance.
- Paywall in the sim build showed old prices ($2.99/mo, $19.99/yr) and was missing Weekly. Code already knows the standard four plans; the listing and UI must match them.
- Strict mode and focus-block windows exist in `logic.ts`, but they are buried. The paywall promises them; the app does not make them obviously usable.
- App icons never appear. Users pick “Instagram” from a text chip.

The current Shortcuts work-around is the main reason setup feels poor, and Samay has decided we will not keep it. The rebuild will intercept app opens with Apple’s Family Controls / Screen Time APIs (FamilyControls, ManagedSettings, DeviceActivity, plus shield configuration and shield action extensions). That needs the `com.apple.developer.family-controls` entitlement: development works on dev builds right away; TestFlight and App Store distribution need Apple’s approval. The request text is in `FAMILY_CONTROLS_REQUEST.md`. Do not submit that request, and do not start a build, until Samay says so.

---

## 2. Positioning

**Klarity is a calm speed bump before the apps you open on autopilot.**

It is not a Screen Time clone, not a hard blocker, and not a social network. You choose the apps that pull you in. When you open one, Klarity holds a short breathing pause, then you go in on purpose or you close it. Each extra open today can make the next pause a little longer. Everything stays on the iPhone. No account.

One-line promise: *Pause first. Then choose.*

---

## 3. Core features that must actually work

Keep the existing on-device engine where it still helps (`logic.ts` for goals and streaks, RevenueCat, OneSignal, the in-app breathing-pause screen). Replace Shortcuts interception with Family Controls.

1. **Screen Time authorization (individual, not parental).** On the apps onboarding screen, call `AuthorizationCenter.shared.requestAuthorization(for: .individual)`. Klarity is a self-control tool for the person holding the phone. It is not a parent-child / guardian product. If the user declines, explain why the pause cannot start and offer to try again in Settings. Never request `.child` or family-pairing authorization.
2. **App selection with FamilyActivityPicker.** The system picker is how the user chooses which apps (and, if they want, categories) to pause. Selection is stored as opaque tokens in an App Group (`group.com.samayhuf.klarity`). The app cannot read what the user does inside those apps. Names and icons can be shown with Family Controls label views, not by fingerprinting the apps ourselves. Free plan: apply shields to at most 3 apps; Pro: unlimited from the same picker.
3. **Shield, then breathing pause.** Selected apps are shielded with `ManagedSettings`. Opening one shows Klarity’s custom Shield UI (Shield Configuration extension). The Shield Action opens Klarity (`klarity://pause/…`) for the branded breathing-ring pause. After the timer, “Open the app” temporarily unshields that token for a short grace window, then re-shields; “Do something else” leaves the shield in place and dismisses. The grace window must prevent an immediate re-shield bounce.
4. **DeviceActivity schedules.** A Device Activity Monitor extension enforces daily caps and Pro focus blocks: at interval start / threshold, apply or tighten shields; at interval end, restore the usual pause-and-unshield behaviour. Strict mode: during the block or after the cap, the shield offers no “Open app” path.
5. **Today.** Personalized greeting, a single progress ring for today's opens vs goal, streak, minutes kept, and the user’s selected apps (via Family Controls labels). No “finish Shortcuts setup” nag. If authorization is missing, show one clear card to grant it.
6. **Apps.** The picker to add or remove apps, daily cap, pause length, Strict toggle, optional focus window. Free plan: up to 3 apps. Pro: unlimited.
7. **Insights that you can read.** 7-day chart on free, 30-day on Pro, from DeviceActivity and our own pause events. Peak hour, skips vs opens. No marketing claims; just the user’s own counts. We will not claim to see in-app activity.
8. **Evening check-in.** Optional, consented in onboarding, fired by OneSignal / local notifications at a time the user set (default 20:00).
9. **Klarity Pro via RevenueCat.** Four plans, 7-day trial on subscriptions, Restore, Terms, Privacy. Free remains useful (3 apps, 7-day insights, full pause). Prices and paywall rules are unchanged: $2.99 weekly, $5.99 monthly, $29.99 yearly, $39.99 lifetime.
10. **On-device profile.** Name, goals, activity-selection tokens, pause length, check-in preference, hardest time of day — stored locally (App Group only where the extensions must read them). No account, no server profile.

Out of scope until a later version (do not promise in the listing): Android, widgets, parental / child-device controls, anything beyond individual self-control.

---

## 4. Visual design system

A quieter, more premium “midnight wellness” look. Implementable in React Native. Mockups use this system.

| Token | Value | Role |
|---|---|---|
| `bg` | `#070C0B` | App background |
| `elevated` | `#101817` | Sheets / header wash |
| `card` | `#16201E` | Cards |
| `line` | `#2A3B36` | Hairlines |
| `fg` | `#F2F6F4` | Primary text |
| `mut` | `#8FA39C` | Secondary text |
| `acc` | `#6EE0C4` | Mint accent (rings, selected, CTA) |
| `accText` | `#06241C` | Text on accent buttons |
| `sage` | `#3E7A6C` | Icons, track fills |
| `warn` | `#E8B15A` | Caution only |
| `gold` | `#E8C47C` | “Best value” |

- Type: Inter / SF Pro. Display titles 32–36 / 700, body 16 / 22, captions 13. More space, fewer words.
- Radius: 22px cards, 28px CTA pills, 18px inputs. 16pt grid, 20px horizontal inset.
- App marks: small colored icon circles (Instagram, TikTok, YouTube, etc.), never text-only chips for apps.
- Signature motif: a mint breathing ring. Use it on the pause screen, the Today progress ring, and lightly on the welcome screen.
- Motion (when built): 200–300ms ease, ring inhale/exhale ~4s, haptic on pause ticks. Mockups are static.
- Light mode is not in v1. Dark only, as today.
- No stock illustration clutter, no emoji as decoration, no AI wording anywhere in the UI or listing.

---

## 4a. Family Controls architecture (Expo)

This is planning only. No native targets, plugins, or entitlement are to be added to the repo until Samay approves the plan and, for any distribution build, Apple has approved the entitlement.

**Entitlement.** `com.apple.developer.family-controls`. Development is available immediately on local / EAS development builds signed with the team’s development profile. TestFlight, Ad Hoc, and App Store builds need Family Controls (Distribution), requested by the Account Holder at [Apple’s Family Controls distribution form](https://developer.apple.com/contact/request/family-controls-distribution). Ready-to-paste answers: `FAMILY_CONTROLS_REQUEST.md`. After approval, enable Family Controls (Distribution) on every App ID below, and attach one App Group to all of them.

**Targets and bundle IDs** (to create only after approval; none of these extension IDs exist in the repo today):

| Target | Bundle ID | Role |
|---|---|---|
| Klarity (app) | `com.samayhuf.klarity` | Authorization, FamilyActivityPicker, pause UI, paywall |
| Shield Configuration | `com.samayhuf.klarity.ShieldConfiguration` | Custom shield title, copy, buttons, Klarity styling |
| Shield Action | `com.samayhuf.klarity.ShieldAction` | Opens Klarity for the breathing pause; handles unshield / dismiss |
| Device Activity Monitor | `com.samayhuf.klarity.ActivityMonitorExtension` | Daily caps and focus-block schedules |

App Group: `group.com.samayhuf.klarity`. Minimum iOS 16+ (individual authorization). Much of this cannot be fully tested in the Simulator; a real iPhone is required for authorization and shields.

**Expo feasibility.** There is no first-party Expo module. The practical path on this Expo SDK 58 app is the `react-native-device-activity` config plugin (it already creates the ActivityMonitorExtension, ShieldConfiguration, and ShieldAction targets, and talks to FamilyControls / ManagedSettings / DeviceActivity), or a small custom config plugin that does the same via Continuous Native Generation. Either way this needs a dev-client / EAS build, not Expo Go. After prebuild, confirm the three extension targets, the App Group, and `com.apple.developer.family-controls` on all four IDs. If we also use EAS, declare the extensions under the EAS iOS app-extensions list so provisioning includes them. A custom Swift plugin is the fallback if the library lags SDK 58.

**Review and privacy.** Use only `.individual` authorization. List Family Controls honestly in the privacy nutrition label and the privacy policy (on-device, for app functionality, no tracking). Do not mention parental controls, monitoring someone else’s device, or Android.

---

## 5. Onboarding (10 screens) then paywall

First launch only. Progress dots. Back on every screen after 1. Every answer is written to the on-device profile.

1. **Welcome + name (input).** “A calm pause before the apps you open on autopilot.” Text field: “What should we call you?” CTA: Continue. Required, 2–24 characters.
2. **Yes / No.** “Do you often open apps without really meaning to?” Yes / Sometimes / Not really.
3. **Goals (multi-select).** “What do you want more of?” Scroll less · Sleep better · Focus at work · Be present · Feel more in control. At least one.
4. **Apps (FamilyActivityPicker) + authorization.** “Which apps pull you in?” First request Screen Time access with `AuthorizationCenter` for `.individual`. Then present Apple’s `FamilyActivityPicker` (not a hand-built catalog). After the picker, show how many apps were selected and a free-plan hint if more than 3: “The free plan covers 3 apps. Pro unlocks all of them.” The user can reopen the picker to change the list. If authorization is denied, stay on this screen with a retry; do not silently skip.
5. **Yes / No.** “Do these get in the way of your sleep or your work?” Sleep · Work · Both · Not really. Records where the habit hurts.
6. **Daily goal (stepper input).** “How many opens feels right for a day?” Default 15, range 3–60. Short helper line, no lecture.
7. **Pause length (choice).** “How long should the first pause be?” 5 / 10 / 20 / 30 seconds. Helper: “It can grow with each extra open.”
8. **Hardest time (choice).** “When do you slip most?” Morning · Afternoon · Evening · Late night. Feeds the suggested focus window later.
9. **Evening check-in (yes / no).** “Want a gentle check-in at 8:00 pm?” Yes, remind me / No thanks. This is the OneSignal / notification consent. Off unless they say yes. Changeable in Settings.
10. **Personal summary.** “You're set, {name}.” Recap: goals, number of apps selected, daily cap, pause length, check-in. CTA: Continue — goes **immediately** to the full-screen paywall (checklist step 47). There is no Shortcuts setup after the paywall. After the paywall (purchase or free-plan close), apply shields for the selected apps and go to Today.

No “Skip for now” on the first useful questions. Apps can be empty only if they explicitly skip that one screen; Today then prompts them to add apps.

---

## 6. Full-screen paywall (right after onboarding)

- Headline uses the profile: “{Name}, keep the pause going.”
- Benefits in one short list: unlimited apps, focus blocks + Strict mode, 30-day insights.
- Four RevenueCat plans, standard prices, yearly selected by default:
  - Weekly — $2.99 / week, 7-day free trial
  - Monthly — $5.99 / month, 7-day free trial
  - Yearly — $29.99 / year, 7-day free trial, badge “Best value”
  - Lifetime — $39.99 one-time, no trial, no renewal
- Primary CTA: “Start 7-day free trial” (or “Unlock Pro forever” if lifetime is selected). Honest. If Apple says the trial is used up, drop trial language.
- Restore Purchases, Terms of Use, Privacy Policy, auto-renew legal paragraph (checklist steps 3 and 33).
- A discreet close / “Continue with the free plan (3 apps)” so review and users are not trapped. After close, apply shields for up to 3 selected apps and go to Today.
- Same paywall reusable from Settings and from the 4th-app / 30-day Insights gates.

Product IDs already in `src/lib/config.ts` (`com.samayhuf.klarity.weekly/monthly/yearly/lifetime`, RC packages `$rc_weekly` / `$rc_monthly` / `$rc_annual` / `$rc_lifetime`, entitlement `pro`). Do not invent new IDs.

---

## 7. Main screens after onboarding

- **Today** — greeting, ring, streak, minutes kept, selected-app rows (Family Controls labels). If Screen Time authorization is off, one card to turn it on. No Shortcuts setup state.
- **Pause** — reached from the Shield Action (and still via `klarity://pause/…`). Breathing ring; then “Open the app” (temporary unshield + grace window) or “Do something else” (keep shield).
- **Apps** — manageable list, not a settings dump.
- **Insights** — week bars, then the story in one line (“You skipped 6 times · peak 9 pm”).
- **Settings** — profile name, goal, pause, check-in time, Pro status, Restore, export/delete local data, privacy and terms, support. No account deletion needed (no accounts), but local data reset must exist.

---

## 8. How we will build it (after approval only)

- Stay in the existing Expo repo. New branch `apps/2026-11-29-klarity-rebuild` (or dated equivalent). Do not force-push, do not rewrite or push to main until the work is ready and Samay has approved.
- Reuse `logic.ts` (and its tests), the store, RevenueCat wrapper, OneSignal / push consent, and the in-app pause route. Drop the Shortcuts setup flow and the hand-built app catalog as the interception method. Replace `components/ui.tsx` and rewrite onboarding, paywall, Today, Apps, Insights, Settings, and the pause UI. Add Family Controls via `react-native-device-activity` (or a custom config plugin), the three extension targets, the App Group, and the family-controls entitlement — only after this plan is approved.
- Do not run EAS, do not ship to TestFlight, and do not change the App Store listing until Samay approves the plan, Apple has granted Family Controls (Distribution) for a distribution build, and the usual BUILD_OK / submit gates are met.
- Follow `~/pending-apps/PRELAUNCH_CHECKLIST.md` (all 47 steps) as the definition of done, especially: 8–10 question onboarding, paywall immediately after, four standard prices + trial, Restore + Terms + Privacy, OneSignal consent, privacy manifest, no AI wording, screenshots, review notes + recording for that exact build.
- OneSignal stays; consent is collected on onboarding screen 9 and honored in Settings.
- One final EAS build, and only after `~/apps-work/BUILD_OK.md` has `FINAL BUILD OK: klarity`. TestFlight (Family & Friends) must get that build. No App Store or Play submission without Samay's explicit go-ahead.
- Capture every onboarding screen and the paywall on the simulator into `~/apps-work/onboarding/klarity/` before asking to submit.
- Google Play stays draft / closed test only.

---

## 9. What we need from Samay

1. Approve or mark up this plan and the mockups, including the switch from Shortcuts to Family Controls.
2. Confirm we leave the in-review build 10 untouched.
3. Submit the Family Controls (Distribution) request as Account Holder when he is ready (paste-ready text is in `FAMILY_CONTROLS_REQUEST.md`). We will not submit it, pay anything, or start a build until he says so. Development entitlement can be used later on a dev-client build without that approval; TestFlight and the store cannot.
4. After the rebuild is implemented and the 47-step checklist is green, a separate OK for the single final build, then a separate OK to submit.

Nothing in this plan is approved for build or spend until he says so.
