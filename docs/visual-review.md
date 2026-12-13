# Phase 3 visual review

I compared Chromium captures at 1440 × 815 with the five supplied desktop images. Browser scaling and installed fonts differ. The comparison is visual, with no claim of pixel identity. Narrow screens were checked at 375 and 768 CSS pixels.

| Reference | Implementation and differences |
|---|---|
| Workspace list | Rounded pale surfaces, left rail, plum create action and segmented list and grid controls. Real form and submission totals occupy the two summary areas. The product has no billing banner, upgrade buttons, AI prompt or contacts tool. The selector sorts by last update, name or responses. |
| Add form elements | A searchable white dialog over a muted backdrop uses pastel categories and grouped controls. The picker is shorter because it contains the eight supported types and two screens. There are no import or AI tabs. |
| Complete builder | A three-column layout keeps Pages, Endings, canvas and answer settings distinct. Corrected the foreground on Add content to white. The example contact group becomes individually numbered questions from the assignment. The header shows save status. Publishing, sharing and result controls arrive with their features. |
| Email question | The canvas uses an editable heading, italic optional description and underlined email sample. The placeholder leaves out unsupported recall syntax. The panel exposes required and length settings. |
| Design gallery | A floating two-column gallery includes six selectable palettes. Custom theme edits the three colours and font. The gallery uses plain swatches and system fonts, with no copied illustrations, premium badges or paid assets. |

The grid, create and delete dialogs, action menus, multiple-choice editing and custom theme panel use the closest supplied styling as requested. At narrow widths both side rails move to dialogs and the avatar is hidden to avoid clipping. The width control changes the canvas size. This is an editor, not the public respondent player. Phone keyboard behaviour and final accessibility review remain for later phases.

## Phase 4

The supplied images show the workspace and editor. With approval, the following screens extend those references. Exact motion timing, phone behaviour and public screen spacing cannot be measured from the supplied stills.

| Screen | Comparison and adjustments |
|---|---|
| Builder and preview | Used the existing toolbar and rounded modal backdrop. Preview adds desktop and phone widths, a restart control and an explicit no-save message. The builder keeps editable fields outside preview. |
| Share | Carried over the pale workspace background, white card, small pastel tile and plum action. A single link and version status replace the workspace list. |
| Welcome and completion | Kept the canvas typography and generous margins. Centred the title, primary action and completion mark. |
| Questions and validation | Kept underlined inputs and left-aligned prompts. Added the progress line, number and arrow, inline alert and navigation pair. At 375px the ordinal moves above the prompt. Balanced headings and joined the required marker to the preceding word after it wrapped alone. |
| Choices, rating and dropdown | Used lightly tinted selectable buttons, stars and a scrollable search list. Kept the short highlight and 320 ms vertical transition, with movement disabled under reduced motion. |
| Closed | Used the same typography and a short explanation with a retry action. No draft or previous answers are shown. |

Reviewed Chromium captures at 375, 768 and 1440 pixels. Also tested touch emulation at 375 by 355 for limited space. A hardware phone test with the system keyboard remains outstanding.

## Phase 5

Reviewed Chromium captures at 1440, 768 and 375 CSS pixels. The table scrolls within its own region. The measured document width matched the viewport across all 24 screen checks.

| Reference | Comparison and changes |
|---|---|
| Responses | Moved the form name from a large heading into the breadcrumb. Replaced the segmented switch with underlined tabs. Matched the inset grey background, white grid, small type icons, two-line date and time, completed badges and selectable first question. Kept the supplied Create label and pagination requirement. Replaced generic filters with working time and version selectors. Search covers text and email. |
| Workspace | The count opens Results in both layouts. The three-dot menu also has Results. Existing status and update columns remain. No subscription banner or simulated completion metric. |
| Share | Centred the heading above a white card and put Copy link to the left of the URL on desktop. The mobile layout stacks the field and button. Added the shared navigation and retained live status, version and closure controls. |
| Summary and individual response | Extended the table reference as approved. Cards use the same icons, dividers and neutral surfaces. The modal shows original answers, line breaks and skipped items. One column replaces paired cards on smaller screens. |
| Empty state | The same tabs remain visible. Zero submissions lead to Share. Zero filtered matches lead to Clear filters. |

The reference includes commercial controls and tools outside this phase. The interface omits billing, spam classification, AI insights, artificial response generation, workflow tools, embed options and bulk actions. Export and completion tracking remain deferred until all core checks pass. No proprietary images, fonts or account information were copied.

## Phase 6

Reviewed Chromium captures at 375, 768 and 1440 pixels against the supplied desktop references. For screens without a direct reference, I extended the closest supplied layout. The original Phase 6 build used Formora branding. The revised build uses Typeform branding and omits subscription, AI and unrelated navigation controls.

| Screen | Comparison and changes |
| --- | --- |
| Workspace list | Kept the pale panels, compact rows and dark create button. Real totals replace the plan banner. The compact layout moves search above the list. Response links include their visible counts in their accessible names. |
| Grid and actions | Cards use the list colours and give titles room to wrap. Menus support arrow keys. Creation focuses the name field and closing a dialog restores focus. |
| Builder | Matched the side panels, numbered icons and central canvas. Pages and Settings open separately at smaller widths. The answer hint is darker for readability. |
| Add content | Kept the searchable picker with coloured icons. It lists the supported elements and adapts to narrow screens. |
| Design | Kept gallery swatches and added a custom palette check. Improve contrast preserves the background and adjusts only failing foreground colours. Creators may retain their own colours. |
| Preview and public form | Extended the canvas typography and spacing to welcome, questions, inline errors and thanks. Focus outlines remain visible. Reduced motion removes the slide. Escape cancels dropdown search without losing the prior selection. |
| Share | Kept the centred link card and dark copy action. Publication status and the public link replace promotional and embed cards. |
| Results | Retained the underlined tab, type icons, response times and completion badges. The table scrolls within its panel. Row actions include the first answer in their accessible names. |
| Summary and detail | Extended the table styling to summary cards and a scrollable response dialog. Both use the same typography and question labels. |

All 76 captured states fit the page width. Intentional table scrolling remains. Axe reported zero violations in 28 scanned states. The separate touch test used a 375 by 340 pixel viewport to simulate reduced space. These checks do not certify accessibility. Physical phone keyboards, screen readers, Firefox and Safari remain unverified.
