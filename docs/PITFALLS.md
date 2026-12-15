# Pitfalls — each one cost a round of rework

## Type & outlines
- **Variable fonts keep overlapping contours.** Rasterizing with even-odd fill punches holes and
  underestimates ink → you pick a weight that is too heavy. Rasterize with non-zero winding.
  Merge overlaps (`pathops.Path.simplify`) before delivering outlines.
- **Static vs variable advance widths.** A variable font's `hmtx` holds the default (often lightest)
  master's widths — Latin text set with them collides. Use static weights for typesetting, or the
  interpolated `glyph.width` from a located glyph set.
- **Size Latin by cap height** (`OS/2.sCapHeight`), not ink bounds — Q/J descenders shrink everything.
- **Space characters by visible gap**, not em boxes, in a wordmark. Measure gaps from the *final* master,
  not from the reference draft (they differ).
- fontTools `SVGPathPen` emits `H`/`V` commands — don't parse its output as x,y pairs.
- Font names starting with a digit token (`Source Sans 3`) **must be quoted** in CSS/SVG `font-family`;
  unquoted, the whole declaration is dropped and you get Times. Inside a Python f-string attribute, use `&apos;`.
- Local installs may register a different family name (`SourceSans3VF`) — include both in the stack.

## Color
- Bright brand blues fail WCAG for small white text (~3.9:1). Don't change the client's color; restrict usage.
- "10% of the CMYK" ≠ 10% tint visually; convert the screen tint through an ICC profile and compare candidates.
- Keynote/CMYK previews look duller than sRGB — that's expected, not a file bug; tell the client to proof.
- Small type in 4-color black misregisters — use K100 / K65.

## Illustrator automation (ExtendScript via `osascript`)
- AppleScript default timeout is 2 min: wrap in `with timeout of 900 seconds`.
- Set `app.userInteractionLevel = DONTDISPLAYALERTS` or a dialog will hang the batch.
- Recolor for CMYK: record each path's RGB first, run `doc-color-cmyk`, then assign specified CMYK.
- `app.executeMenuCommand("doc-color-cmyk")` can silently do nothing (seen on Illustrator 31 beta): the
  document stays RGB, CMYK assignments read back as RGB, and a PDF/X preset then makes its own separations
  (pure black came out as C70 M67 Y64 K74). A script that only counts recolored paths reports success.
  Create a new CMYK document, copy the art in, read one fill back, and **parse the output PDF** for the
  operators and values (`scripts/print_check.py`). A brand color that happens to equal the automatic
  conversion will pass by coincidence, so check black too.
- PDF bleed offsets round to whole points (8.5 pt → 8 pt). Use 9 pt and paint ≥ 4 mm of art.
- EPS with AI10+ compatibility embeds private data (~0.8 MB/file); AI8 compatibility is small.
- Beta builds have a different bundle id (`com.adobe.illustratorBeta`).

## Office
- Word is sandboxed: the first scripted save to a new folder pops a permission dialog → script hangs.
  Verify `.docx` by rendering through Pages instead.
- PPT/Word won't carry fonts — ship OFL font files with the templates.
- No bleed elements on letterhead; office printers leave a white margin.
- A motif scaled up as letterhead decoration fights the letter text. Keep it to a corner at roughly half
  its cover size, and test with a real page of body copy.

## Headless Chrome rendering
- Headless screenshots don't advance CSS animations (`--virtual-time-budget` doesn't help) — verify
  animations in a real browser (`getAnimations()`, measure `getBoundingClientRect()` over time).
- `<path ... fill-opacity=.45/>` unquoted in HTML swallows the slash → the next element nests inside and vanishes.
- Large screenshots occasionally exit with code 2 — retry.
- Python 3.10 f-strings can't contain backslashes — build the substring first.
- Headless Chrome won't make a window narrower than ~500 px: `--window-size=390,…` silently lays the page
  out at 500 and crops the screenshot, so a mobile layout looks cut off on the right. Load the page in a
  390 px wide `<iframe>` inside a wider window and crop the screenshot instead.
