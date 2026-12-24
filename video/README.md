# Parset tutorial videos

This folder records, narrates and renders the videos on the Tutorials page. It has its own dependencies, and nothing in it is part of the website's build.

Each tutorial is one entry in `tutorials/`. The script opens the real app in Chrome with a test database and invented students, moves the pointer, and waits for the narrator's words. Nothing connects to the live site or to real accounts, and there are no API keys.

## Setup

You need Google Chrome. Run `npm install` once in the project folder and once in `video/`. 

The narrator is Qwen3-TTS (preset voice "Aiden"). It runs on this computer on an NVIDIA graphics card, and is installed once outside the project, in `~/parset-voice` (or wherever `PARSET_VOICE` points), because it is about 18 GB with its Python packages:

```
uv venv ~/parset-voice/.venv --python 3.12
uv pip install -p ~/parset-voice/.venv torch --index-url https://download.pytorch.org/whl/cu126
uv pip install -p ~/parset-voice/.venv qwen-tts faster-whisper librosa soundfile
```

The models download themselves into `~/parset-voice/models` the first time. On a laptop, the graphics card has to be switched on (not in an "Eco" or battery-saving GPU mode). `NARRATE_CPU=1` reads on the processor instead, which takes many times longer.

`scripts/narrate.py` reads each line, has a speech recognizer (Whisper) listen to it, and reads it again if a word is wrong or the pace is odd. A line marked `LOOK` when it prints is worth listening to. Finished lines are kept in `work/voice/`, so only changed lines are read again.

## Commands

Run these in `video/`.

| Command | What it does |
| --- | --- |
| `npm run app` | Builds the app that gets recorded. Run it after every change to the interface. |
| `npm run list` | Shows all tutorials, their length and their size. |
| `npm run make -- calls friends` | Records and renders these tutorials. Without names it makes all of them, which takes about 50 minutes. |
| `npm run record -- calls` | Only records. |
| `npm run preview -- calls` | Opens a recording in Remotion Studio. |
| `npm run render -- calls` | Only renders. Add `--captions` for a copy in `work/` with the captions in the picture. |
| `npm run posters` | Takes the thumbnails again from the finished videos, without rendering. |
| `npm run look -- calls 2.5` | Saves one picture with a frame every 2.5 seconds, for a quick check. |

Add `--stage` to `make` or `render` to put everything in `work/staged/` and leave the published videos alone until they have been checked.

Rendering writes `public/tutorials/<id>.mp4`, `.vtt` and `.jpg`, plus the entry in `src/features/tutorials/library.js` and `transcripts.js`. The website reads those two files, so a new tutorial shows up without other changes.

## Adding or changing a tutorial

1. Edit or add an entry in `tutorials/`. A beat has the sentence (`say`) and what happens while it is spoken (`do`).
2. Check the steps without waiting for the narrator: `QUICK=1 node scripts/record.mjs <id>`. It saves a picture after every beat in `work/<id>/`. If a step fails, `stopped-0.png` shows where.
3. Choose the thumbnail with `poster`: the line it is taken from, how far into that line, and the part of the picture to show. Pick a moment that shows the feature itself.
4. Run `npm run make -- <id>`.

The order of the files, and of the entries inside them, is the order of the tutorials everywhere: the library, Previous and Up next.

Inside `do`, the most useful tools are `click`, `move`, `type`, `choose`, `scroll`, `look` (camera), `word` (wait for a spoken word) and `cut` (leave something out of the video). They are in `scripts/lib/stage.mjs`. The invented students and their history are in `scripts/lib/world.mjs`.

Write the narration the way it should be read on screen. The few words the voice would get wrong (Parset, SAT, ID) are respelled for it in `scripts/lib/voice.mjs`.

## Licenses

Remotion is free for individuals and for companies with up to three employees. Larger companies need a license: https://remotion.dev/license. Qwen3-TTS is Apache 2.0, and Whisper is MIT.
