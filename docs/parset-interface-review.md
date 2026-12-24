# Parset interface review · December 2026

The comparison uses the supplied screenshots and local Chrome renders. The observations below are a design assessment. No student usability study or conversion experiment has been run.

## What the references do well

The strongest dashboard example groups a question, its visual answer, and its units together. The travel and architectural heroes have one strong subject and enough quiet space for type. The login reference separates a task from an illustration. Some details would work poorly in Parset. A thin gradient gauge makes exact comparisons difficult, small grey labels are hard to read, and a mockup filled with daily activity disguises the challenge of displaying several months without practice.

## Findings and changes

| Surface | Observed problem | Design decision |
| --- | --- | --- |
| Home | The hero copy started on a different alignment from navigation. A sample review carousel exposed editorial content. | Align the photographic composition, explain the practice flow in one sentence, and only publish approved quotes and matching navigation. |
| Login and signup | Two competing introductions and a placeholder testimonial occupied almost half the viewport. First visits showed a large cookie sheet over account actions. | Give the form a predictable left column and the illustration a secondary role. Keep labels, password reveal, Google and recovery actions. Use a compact dismissible notice and allow room to scroll on mobile. |
| History | A separate date column consumed width on every row. Session score was labeled accuracy, misleading when answers were skipped. | Group rows under a date with a count. Reserve aligned columns for score or progress, time and action. |
| Results | Repeated outcome labels, repeated advice and excessive gaps between passages and explanations made scanning slow. | Keep counts beside the score. Group identical advice with individual question links. Give explanations a distinct reading area and show recorded seconds by question. |
| Analytics | Header and charts had different gutters. A long trend occupied a whole row even with little activity. Two spellings split one Math domain. | Align the page, choose an initial interval based on range, retain real gaps, and pair volume with assigned outcomes. Normalize the domain at the dashboard boundary. Keep percentages separate from volume. |
| Calendar | Every month occupied six weeks, the workspace width was capped and empty days led to a dead end. | Show the required number of weeks, make view selection explicit, and add scheduling directly to empty days. |
| Review and rank | Serif headlines and tracking changed abruptly within the same app. | Match route names and UI heading styles. Keep SAT passage typography distinct. |

## Research applied

- [Apple typography](https://developer.apple.com/design/human-interface-guidelines/typography) and [Linear’s March 2026 refresh](https://linear.app/changelog/2026-03-12-ui-refresh) informed consistent heading levels, less competing decoration and predictable view controls.
- [Carbon chart anatomy](https://v10.carbondesignsystem.com/data-visualization/chart-anatomy/) and [W3C guidance on complex images](https://www.w3.org/WAI/tutorials/images/complex/) informed the axis labels, direct counts, keyboard readouts and text alternatives.
- [Sign-in form guidance](https://web.dev/articles/sign-in-form-best-practices) informed the decision to retain persistent field labels, semantic inputs and password-manager support.
- [Notion Calendar settings](https://www.notion.com/help/notion-calendar-settings) informed the emphasis on date context, view choice and quick returns to today.

Useful follow-up checks with students include finding a missed question from yesterday, explaining why session score and answer accuracy differ, and scheduling practice from a blank date. Measure success, time to the first correct action and incorrect clicks before drawing conclusions about usability.