- `--print-to-pdf` can spill one pixel of overflow onto a blank second page. Set `html,body{overflow:hidden}`
  with exact page size, and check the page count; if it still happens keep page 1 only.
- A Chrome profile directory may still be locked when the process exits: deleting it at once fails with
  `ENOTEMPTY`. Wait half a second and ignore that error.
- Text in an SVG you rasterize (librsvg / sharp) falls back to a default font when the font isn't installed
  on that machine — share cards come out in Helvetica. Outline the text to paths before rasterizing.

## Image pipeline (sharp)
- In one sharp pipeline `resize()` runs before `composite()` whatever order you write them, so the overlay
  is the wrong size ("Image to composite must have same dimensions or smaller"). Composite to a buffer first, then resize.
- A generated SVG path with a single `NaN` coordinate (e.g. `Math.pow(negative, 1.4)`) makes the whole
  path vanish without an error. Clamp inputs; a texture file of a few KB is the tell.

## Design judgment
- Small shapes in a pattern lose identity (a short door reads as ▶).
- A signature angle applied at full width becomes huge; apply it to corners and edges.
- Don't let the logo's signature detail spread to every character — keep it on the brand name.
- Never invent facts in deliverables (a product description you guessed; a combined slogan the client never wrote).
  Leave blanks and ask.
- When a client document conflicts with an earlier decision (e.g. two slogan variants), flag it; don't silently pick.

## Verifying PDFs with pypdf
- Illustrator / merged PDFs put artwork in nested **Form XObjects**; reading only the page stream finds
  no colors and a checker silently passes. Recurse into `/XObject` resources.
- `page.get_contents()` returns a `ContentStream` that can be **falsy** — test `is not None`, not truthiness.
- A checker that finds *nothing* must fail, not pass.

## Variable fonts
- When outlining text from a variable font, take each glyph's advance from the instanced glyph set (`glyphSet[g].width`), not from `hmtx`. `hmtx` holds the default master's widths, so text set at another weight comes out too loose or too tight.

## CJK wordmarks
- Customize stroke *endings* (cuts, angles), never stroke *structure*. Removing a stroke or swapping a component for a graphic turns the glyph into a misspelling that native readers spot instantly. Put brand graphics next to the characters instead.
- Print rich black as C60 M40 Y40 K100 (240%). A straight ICC conversion of near-black lands around 350% total ink, which is over most printers' 300% limit.

## Delivery
- Gmail caps a message at 25 MB *after* base64 (+~37%). Keep raw attachments ≤ ~18 MB.
- macOS `ditto` zips add `__MACOSX` junk; Python `zipfile` writes UTF-8 names that Windows reads correctly.
- Print `www.` only if it resolves.

## Image models
- Image models silently rewrite small text (script conversion, changed characters). Proof every word of any generated image that contains text, and never use one as the final artwork.

## Model-as-judge reviews
- A vision judge misreads text, then argues from the misreading (a headline word that was never there; one wrong hex digit). Check every claim against the source file before acting on it.
- A judge that never received the image still returns confident scores. Run a sight test the first time you use a model or attachment method.
- A command-line agent used as judge may go off and search the web about the prompt instead of looking at the image. Forbid tools in the prompt, disable them in the call, and fail the run if any tool was called.
- Scores are noisy and compressed: the same image moved 0.5, a badly broken layout lost under 1 point. Compare dimensions across two runs, not single totals.
- Vision tools silently downscale (about 1 MP in one agent CLI). Send boards separately with zoom tiles and the source copy text; a stitched long page is the worst case for small type.
- If a judge gets a file-reading tool, check from the tool-call log that it read every attachment, and discard the run if it did not.

- At small sizes anti-aliasing makes a black mark look tinted, and a model reports "two color versions".
  Read the fill value in the source.
