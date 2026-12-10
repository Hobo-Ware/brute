# BRUTE - build spec (v1)

A fun, colorful gym tracker. You plan your week, build routines as cards,
tick off sets on the gym floor, and the app tells you what to lift next time.

This spec is the source of truth. "Must" means v1 does not ship without it.

## 1. Product decisions

| Topic | Decision |
| --- | --- |
| Platform | Installable web app (PWA), phone first. Android Chrome is the main target, iOS Safari must also work. |
| Data | Stored on the device. No analytics. The only server call is the opt-in cloud backup (section 10a). |
| Offline | Everything works with no network after the first load. |
| Backup | Export and import one JSON file, plus an opt-in cloud backup behind the shared Hoboware sign-in. |
| Units | Kilograms only. |
| Language | English interface. Names and notes accept any script, including Cyrillic. |
| Theme | Light only. |
| Week | Monday to Sunday, in the device's time zone. |
| License | GPL-3.0-or-later. |

**Not in v1:** email or password accounts, sync between live devices, sharing, warm-up
sets, pounds, dark theme, translated interface, charts, notifications while the
phone is locked.

## 2. Look and feel

- Playful, colorful, tactile. Soft pop with a light neo-brutalist edge.
- Warm off-white background `#FAF8F5`, cards with a 20px radius, crisp
  borders, bold type. It must never look like a spreadsheet.
- Every routine has its own accent color, used on its calendar pill, cards,
  buttons and confetti. Offer at least 8 colors, including coral, mint and lilac.
- Text on every accent color must pass WCAG AA contrast.
- Fonts are bundled with the app (they must work offline) and include Cyrillic.
- Gym-floor use: tap targets of at least 48px, one-handed reach, steppers
  (`-` / `+`) for weight and reps, no typing needed during a workout.
- Layout is designed for a 360 to 430px wide screen. Wider screens show the
  same column, centered.
- With "reduce motion" on, replace confetti, the POW burst and spring effects
  with short fades.

### Languages

The interface comes in English and Russian. It follows the device language
(the first English or Russian entry of `navigator.languages`; anything else
gives English). There is no language picker in v1. Dates, weekdays and numbers
use the active locale, and `<html lang>` matches it. The 95 built-in exercise
names have Russian display names; exercise ids, stored data and backups stay
English, so they work across both languages. Custom exercise names are never
translated. The rating sounds PRRR, Prr, Grr and GRRR, "DONE!", "POW!" and the
name BRUTE stay as they are. Russian text runs longer, so every screen must
still fit at 360px wide.

## 3. Navigation

A bottom bar with three tabs:

1. **This week** (home)
2. **Routines** (builder and exercise library)
3. **Me** (phase, body diary and phase timeline, section 10b)

A small menu on the home screen holds backup, restore, the cloud backup, the
rest timer sound and the default rest times (section 5).

## 4. This week

- A strip of 7 days, starting on the current week. Swipe it left or right, or
  tap the arrows, to see the next or previous week. A **Today** button goes
  back to the current week.
- A **Week / Month** switch under the title shows the whole month as an
  overview: a check in the routine's color on a finished day, a small dot on a
  planned day and a striped ring on a missed one. Tap a day to open its week.
  Swipe or tap the arrows to change month.
- Future weeks can be planned like the current week. Past weeks show only
  finished workouts: no plans and no "missed", since the usual week may have
  changed since then.
- A planned day shows a pill with the routine's name and color.
- A finished day shows a check. A past planned day with no workout shows
  "missed".
- Tap a day to preview its exercises below the strip, with a large
  **Start workout** button.
- Tap an empty day to pick a routine for it.
- Any routine can be started on any day.

### Planning rules

- There is a **usual week**: a repeating map of weekday to routine (or rest).
- Dragging a pill to another day changes **this week only**. Next week follows
  the usual week again.
- When choosing a routine for a day, offer "This week" (default) or
  "Every week".
