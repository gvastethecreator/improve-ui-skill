# Typography

Open when type itself is in scope: leading, tracking, wrapping, scale or fit. Read what the browser renders, derive values from the font's own shapes, choose wrapping by the job of the text, then look again. A fixed table cannot know that one face has a tall x-height or is already tight.

Project type tokens win over calculated values. A new typeface needs the user's request. Labels follow [foundation](foundation.md): the curves below are `heuristic`.

## Contents

[Measure](#measure) · [Reduce to roles](#reduce-to-roles) · [Leading and tracking](#leading-and-tracking) · [Judge by eye](#judge-by-eye) · [Wrap by role](#wrap-by-role) · [Findings](#findings) · [Proof](#proof)

## Measure

Load the page with real content and fonts. Evaluate [type-audit.js](../scripts/type-audit.js) in the page, at desktop width and at 390 px. It reads only; it changes nothing.

```js
const audit = await page.evaluate(await readFile("<skill>/scripts/type-audit.js", "utf8"));
```

- `roles`: each rendered style, with `now` and `start` (a calculated starting point) and `off` when they differ clearly.
- `findings`: measured defects. `fonts`: the metrics behind the numbers.
- Valid only when `fontsLoaded` is `loaded` and the important states are on screen.

## Reduce To Roles

Map the rendered styles to the few jobs the text does. Merge sizes within about 1 px and variants nobody can tell apart. Each role ends with one size, weight, leading, tracking and wrap mode, held in a token or shared class, never on single elements.

## Leading And Tracking

**Leading** falls as size grows: about 1.5 at 16 px, 1.35 at 24, 1.25 at 32, 1.1 at 48, 1.05 at 64. A tall x-height gets more. For three lines or more, long lines get more and short lines less. It never drops below the measured ink height, where lines touch. Write it unitless.

**Tracking** tightens quickly above text size and then levels off: zero at 16 px, about −0.010em at 24, −0.015em at 32, −0.020em at 48, −0.022em at 64, slightly positive below 14. A loosely fitted face tightens more, a tight one less. Uppercase labels up to 20 px get +0.06em. Monospace, joined scripts, scripts without case, and faces that adjust their own spacing with size (`optical: true`) stay at 0. Write it in `em`.

## Judge By Eye

Begin with `start`, then correct what the render shows.

| See                                                   | Change                                              |
| ----------------------------------------------------- | --------------------------------------------------- |
| A heading reads as two separate lines                 | Less leading                                        |
| Descenders touch the next line's ascenders or accents | More leading. Check `Ágjy` in the shipped languages |
| The eye returns to the same line                      | More leading or a narrower measure                  |
| A paragraph looks like stripes                        | Less leading                                        |
| Letters in a large heading look like separate objects | Tighter, in steps of 0.005em                        |
| `rn` reads as `m`, or `cl` as `d`                     | Looser                                              |
| Light text on dark looks heavier and tighter          | +0.005 to 0.01em, or one weight step lighter        |

View the capture at 25%. Text blocks should read as even grey, with headings as the only dark shapes. Put more space above a heading than below it. Single-line controls get height from padding or `min-height`, so text can still wrap at 200% zoom.

## Wrap By Role

| Role                          | Wrap                      | Width                                   | Overflow                                                               |
| ----------------------------- | ------------------------- | --------------------------------------- | ---------------------------------------------------------------------- |
| Display, page title           | `balance`                 | `max-width` in `ch`, two or three lines | Shrink with `clamp()`. Never truncate                                  |
| Section heading, dialog title | `balance`                 | Container                               | User-written titles add `overflow-wrap: anywhere`                      |
| Paragraph                     | `pretty`                  | 60–75 characters                        | `overflow-wrap: break-word`                                            |
| Card or list description      | `pretty`                  | Container                               | Clamp to 2–3 lines only if the full text is one step away              |
| Button, tab, badge, menu item | `nowrap`                  | Content                                 | Shorten the copy first. Let it wrap where translation or zoom needs it |
| Label, helper, error          | `pretty`                  | The field's width                       | Always whole                                                           |
| Table text cell               | Normal                    | Column minimum in `ch`                  | One line with ellipsis, full value in the detail view                  |
| Number, price, time           | `nowrap`, `tabular-nums`  | Reserve the longest value in `ch`       | Never truncate: a cut number is a wrong number                         |
| File name, path, ID, URL      | `overflow-wrap: anywhere` | Container                               | Truncate in the middle; offer copy                                     |
| Code                          | `white-space: pre`        | Its own scroll box                      | Keyboard-reachable scroll                                              |
| Tooltip, toast                | `balance`                 | About 32ch                              | Whole                                                                  |
| User text                     | `pretty`, `pre-wrap`      | 60–75 characters                        | `overflow-wrap: anywhere`                                              |
| Editor, streaming text        | Normal                    | Container                               | Balanced lines jump while text changes                                 |

A flex or grid child needs `min-width: 0` before it can truncate. Truncated text needs a way to the full value by touch and keyboard; a `title` attribute is not one. Change the width or the copy instead of inserting `<br>`.

## Findings

| Finding                      | Repair                                                                             |
| ---------------------------- | ---------------------------------------------------------------------------------- |
| `lines-collide`              | Raise leading above the `ink` value                                                |
| `line-too-long`              | Limit the measure                                                                  |
| `short-last-line`            | Wrap mode by role, then width or copy                                              |
| `cut-off`                    | Intended truncation needs access to the full text; otherwise remove the fixed size |
| `digits-shift`               | `font-variant-numeric: tabular-nums` and reserved width                            |
| `faked-bold`, `faked-italic` | Load the real face, or use a weight and style that exist                           |

## Proof

Run the audit again and capture both widths with the same content, plus the longest real string and a 40-character unbroken one. Inspect body text, headings and controls at 100%. Fonts, languages and widths you did not render stay `unknown`.