- "There is a corner in this curve" / "this is continuous": measure the tangent angle on both sides of the
  joint. A change in curvature is not a corner.
- A video-capable model may see only 1 frame per second; it cannot judge stutter or a flaw that lasts 0.2 s.

## Presentation boards and mockups
- Headless Chrome **silently substitutes fonts** that are not installed: a type-specimen board can name one family and render another, and it can survive several rounds of review. Embed a subset of the real font files (fontTools `subset` → base64 `@font-face`) and look for a family-specific shape in the render.
- Figures in some display serifs default to old-style numerals. Turn on `lnum` for phone numbers, addresses and color codes (HarfBuzz feature when outlining, `font-variant-numeric` in SVG).
- Never let an image model redraw your artwork inside a mockup; it quietly changes letterforms. Generate a **blank** scene, then warp the real vector artwork onto each surface in code: snap corners to image edges, multiply by the photo's own luminance, add its paper grain back, treat one-color printing as ink multiply. Keep the artwork's aspect (pad or crop, never stretch) and look at every edge close up.
- Headless Chrome screenshots have a white background unless told otherwise: derive ink coverage from darkness, not from alpha.
- A fact the client gives you for the story may be confidential. Confirm it can be published **before** it goes on a board, and before the board goes to any external model. What was sent cannot be taken back.
- Rounded plates over a repeat pattern chop motifs in half. Remove every motif that touches the plate (plus a margin) instead of covering it.
- Auto-traced AI patterns can hide tiny wobbly shapes that read as `@` or `©` once repeated. Zoom into the smallest motif and redraw it geometrically.
- Faint inner outlines in AI reference art quantize into **broken** lines (dashes, spurs, slivers). Deleting thin pieces by width leaves stubs, because the line's width varies. Define it by neighborhood instead: redraw one continuous hairline along every boundary between the two colors. Check first that the trace script reproduces the shipped files byte for byte, so rerunning it cannot overwrite hand edits.
- A type specimen that sets the brand name in the base font shows the **uncustomized** letterforms next to the custom wordmark. Use neutral specimen characters.

## Logo motion
- To "write" a filled mark, **split it into strokes first**: each stroke is a ribbon whose two edges are the mark's own outline segments, extended through a crossing by a short curve along the incoming tangent. Reveal along the ribbon with a straight cross-section as the tip. Do **not** sweep a brush along the skeleton or cut a crossing with a straight line: the root of the other stroke leaks early and the cut looks jagged (a client spotted it by pausing on a phone).
- Compute the shape-to-pixel transform from the lockup's own placement numbers. Measuring the rendered bounding box is about 1 px off, which matters where two edges graze.
- Any pixel no ribbon covers must be given an explicit time. A "nearest neighbor" fill can light a hairline sliver early, which shows as a bump on an otherwise smooth edge. If changing the curve does not move a bump, look at the time map.
- Check **every** writing frame, not samples: `scripts/check_reveal.py` flags frames that have any edge besides the tip. Then zoom into the flagged ones, in the encoded video. Do not wave off a transient flaw as "only in motion".
- Render the final frame from the official lockup split into layers, then diff the last video frame against a one-shot render.
- Measure smoothness: per-frame ink added (reveals) or per-frame displacement and change of speed (moves). Vision models may sample video at 1 fps and cannot judge stutter.
- Check frame 0 as a still: art that is clipped on one side while the others have margin looks like a mistake.
- Some desktop mail clients show only the first frame of a GIF. Do not offer a draw-on animation (blank first frame) as an email signature.

## WebGL scenes
- `toDataURL()` after a render returns a blank image unless the renderer was created with
  `preserveDrawingBuffer: true`. Turn it on for the film only; it costs performance on the live page.
- SVG y points down, WebGL y points up. Flip the shape group (`scale.y = -1`) or every mark comes out upside down.
- Paths drawn later in the SVG must sit a hair in front (a tiny z step), otherwise they z-fight with the paths
  behind them as soon as the camera turns.
