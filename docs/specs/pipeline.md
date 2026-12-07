# Pipeline

Part of the Accountable spec. The index is in `docs/spec.md`.

## Pipeline and stages

There are six stages, in this order and with these default probabilities of close:

| Stage | Default probability | Colour | Open |
| --- | --- | --- | --- |
| New | 10% | Cerulean `#118AB2` | Yes |
| Qualified | 25% | Sea Green `#06D6A0` | Yes |
| Proposal | 50% | Marigold `#FFC145` | Yes |
| Negotiation | 75% | Coral `#F78C6B` | Yes |
| Won | 100% | Midnight `#073B4C` | No |
| Lost | 0% | Raspberry `#EF476F` | No |

The stages are defined once in `shared/stages.json`, which the backend and the frontend both read.

### Changing a deal's stage

Every stage change, from the board, the deal form or the API, follows the same rules:

- The deal takes the new stage's default probability. A probability typed in by hand is kept until the stage changes.
- Moving to Won or Lost sets the actual close date to today, unless one is already set.
- Moving out of Won or Lost clears the actual close date and resets the probability to the new stage's default. The expected close date is kept.
- A `stage_change` entry is written to the deal's timeline.

### Expected revenue

Expected revenue is the deal's value times its probability of close, rounded to the cent.

### Late deals

A deal is late when it is open (New to Negotiation) and its expected close date is before today. Late deals are marked in tables and on pipeline cards with a Raspberry "Late" tag. Won and Lost deals are never late.

### Pipeline board

The Pipeline page shows the six stages as columns, in order.

- Each column header shows its stage, the number of deals, the total value of its deals and its expected revenue. Won and Lost show their total value, and the line "Expected revenue not counted".
- The board header shows the open pipeline: the total value, the expected revenue and the number of open deals. Only the open stages are counted.
- Each card shows the deal name, organization, value, probability and expected close date. Late cards carry the Late tag.
- A card can be dragged to another column, or within its own column to change its place. It can be dropped anywhere in a column and stays where it was dropped, including after a refresh. Dropping it in a column moves it to that stage.
- Each card also has a stage menu, shown on hover or focus, for moving it without dragging.
- A failed move puts the card back where it was and shows a message.
- Each column has an "Add deal" button. The new deal starts in that column's stage, with that stage's default probability.
- Totals and expected revenue change as soon as a card moves.

Reordering within a column does not change the stage or the probability.

### Pipeline

Described under Pipeline and stages.