- One routine per day. Dropping a pill on a planned day swaps the two.
- A finished workout cannot be moved. Nothing can be dropped on a finished day.
- A missed pill can be dragged to today or a later day.
- A planned day's card has **Remove from this day**. It clears that day for
  this week only, also once the day is missed. Past weeks show finished
  workouts only, so there is nothing planned to remove there.

## 5. Routine builder

A routine has a name (free text), an accent color and an ordered list of
blocks. A block is one exercise card or one superset.

### Adding exercises

1. Tap **+ Add exercise**.
2. Filter by muscle group: Glutes, Hamstrings, Quads, Back, Chest, Shoulders,
   Arms, Core, Grip, Cardio.
3. Filter by equipment: Free weights (barbell, dumbbell, kettlebell),
   Machine or cable, Bodyweight.
4. Select **several** exercises, then tap **Add N exercises**. They land at the
   end of the routine in the order picked.

A search box is available too. **+ Custom exercise** is always at the top: type
a name, choose muscle group and equipment type, and it is saved to the library
for good. Mode, side mode and weight step are pre-filled from the equipment
type and can be changed.

Ship a premade library of about 80 common exercises that covers every muscle
group and equipment filter. Each has sensible defaults for all fields in
section 9.

### Card settings

| Setting | Values | Default |
| --- | --- | --- |
| Sets | 1 to 10 | 3 |
| Reps | one number, or a range such as 10-12 | 10 |
| Weight | kg per set. "Apply to all" is the default, single sets can differ | empty |
| Rest between sets | 0:30 to 5:00 in 15s steps | the menu's default, 2:30 at first |
| Rest after card | same range, shown as a pill below the card | the menu's default, 2:30 at first |
| Priority | star toggle | off |
| Optional | "bonus" badge | off |
| Gear chips | Straps (unset / with / without), Belt, Band | unset, off, off |
| Note | one short line | empty |
| Side mode | Both, Each leg, Each arm | from library |
| Lead side | Left first, Right first | Left first |
| Alternative | one linked exercise with its own sets, reps and weight | none |

The menu sets the default rest between sets and rest after card for new
cards. **Use for all routines** (after a confirm) also sets both times on every
card of every routine.

- A rep range is stored as `repMin` and `repMax`. One number means both are equal.
- Turning **Priority** on for a card with one rep number sets the range to
  `n` to `n+2`. It can be edited. Priority cards glow and show a star.

### Exercise modes

| Mode | A set records | Used for |
| --- | --- | --- |
| `weight_reps` | kg and reps | most lifts |
| `bodyweight_max` | reps, optional added kg | push-ups to failure |
| `timed_hold` | kg and seconds, with a stopwatch | grip holds |
| `duration` | minutes, one entry | cardio |

An **open slot** is a card with only a muscle group and a label, such as
"Back, pick one". The exercise is picked during the workout. Open
slots are always optional.

### Ordering and supersets

- Long press (200ms) lifts a card: a short vibration, scale to 103%, a soft
  shadow. Other cards glide out of the way as it moves.
- Normal cards have a rest pill between them. Tapping the pill edits the time.
- **Make a superset** in one of two ways:
  - drag card B onto the **bottom edge** of card A until it snaps, or
  - tap the **link** button on the rest pill between them.
- A superset is one colored bracket labeled `SUPERSET`, with no rest inside it
  and the rest pill below it.
- A superset holds 2 or more cards. Dragging its header moves the whole block.
  Cards can be reordered inside it, dragged out, or all unlinked.
- The snap zone must be clearly shown while dragging, so a plain reorder never
  creates a superset by accident.
- Every drag action also has a tap alternative (a card menu with Move up,
  Move down, Link, Unlink), for accessibility and for tests.

## 6. Active workout

- Start creates a **session**: a copy of the routine with this session's
  targets. Changing the session never changes the routine unless asked.
- Every action is saved at once. Closing the app or reloading resumes the
  session where it was. The app reopens on the workout only when the workout
  was the last screen shown; from any other screen, This week shows a Resume
  card instead.
- One session can be active at a time.
- The screen is kept awake while a workout is open, where the browser supports
  the Wake Lock API.

### Logging sets

