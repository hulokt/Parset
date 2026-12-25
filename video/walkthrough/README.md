# Product walkthrough

Separate from the 26 tutorials in `../tutorials`: nothing here changes them. Narration is Orpheus TTS, the Tara preset.

## The product demo (current)

`tour/` makes `deliverables-tour/`. The approved script is `tour/narration.mjs`. From the repository root, then from this folder:

    npx vite build -c video/walkthrough/tour/vite.config.mjs --outDir video/walkthrough/work/tour/app --emptyOutDir   # app with original sample questions
    node tour/narration.mjs                                            # writes tour/narration.json
    ~/parset-orpheus/.venv/Scripts/python.exe tour/narrate.py          # Tara; cached per clip
    node tour/pdf.mjs                                                  # picture of the sample score report
    node tour/record.mjs                                               # records changed scenes; QUICK=1 only checks the steps
    ~/parset-orpheus/.venv/Scripts/python.exe tour/assemble.py         # renders changed scenes and writes deliverables-tour/

`node tour/look.mjs name.jpg 2 bank drills` makes a contact sheet of recorded scenes in `work/tour/`. Record few scenes at once: a busy machine stretches them.
Staged: accounts, history, scores, questions, the score report, the coaching text and the video card. Google Calendar is shown only up to its connect dialog.

## The first walkthrough (rejected, kept)

From the repository root, then from this folder:

    npx vite build -c video/walkthrough/product/vite.config.mjs --outDir video/walkthrough/work/app --emptyOutDir   # app with synthetic questions
    node product/pdf.mjs                                                  # picture of the sample score report
    ~/parset-orpheus/.venv/Scripts/python.exe product/narrate_tara.py     # reads product/narration.json; cached per paragraph
    node product/record.mjs                                               # records product/scenes.mjs; QUICK=1 only checks the steps
    ~/parset-orpheus/.venv/Scripts/python.exe product/assemble.py         # renders, mixes and writes deliverables/

`product/demo.mjs` is the demonstration student (made-up records in a throwaway in-memory database). `product/screen.mjs` sets the
1920×1080, scale 1, dark recording window. Keep `work/`: it holds the recordings, every narration take and the rendered scenes.

What is staged: questions, accounts, history and scores; the coaching report text; Google Calendar entries; the shared screen in the call.

## Narrator auditions

Narrator: Chatterbox Turbo (MIT), cloned from `narrator/reference.wav`, installed outside the project in `~/parset-chatterbox`.
The model adds Resemble's inaudible Perth watermark to everything it generates.

    uv venv ~/parset-chatterbox/.venv --python 3.11
    uv pip install -p ~/parset-chatterbox/.venv chatterbox-tts faster-whisper soundfile librosa 'setuptools<81'
    uv pip install -p ~/parset-chatterbox/.venv torch==2.6.0 torchaudio==2.6.0 --index-url https://download.pytorch.org/whl/cu124 --reinstall-package torch --reinstall-package torchaudio

    ~/parset-chatterbox/.venv/Scripts/python.exe audition.py

`auditions/auditions.json` records the model revision, reference, settings, seeds and checks. `cache/` holds every generated take; keep it.

## Qwen3-TTS 

The Chatterbox auditions were rejected as not human enough. `audition_qwen.py` uses the Qwen3-TTS install the tutorials already use (`~/parset-voice`), offline and unchanged:

    ~/parset-voice/.venv/Scripts/python.exe audition_qwen.py

Results and settings are in `auditions-qwen/`, references in `narrator/qwen/`, every take in `cache/qwen/`.

## Orpheus TTS 

The Qwen3 auditions were rejected for synthetic vocal texture. `audition_orpheus.py` uses Orpheus's preset voices, installed in `~/parset-orpheus`:

    uv venv ~/parset-orpheus/.venv --python 3.11
    uv pip install -p ~/parset-orpheus/.venv torch==2.6.0 --index-url https://download.pytorch.org/whl/cu124
    uv pip install -p ~/parset-orpheus/.venv 'transformers>=4.51,<5' accelerate snac soundfile faster-whisper librosa

Download `unsloth/orpheus-3b-0.1-ft` and `hubertsiuzdak/snac_24khz` once with `HF_HOME=~/parset-orpheus/models` (use `max_workers=1` on Windows).
Results are in `auditions-orpheus/`.