- Lit materials and tone mapping shift colours away from the spec. Use unlit materials, `NoToneMapping` and sRGB output, then colour-pick the render.
- A loop only closes if every period (drift, sway, camera) divides the duration. One 7 s sway in a 10 s loop jumps at the seam.
- Slice reveal: give the bands a tiny overlap or seams show once aligned, and keep the camera's end point
  fixed. Moving the camera back for narrow screens breaks the alignment; widen the field of view instead.
- A loop film stops one frame short of the duration (that frame is frame 0 again); a one-shot includes its last frame.
- A GIF of a pattern-heavy loop (many small coloured shapes moving at once) is huge: one 10 s loop came out
  at 21 MB with a full dithered palette. Flat brand colours need no dither: 15 fps, ~1000 px and 96 colours gave 7 MB with no visible loss.

## Publishing the case study
- Real addresses can be printed on mockups through code paths nobody looks at (per-person overrides that replace name and phone but keep the address). Build portfolio assets from a **public variant** behind a switch, keep client files unchanged (compare bytes), and have mockups read only the public folder. Outlined text cannot be searched afterwards, so log every string passed to the outliner and scan that list.
- Updating a portfolio project: replace images in place (each module's "replace" action) instead of deleting
  and re-uploading, which resets order, captions and stats. Editors often hide file inputs; find the
  input element the replace button opens rather than clicking at coordinates.

## Exploded isometric drawings (anatomy)

- **`sideMatrix(at2d, z, P, face)` takes a 2D point and a separate z.** Passing `[x, y, z]` with `z = 0` silently
  puts every face label on the bottom edge.
- **Marks floating in air read as noise.** A step number must sit on a face of the part it names. On a
  thin part (a lid), print it on the top face.
- **Flaps hidden under other flaps disappear.** In an exploded lid, offset the minor flaps so they stick out
  symmetrically past the major flaps. Otherwise viewers see one plate.
- **Short free lines fail the line-end check** (barcode bars, ticks). Give them the real backing they have
  in life (a printed white patch), or mark them free only if they truly end in air.
- **Desktop-sized face text is unreadable on phones.** Wrap it in a class hidden under `max-width: 520px`.
  Enlarge the numbered circles instead of shrinking the drawing.

## AI-generated blank business cards are the wrong shape

Image models draw "blank business cards" at roughly 1.5:1, whatever ratio the prompt asks for. Real cards are 1.75:1 (3.5 x 2 in) or 1.67:1 (90 x 54 mm). Warping the artwork into the AI card squashes the logo by 10-15%, and model reviewers do not catch it. Generate an empty surface instead and composite the cards top-down at the exact ratio (board edge + layered soft shadows). Check: measure the card quad in the final image and compare it with the print size.

## Behance publish form limits

Title: 55 characters. Description: 1000 characters, cut silently at the limit (the AI-disclosure line usually sits at the end and is the first to go). Tags: 10. Categories: 3. Check field lengths in the page before pressing Publish. The auto cover crops the first module and the title overlay covers its bottom third; pick a cover whose subject sits in the upper two thirds.

## Replacing an image on a published Behance project

- The editor lives at `behance.net/portfolio/editor?project_id=<id>`; `/gallery/<id>/.../modules/edit` is a 404.
- Each image's pencil menu has **Replace Image**, which creates a file input on click and opens the native picker. To upload by script, patch `HTMLInputElement.prototype.click` (and `showPicker`) so a `type=file` input is appended to the page instead of opened, then fill that input.
- Every module's menu exists in the DOM at once. Pick the right **Replace Image** by walking up from the button to the module that contains the target `<img>`; screen position is not reliable and a wrong pick silently replaces another board.
- A replaced image keeps its place and caption. After **Update Project**, check the live page: same module count, and the old file names gone.
- In a two-card flat-lay, put the front on top. A back card laid over the front can hide the QR code or contact lines.
