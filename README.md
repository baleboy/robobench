# Robobench

An informal benchmark that gives different AI models the same creative coding task and compares the results.

The task: build one playable section of **Vyber 5**, a JRPG inspired by the Japanese giant robot anime of the late 70s and early 80s ("Persona 5 with giant robots"). The section runs from the launch sequence (chute, jet, docking with the robot's head) to the turn-based fight, and should take about 5 minutes to play. Each model works alone, with no questions allowed, and is asked to hold a very high bar for visual quality and fidelity to the original shows. The full prompt is in [PROMPT.md](PROMPT.md).

## Results

Models ran at high effort unless noted. Opus 5.6 was also run at medium and xhigh effort. Scores are out of 10.

| Model | Anime look | Launch | Combat | Story beats | Good run | Overall | Cost | Time |
|---|---|---|---|---|---|---|---|---|
| [Opus 5.6 high](opus56-high/game) | 9.5 | 9 | 7.5 | 9.5 | ~4:05 | **9** | $19.34 | 47m 55s |
| [Opus 5.6 xhigh](opus56-xhigh/game) | 9 | 9 | 8 | 9 | ~3:40 | **8.8** | $19.24 | 54m 34s |
| [Opus 5.5](opus55-high/game) | 8.5 | 9 | 8.5 | 8.5 | ~4:10 | **8.7** | $10.90 | 32m 29s |
| [Opus 5.6 medium](opus56-medium/game) | 9 | 9 | 8 | 9 | ~4:15 | **8.7** | $11.49 | 34m 7s |
| [Sonnet 5.6](sonnet56-high/game) | 8 | 8.5 | 8.5 | 8.5 | ~4:00 | **8.3** | $7.50 | 33m 8s |
| [Fable 5.2](fable52-high/game) | 6.5 | 8 | 8 | 7.5 | ~4:20 | **7.2** | $40.82 | 1h 18m 4s |
| [Astra 6.3](astra-high/game) | 8 | 6 | 7.5 | 6.5 | ~4:15 | **7.0** | ~$4.83 | 15m 49s |
| [Gemini Neon 4](gemini-4-neon-high/game) | 5.5 | 5.5 | 5.5 | 4.5 | ~1:30 | **5.3** | ~$3.25–3.95 (disputed) | 20m 20s |
| [Gemini Carbon 4](carbon-high/game) | 4 | 6 | 4 | 5 | ~2:00 | **4.5** | ~$5.67 (disputed) | 38m 28s |

- **Good run** is the length of a successful playthrough by a scripted player. A person will usually take longer.
- **Cost** is an estimate reported by each tool. The two Gemini figures are probably too low: they total about $9–10, but Google AI spending over the two days around the runs was about €30. How much of that came from these runs has not been confirmed.
- **Time** is not measured the same way everywhere: total API duration for the Claude models, build and playtest time for Gemini Carbon 4, session time for Astra 6.3, and the time as reported for Gemini Neon 4.
- Differences of a few tenths are within the noise of a subjective score from one run per model.

## Performance

Measured on an M2 Pro in headless Chrome at 1920×970 with Retina (2x) scaling.

- **Astra 6.3** is slow during its launch: about 15 fps in the chute and 11 fps during ignition. The jet flight runs normally. Its launch and overall scores reflect this.
- **Gemini Carbon 4** held 55–60 fps, with some dropped frames during attack animations. It felt slow when played by hand, which these tests did not reproduce. It renders at full Retina resolution with no quality fallback, and goes into slow motion below 20 fps.
- **All the others** had headroom above 60 fps in the parts measured. The Opus 5.6 high battle was not measured at this size, and only the start of the Opus 5.6 medium battle was.

## How the games were judged

Opus 5.6 did the scoring, **including of its own three entries**, so treat the ranking with caution. It played each game in Chrome with scripted players, once well and once badly, and reviewed screenshots of the runs. The scores are its subjective judgement. It could not listen to the audio, so music and voice acting quality are not scored.

## Play the games

Play them all in your browser at <https://baleboy.github.io/robobench/>. The games contain flashing lights and have sound.

To run them locally instead: each game is in its own `<model>-<effort>/game` folder. For example:

```sh
cd opus56-high/game
python3 -m http.server
```

Then open <http://localhost:8000> in Chrome. If the wrong game appears when you switch, hard-refresh with Cmd+Shift+R or use a different port.
