# Chatbot: what Claude would receive, and whether the cheapest model is enough

23 December 2026. A plan only: nothing is built and no question has been sent to a model.

## Short answer

Yes, the cheapest model (Claude Haiku 5.5) should be enough, because its job is small: read the question, pick one ability from a list and fill in the blanks. It never sees or writes a statistic. Your own code still looks up every number and words the answer.

That is a judgement from reading the questions and Anthropic's description of the model ("classification, extraction, and routing"). It needs the test in the last section before you rely on it.

## What the model would be sent

| Part | Contents | Approx. tokens | Changes per question? |
| --- | --- | --- | --- |
| 1. Instructions | "Choose one ability and its parameters. Never answer the question or state a number. Choose `none` if nothing fits, `clarify` if a detail is missing." | 300 | No, cached |
| 2. Ability list | About 40 entries: id, one-line description, parameters, 2 example questions | 3,000 | No, cached |
| 3. Club vocabulary | Team names and nicknames ("3s" = 3rd XI), season formats, positions, stat nicknames ("MoMs", "apps") | 400 | No, cached |
| 4. Context | Selected player, current season, previous question's ability and parameters | 80 | Yes |
| 5. Question | The user's text, cut at 500 characters | 30 | Yes |

The reply is fixed-format JSON, enforced by the API's structured outputs:

```json
{ "ability": "player_stat",
  "params": { "player": "me", "stat": "goals", "team": "3rd XI", "season": null, "venue": null },
  "clarify": null }
```

### Example

Question: "How many goals have I got for the 3s?", with a player selected.

1. The model returns the JSON above. It says `me`; it is not told who that is.
2. The server swaps `me` for the selected player and checks every value against the real lists.
3. The same function the Stats page uses returns the number.
4. An answer template words it.

### What is left out

- All statistics, results and the player list. If a question names someone, the model copies the name as typed and the server matches it to a real player.
- The selected player's name, IP address, device and session id.
- Database details. The model cannot write or run a query.

A question can still contain a name the user typed. The privacy text needs a line saying questions may be processed by Anthropic.

## Can the cheapest model handle the real questions?

I collected 77 distinct questions from the chatbot tests and example prompts. I have not read the live unanswered-questions log, which would show the harder ones.

| Type | Example | Share | Expected difficulty for Haiku |
| --- | --- | --- | --- |
| One stat, with or without a filter | "How many goals did X score in 21/22?" | Most | Easy: the vocabulary list covers it |
| Averages and percentages | "What % of games has X won?" | Some | Easy |
| Favourites and bests | "What was X's most prolific season?" | Few | Easy |
| Rankings and comparisons | "Who has more goals, X or Y?" | Few | Easy to moderate: two players |
| Follow-ups | "What about assists?" | Few | Moderate: works only because part 4 is sent |
| Vague or unknown | "How many goals?" / "InvalidPlayer" | Few | Moderate: must ask or decline, not guess |

Likely weak spots, and the guard for each:

| Risk | Guard |
| --- | --- |
| Picks a similar ability (goals per game or minutes per goal) | Clear descriptions, plus a test question for each similar pair |
| Guesses when it should ask | `clarify` and `none` are explicit choices, both tested |
| Several conditions at once ("away league goals for the 3s since 2020") | One parameter per filter; the server rejects impossible values |
| "Who is best?" type opinions | Mapped to a named ranking, or declined |
| Hidden instructions in a question | The reply can only be a listed ability with checked parameters |

## Cost and speed

Per 1,000 questions sent to the model, assuming 3,700 cached input, 110 fresh input and 300 output tokens each. Thinking counts as output, so 300 is the least certain figure.

| Model | Cached input | Fresh input | Output | Total |
| --- | --- | --- | --- | --- |
| Haiku 5.5 | $0.04 | $0.01 | $0.15 | **about $0.20** |
| Opus 5.6 | $0.74 | $0.44 | $6.00 | about $7 |

If the cache is always cold, which is likely on quiet days, Haiku is nearer $0.55. Either way it is pennies a month at club scale, so accuracy should decide the model, not price.

Set effort to `low`, allow 3 seconds, then fall back to the current chatbot. A repeated question is answered from a cache without calling the model.

## Limits to build in

- A daily spending cap. When it is reached, the current chatbot answers.
- The existing limit of 20 questions a minute per visitor.
- An on/off setting, so it can be stopped without a release.
- The key stays on the server and is never in the browser.

## Test before choosing

1. Write the expected ability and parameters for 150 questions: the 77 above, the unanswered log, and deliberately awkward ones.
2. Run them through Haiku at `low` and `medium` effort, and Opus as a reference. This costs well under $5.
3. Pass marks for Haiku: at least 95% right overall, at least 90% on follow-ups and vague questions, and a typical reply under 1.5 seconds.
4. If it misses, improve the descriptions first. Move up a model only if that fails.

**Needed from you:** an Anthropic API key with a small spending limit, and permission to read the unanswered-questions log.
