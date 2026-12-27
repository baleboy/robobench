# VYBER 5 — Episode 7: The Steel Demon from the Sky

A playable slice of a late-70s giant-robot TV episode: the alarm, the pilot chute,
the jet, the docking, and the fight.

## Run

```bash
cd game
python3 -m http.server
```

Open <http://localhost:8000> in Chrome, wait for loading to finish, and press Enter.
Turn the sound on. No build step and no network access needed.

## Controls

| Where | Keys |
|---|---|
| Menus | ↑ ↓ (or W S, number keys, mouse), Space / Enter |
| Pilot chute | ← → (or A D) to steer and collect fighting-spirit stars |
| Vyber Hawk | Arrows / WASD to fly through the rings, Space to fire |
| Docking | Arrows / WASD to hold the marker on the head |
| Attacks and defence | Press Space as the white ring closes on the gold one |
| Finisher | Mash Space, then time the last cut |
| Any time | M mutes |

A run takes about five minutes.

## Tips

- Spirit collected during the launch fills your 根性 (guts) gauge, and guts make every blow stronger.
- When Dolgar's belly starts to glow, Vyber Thunder breaks the charge.
- Ask the Professor to Analyze, then hit the weak point with V-Blaze.
- Evade can avoid all damage but punishes bad timing. Guard is safe.

## Credits

Voices are synthesised with VOICEVOX. These credits are required by its terms of use:

- VOICEVOX:玄野武宏 (Ren Arashi)
- VOICEVOX:青山龍星 (narrator)
- VOICEVOX:麒ヶ島宗麟 (Professor Mikage)
- VOICEVOX:剣崎雌雄 (Commander Zagrus)

Other assets:

- Instrument samples: FluidR3 GM, CC BY 3.0, via gleitz/midi-js-soundfonts
- three.js, MIT licence (`lib/THREE-LICENSE.txt`)
- Fonts: Dela Gothic One and Zen Kaku Gothic New, SIL OFL (`assets/fonts/`)

Characters, robots, story, art, models, music and sound effects are original to this project.

## Jumping to a scene

For testing, add `?scene=` with `prologue`, `chute`, `cockpit`, `flight`, `dock`, `battle` or `ending`.