- Each set is a row showing weight and reps, pre-filled with the targets.
- **Tap the row to mark the set done.** It fills with color from left to right,
  with a light vibration.
- Steppers change weight and reps before or after the tap.
- Tapping a done row again can undo it.
- **Each leg / each arm:** one row per set, split into `L` and `R` halves, in
  lead-side order. Each half is tapped and edited on its own. The set is done
  only when both halves are done. After the first half, show a quiet count-up
  for switching sides, with no sound and no required wait.

### Rest timer

- A countdown bar appears right below the card being rested.
- It starts when a set is complete. For split sets, only after **both** sides.
- Between sets it uses "rest between sets". After a card's last set it uses
  "rest after card". After the last card there is no timer.
- In a superset, sets run in rounds (A1, B1, rest, A2, B2, rest). No timer
  starts inside a round. After each round use the rest below the superset,
  including between rounds (this is the last card's `restAfterSec`). The "rest between sets" values of the cards inside
  are not used. If one card has fewer sets, the others continue alone.
- Buttons: `-15s`, `+15s`, Skip. Completing the next set also ends the timer.
- Store the **end time**, not a countdown, so the timer is correct after the
  screen locks or the app is closed.
- When it ends while the app is on screen: a vibration and a short soft sound.
  There is a sound off switch. Vibration does nothing where unsupported
  (including iOS Safari), with no error.
- **Floating timer.** Where the browser can float a video (picture-in-picture),
  the rest bar shows a float button next to Skip. Tapping it opens a small
  window that stays on screen over other apps: "Rest", the countdown and a
  progress line, with the next set under it ("Next: Bench press, set 3"). When
  the rest ends the window turns green and says "Go" until the next rest
  starts. Its skip control ends the rest. The app draws the window into a
  silent video, so it needs no server and no permission, and it cannot vibrate
  or play a sound. Where Chrome allows it, the window also opens by itself when
  the app is minimized. The button is hidden where floating is not supported,
  including iPhone home-screen apps.

### Rating and the DONE moment

After a card's last set, a chunky horizontal rating slider pops up inside the
card, with a comic speech bubble above the thumb that changes as it moves from
PRRR on the left to GRRR on the right. It must not block or stop the rest
timer. The slider also works with arrow keys, for accessibility and tests.

| Rating | Label | Meaning |
| --- | --- | --- |
| 1 | PRRR | felt like a warm-up |
| 2 | Prr | 3 to 4 more reps were possible |
| 3 | Good | 1 to 2 reps left in the tank |
| 4 | Grr | barely made it with good form |
| 5 | GRRR | all out, or could not finish |

**Release to complete:** letting go of the slider saves that rating and
completes the card. A chunky comic **DONE!** stamp right below it does the same
with the rating shown, or with no rating if the slider was never touched.
Completing must feel great:

1. A double vibration (`[30, 60, 30]`).
2. A comic action burst (a POW star and halftone sparks in the routine's color),
   and a checkmark that morphs in.
3. The card folds into a slim completed strip, for example
   `✓ Shoulder Press · 10 kg × 12`.
4. The next card scrolls to the top.

Cards in `duration` mode skip the rating and show the DONE! stamp directly. A completed
strip can be opened again to fix sets or the rating.

### On the gym floor

- Cards can be dragged to a new order during the workout (machine taken). This
  keeps logged sets and the running timer. At the end, offer
  "Keep this order in the routine".
- A card with an alternative shows **Swap**. After the first one is done, offer
  **Do the other one too**.
- Optional cards can be skipped with no penalty.
- **Finish workout** is available at any time.

### Summary screen

After the last required card, or on Finish: a colorful summary with duration,
sets done, total volume, and every upgrade unlocked for next time.

Volume is the sum over done `weight_reps` sets of `kg × reps × implements`.
`implements` is 2 when the card's load type is "two dumbbells", else 1. For
split sets, `reps` is left plus right. Other modes do not count.

## 7. Progression engine

This is the heart of the app. Build it as **pure functions** with no UI or
storage code, covered by the tests in section 8.

### Shared history

Progress is shared between cards, in any routine, that have the same
**progress key**: exercise, mode, side mode, straps setting, `repMin` and
`repMax`. So the same lift with the same targets stays in step across routines.
Lifting with straps and without straps are tracked apart.

The next targets come from whatever is newest for that key: the latest
session, or the latest hand edit of a weight on any card with that key. After a
hand edit the goal is `repMin`. An empty weight is never an edit, so a new card
with no weight picks up the shared progress. A suggestion is only pre-filled,
and the user can always change it.

### Inputs

- **Goal reps:** the reps aimed for in a session. The first time it is `repMin`.
- **Score of a set:** its reps, or the **lower** of left and right.
- **Lifted weight:** what was actually logged. Suggestions start from it.
- **Hit:** every planned set is done with a score of at least the goal.
  Anything else in a card that was started is a **miss**.
- **Top:** every planned set has a score of at least `repMax`.
- A card that was never started changes nothing and is not a miss.
- Extra sets beyond the plan are saved but ignored.

### Rules for `weight_reps`, checked in this order

| # | Result | Rating | Next weight | Next goal reps |
| --- | --- | --- | --- | --- |
| 1 | Miss | any | same | same |
| 2 | Hit | 4, 5 or none | same | same |
| 3 | Hit | 1 | up (normal: 2 steps, priority: 1 step) | `repMin` |
| 4 | Hit and Top | 2 or 3 | up 1 step | `repMin` |
| 5 | Hit, not Top, normal card | 2 | up 1 step | `repMin` |
| 6 | Hit, not Top, priority card | 2 | same | lowest score + 1, at most `repMax` |
| 7 | Hit, not Top, any card | 3 | same | lowest score + 1, at most `repMax` |

With one rep number, every Hit is also a Top.

- **Step** is the exercise's smallest weight jump: 0.5, 1, 2, 2.5, 4 or 5 kg.
  Defaults: barbell 2.5, dumbbell 1, machine 2.5, cable 1, kettlebell 4. It is
  editable per exercise.
- **Safety cap:** if 2 steps would be more than 20% of the heaviest planned
  set's lifted weight, use 1 step.
- The same increase is added to each set's own lifted weight.
- With no weight logged (empty or 0), suggest no weight change.
- If the next session has more sets than the last, the extra ones copy the last
  set. With fewer, use the first ones.
- **Two misses in a row:** if this session and the one before for the same key
  were both misses at the same weight, and this rating is 4 or 5, also **offer**
  one step down. Keep the same weight unless the user accepts.
- Weights must not drift from floating point math. Store grams as integers.

### Messages on the next card

- Weight up: a badge such as `✨ +2 kg from last time`.
- Goal up: `✨ Aim for 11 reps`.
- Miss with one failing set: `🎯 Beat 9 reps on set 3`. With several, name the
  first. A set that was not done reads `🎯 Finish set 3`.
- Miss where one side is weaker: `🎯 Bring left up to 10 reps`. This message
  wins over the set messages.
- Priority card: `★ Reps and clean form before weight`.

### Other modes

- `bodyweight_max`: no weight suggestion. Show last reps per set and
  `🎯 Beat 14`, where 14 is the best set last time.
- `timed_hold`: no weight suggestion. Show last weight and seconds per set and
  `🎯 Beat 30s`, where 30s is the longest hold last time. There is no goal
  check.
- `duration`: show last minutes.

## 8. Required engine tests

Standard card, one dumbbell exercise unless stated. All sets use the same
weight. These cases must pass exactly.

| # | Setup | Done, rating | Expected next |
| --- | --- | --- | --- |
| 1 | normal, 3×12, 10 kg, step 1 | 12/12/12, 1 | 12 kg, goal 12 |
| 2 | normal, 3×12, 10 kg, step 2 | 12/12/12, 1 | 12 kg, goal 12 (cap) |
| 3 | normal, 3×12, 10 kg, step 1 | 12/12/12, 2 | 11 kg, goal 12 |
| 4 | normal, 3×12, 10 kg, step 0.5 | 12/12/12, 3 | 10.5 kg, goal 12 |
| 5 | normal, 3×12, 10 kg, step 1 | 12/12/12, 4 | 10 kg, goal 12 |
| 6 | normal, 3×12, 10 kg, step 1 | 12/12/12, 5 | 10 kg, goal 12 |
| 7 | normal, 3×10, 10 kg, step 1 | 10/10/9, 3 | 10 kg, goal 10, "Beat 9 reps on set 3" |
| 8 | normal, 3×10, 10 kg, step 1 | 10/10/9, 1 | 10 kg, goal 10 |
| 9 | normal, 3×10-12, 10 kg, step 1 | 10/10/10, 3 | 10 kg, goal 11 |
| 10 | normal, 3×10-12, 10 kg, step 1 | 10/10/10, 2 | 11 kg, goal 10 |
| 11 | priority, 4×10-12, 40 kg, step 2.5, goal 10 | 10/10/10/10, 2 | 40 kg, goal 11 |
| 12 | priority, 4×10-12, 40 kg, step 2.5 | 10/10/10/10, 1 | 42.5 kg, goal 10 |
| 13 | priority, 4×10-12, 40 kg, step 2.5, goal 12 | 12/12/12/12, 3 | 42.5 kg, goal 10 |
| 14 | priority, 4×10-12, 40 kg, step 2.5, goal 12 | 12/12/12/12, 4 | 40 kg, goal 12 |
| 15 | each leg, 3×10, 14 kg, step 1 | L 8 R 10 on every set, 2 | 14 kg, goal 10, "Bring left up to 10 reps" |
| 16 | normal, 3×10, 10 kg, step 1 | two sessions in a row 10/10/9, second rated 5 | 10 kg, goal 10, offer 9 kg |
| 17 | normal, 3×10, 10 kg, step 1 | only 2 sets done, 3 | 10 kg, goal 10, "Finish set 3" |
| 18 | normal, 3×12, 10 kg, step 1 | 12/12/12, no rating | 10 kg, goal 12 |

Also test: per-set weights each get the same increase, shared history across
two routines, straps kept apart, a manual edit beating history, and a never
started card changing nothing.

## 9. Data model

TypeScript names. IDs are strings. Weights are integers in grams.

```ts
type Muscle = 'glutes' | 'hamstrings' | 'quads' | 'back' | 'chest'
  | 'shoulders' | 'arms' | 'core' | 'grip' | 'cardio';
type Equipment = 'barbell' | 'dumbbell' | 'kettlebell' | 'machine'
  | 'cable' | 'bodyweight';
type Mode = 'weight_reps' | 'bodyweight_max' | 'timed_hold' | 'duration';
type SideMode = 'both' | 'each_leg' | 'each_arm';
type Rating = 1 | 2 | 3 | 4 | 5;

interface Exercise {
  id: string; name: string; muscle: Muscle; equipment: Equipment;
  mode: Mode; sideMode: SideMode; load: 'total' | 'two_dumbbells';
  stepG: number; custom: boolean;
}

interface PlannedSet { weightG: number | null }

interface Target {
  exerciseId: string; sets: PlannedSet[];
  repMin: number | null; repMax: number | null;
  minutes: number | null; sideMode: SideMode; load: Exercise['load'];
  weightEditedAt: string | null; // set only when a weight is typed or changed by hand
}

interface Card {
  id: string;
  target: Target | null;
  openSlot: { muscle: Muscle; label: string } | null;
  alternative: Target | null;
  restBetweenSec: number; restAfterSec: number;
  priority: boolean; optional: boolean;
  straps: 'unset' | 'with' | 'without'; belt: boolean; band: boolean;
  leadSide: 'left' | 'right';
  note: string;
}

interface Block { id: string; cards: Card[] } // 2 or more cards = superset

// color is #RRGGBB or a palette name such as 'coral'. Import turns a name
// into its color, and anything else into coral.
interface Routine { id: string; name: string; color: string; blocks: Block[] }

interface Schedule {
  usual: Partial<Record<0 | 1 | 2 | 3 | 4 | 5 | 6, string>>; // 0 = Monday
  // weekStart is the Monday as YYYY-MM-DD. null means a rest day.
  overrides: Record<string, Partial<Record<number, string | null>>>;
}

interface SetLog {
  weightG: number | null; goalReps: number | null;
  reps: number | null; repsLeft: number | null; repsRight: number | null;
  seconds: number | null; minutes: number | null;
  doneAt: string | null;
  // Split sets: when each half was tapped. doneAt is set once both are done.
  // Optional in a backup file, read as null when missing.
  leftDoneAt: string | null; rightDoneAt: string | null;
}

interface CardLog {
  card: Card; // copy taken when the session started
  exerciseId: string | null; // may differ after a swap or open slot
  sets: SetLog[]; rating: Rating | null; completedAt: string | null;
}

interface Session {
  id: string; routineId: string; routineName: string; color: string;
  date: string; startedAt: string; finishedAt: string | null;
  blocks: { id: string; logs: CardLog[] }[];
  restEndsAt: string | null;
}

type PhaseKind = 'deficit' | 'gain' | 'recomp' | 'maintenance' | 'recovery';

interface Phase {
  id: string; kind: PhaseKind;
  startDate: string; // local YYYY-MM-DD
  endDate: string | null; // null for the current phase
}

// One row per calendar day. Weight in grams, lengths in millimetres.
interface BodyDay {
  date: string; // local YYYY-MM-DD, the key
  weightG: number | null; kcal: number | null;
  waistMm: number | null; hipsMm: number | null; chestMm: number | null;
  thighMm: number | null; armMm: number | null;
}

type PhaseTargets = Record<PhaseKind, number | null>; // kcal per day

interface Backup {
  app: 'brute'; version: 2; exportedAt: string;
  goalBanner: string; exercises: Exercise[]; routines: Routine[];
  schedule: Schedule; sessions: Session[];
  bodyLog: BodyDay[]; phases: Phase[]; phaseTargets: PhaseTargets;
}
```

Suggestions are **derived** from sessions each time they are shown. Do not save
them as a second source of truth. Past sessions keep their own copy of names
and targets, so editing a routine never rewrites history.

## 10. History, backup and extras

- Every card has a **History** sheet: past sessions for its progress key, with
  date, weight, reps and rating.
- A finished workout's summary and its day card have **Delete workout**. After
  a confirm it removes that session for good: it leaves history and the next
  suggestions.
- **Export** downloads a `Backup` JSON file. **Import** validates the whole
  file first, shows what it holds, and offers **Merge** (add by ID, keep what is
  already here) or **Replace** (after a clear confirm). A bad file changes
  nothing.
- A backup that holds only exercises and routines is valid. This is how starter
  routines are loaded.
- The app was called liftpop before v1 shipped. Files with `app: 'liftpop'`
  are read the same way as `app: 'brute'`.
- Ask the browser for persistent storage. If the last export is older than 30
  days and there are new sessions, show a quiet reminder.
- Stored data has a version number, and every change to it ships with a
  migration and a test. Backup version 2 adds the Me tab data. A version 1 file
  still imports: its migration step adds an empty body log, no phases and no
  targets.
- Personal routines and training data never go into this repository.

## 10a. Cloud backup

Opt-in. The app works fully offline and never calls the server until the user
turns this on.

- **Sign-in** is not run by this app. The shared Hoboware sign-in server owns
  accounts, passkeys and email confirmation, and this Worker reads the session
  from it through the `HOBOPASS` service binding. A person without a confirmed
  email counts as signed out. Whenever the phone has no session, **Turn on
  backup**, **Back up now**, **Restore from backup** and **Turn off backup** send
  it to the sign-in page and bring it back to the same page.
- **Turn on backup** needs a session and an account with no backup yet (an
  existing backup is restored, never overwritten). The server keeps one user row
  per account, created the first time it sees the account, and one backup per
  user.
- **What is stored:** the same JSON that Export writes, gzipped and then sealed
  on the phone. The server holds `{ v: 1, encrypted: true, gzip: true, iv, data }`
  with base64 fields. It never sees the key.
- **Encryption:** the app runs a WebAuthn assertion itself on the shared
  sign-in's passkey (`rpId` `hoboware.dev`, which `brute.hoboware.dev` may use)
  and asks for the PRF extension on a fixed app salt (SHA-256 of
  `brute-backup-v1`). The result goes through HKDF-SHA-256 into an AES-GCM 256
  key. The assertion is used only for PRF, so the server never checks it or sees
  the output. The key is non-extractable and kept in IndexedDB so uploads need no
  prompt. A passkey synced by iCloud or Google gives the same key on a new phone.
  The prompt appears on **Turn on backup**, **Restore from backup** and, once, on
  **Back up now** for a phone that still holds a key from the app's old passkey.
- **Old key:** backups sealed before the shared sign-in used a key from the
  app's own passkey. A phone that still holds that key keeps uploading with it
  until the next **Back up now**, which seals the backup with the new key and
  drops the old one. **Restore from backup** reads an old backup with the old key
  and adopts the new one. A phone with neither key shows the locked message.
- **Fallback:** if the phone or passkey has no PRF, the backup is stored as
  `{ v: 1, encrypted: false, gzip: true, data }`. It is then protected by the
  account only, and the menu says so in one line.
- **When it uploads:** after each finished workout, debounced so a burst makes
  one upload, and on **Back up now**. A failed upload never blocks the workout
  flow. The menu shows the last error in one muted line.
- **Restore:** **Restore from backup** downloads the account's backup, asks for
  the passkey, decrypts, then shows the same preview as a file import with Merge or a
  confirmed Replace. Backup turns on for that phone only after the import is
  applied.
- **Turn off backup** deletes the backup and the user row from the server. The
  account itself stays with the sign-in server.
- **Account deleted:** when a person deletes their account, the sign-in server
  posts a signed notice to `/api/hobopass/account-deleted`. The Worker checks
  the HMAC signature (`APP_HOOK_SECRET`, five minute window), deletes that
  user's backup and user row, and answers 2xx, also for an unknown user.
- **Limits:** one backup per user, request body at most 1,500,000 bytes (a
  Cloudflare D1 row holds about 2 MB), which is why the JSON is gzipped first.
  A bigger backup shows a message that points to the backup file. The service worker never caches or intercepts `/api/*`.
- **No third parties:** the only requests are to the app's own origin.

## 10b. Me tab

A simple body diary. Numbers only: no food database, no meals.

- **Data.** `bodyLog` holds one `BodyDay` per local calendar day (key `date`).
  `phases` holds `Phase` rows. The kcal target for each phase kind lives in the
  meta row `phaseTargets`. All three are part of export, import (merge and
  replace) and the cloud backup. Merge keeps local days and targets, adds
  missing days and phases by id, and ends an incoming current phase the day
  before the local current phase starts.
- **Phases.** Calorie deficit (Sky), Muscle gain (Tangerine), Recomposition
  (Lilac), Maintenance (Mint) and Recovery (Sand), using the palette from
  section 2. Choosing a different phase ends the current one yesterday and
  starts the new one today. If the current phase started today, its kind is
  changed instead. Choosing the same phase does nothing. Before any phase is
  chosen there is no current phase, and logs still save. A day belongs to the
  phase whose date range holds it. Days before the first phase show in a
  neutral "Before phases" card.
- **Phase card (top).** The current phase as a colored pill with its start
  date and length, its target in kcal per day (stepper, step 50, 800 to 6000,
  empty allowed) and a **Change phase** sheet that lists the five presets,
  each with its own editable target. First run: "Pick your phase".
- **Today card.** Weight (kg, step 0.1) and calories (kcal, step 50) as
  steppers, prefilled from the last logged value but not saved until changed,
  then saved at once with a "Saved" tick. Previous and next day arrows (no
  future days) fill a missed day. **Add measurements** opens waist, hips or
  glutes, chest, thigh and arm in cm (step 0.5), each optional. Closed, it shows
  when the body was last measured.
- **Timeline.** Phase cards, newest first: name, date range, length, target
  against average kcal, start and end weight with the change, measurement
  changes that exist, a verdict line and a small smooth weight line (the
  7-day moving average of logged weights, drawn as inline SVG). Tapping a card
  opens a sheet with weekly pill rows (Monday weeks: average kcal, average
  weight, days logged) that expand to daily rows. The sheet is read only; a past
  day is edited from the Today card.
- **Verdict.** Needs a phase target and at least 3 logged days. Calories are
  "on target" within 5 percent of the target, otherwise "N% under" or "N%
  over". Weight is "steady" within 1 kg between the first and last weigh-in,
  otherwise "down X kg" or "up X kg", and needs two weigh-ins. For example:
  "Ate around your target. Weight steady." or "Ate 8% under target. Weight down
  1.6 kg." Without a verdict the numbers still show.
- **Routines link.** When a current phase exists, Routines shows one small
  "Current focus" pill under the title, filled with the phase color and naming
  the phase. It looks unlike the routine cards. Tapping it opens Me. There is
  no free-text goal banner on screen any more; the old `goalBanner` value stays
  in backups so older files still import.
- The pure math (summaries, weeks, verdict, trend) lives in `src/lib/body`
  with no UI, storage or clock access; today is passed in.

## 11. Stack

| Part | Choice |
| --- | --- |
| Framework | SvelteKit with Svelte 5, TypeScript strict, `adapter-static` |
| Package manager | bun |
| Storage | IndexedDB (Dexie, or a similarly small wrapper) |
| Cloud backup | Hono Worker, session from the shared sign-in server (`HOBOPASS` service binding), Cloudflare D1 via drizzle-orm |
| PWA | SvelteKit service worker, web manifest, maskable icon |
| Animation | Svelte's built-in motion and `animate:flip`, `canvas-confetti` |
| Drag and drop | pointer events. A library is fine if it can do the superset snap |
| Tests | Vitest for logic, Playwright for flows at 390×844 |
| Quality | ESLint, Prettier, `svelte-check` |
| CI | GitHub Actions running the full gate on every pull request |
| Hosting | static files on Cloudflare Workers at `brute.hoboware.dev`, with the same Worker answering `/api/*` for the cloud backup |

Use the latest stable versions. The app's address must be final before real
training data goes in: on-device storage belongs to one web address.

## 12. Build order

Each step ends with the gate passing and one or more commits.

| Step | Delivers | Proof |
| --- | --- | --- |
| 1 | Project setup, theme, tabs, installable offline shell, CI | gate and CI pass |
| 2 | Data model, storage, progression engine | all section 8 tests pass |
| 3 | Library, routine builder, drag and drop, supersets | flow tests and screenshots |
| 4 | This week screen and planning rules | flow tests and screenshots |
| 5 | Active workout, split sets, rest timer, rating, DONE, summary | flow tests, screenshots, a short recording of DONE |
| 6 | History, backup, restore, icon, polish | the checklist below |

## 13. Done checklist

- [ ] Build a routine by multi-selecting 4 exercises, reorder them, snap two
      into a superset, then unlink them.
- [ ] Add a custom exercise with a Cyrillic name. It shows in the library after
      a reload.
- [ ] Plan the week, drag a workout to another day, and see next week unchanged.
- [ ] Run a full workout with a superset, an each-leg card, a timed hold, a
      cardio card, an optional open slot and a swap.
- [ ] In a split set, no rest timer starts after the first side.
- [ ] Reload mid-workout. Logged sets and the timer's end time survive.
- [ ] Reorder cards mid-workout without losing sets or the timer.
- [ ] Start the same routine again and see the suggested weights and messages.
- [ ] Export, clear all data, import, and get the same data back.
- [ ] The app loads and runs with the network off.
- [ ] Turn on cloud backup, finish a workout, clear all data, restore, and get the same data back.
- [ ] It installs to the home screen.
- [ ] No layout shift, console errors or sideways scroll at 360px and 430px.
- [ ] Reduce motion removes confetti and springs.
- [ ] Every drag action also works through the card menu.

Vibration, wake lock and the feel of long-press dragging need a check on a real
phone. Report them as not verified until someone has done that.
