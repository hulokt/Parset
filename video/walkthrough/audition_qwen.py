"""Three Qwen3-TTS auditions, each made a different way. Everything runs on this computer, offline.

    ~/parset-voice/.venv/Scripts/python.exe audition_qwen.py

A  clones the narrator in the original recording (Base model, in-context: reference audio and its transcript).
B  designs a new narrator from a description, saves a casual clip of them, then clones that clip (VoiceDesign, then Base).
C  has VoiceDesign perform the script itself from a delivery direction, with no cloning.
The whole script is read in one pass, so the model places its own pauses and breaths. Every take is kept in cache/qwen.
"""
import difflib, gc, hashlib, json, os, pathlib, re
HOME = pathlib.Path(os.environ.get('PARSET_VOICE') or pathlib.Path.home() / 'parset-voice')
os.environ['HF_HOME'] = str(HOME / 'models')
os.environ['HF_HUB_OFFLINE'] = '1'
import librosa, numpy as np, soundfile as sf, torch
from importlib.metadata import version
from faster_whisper import WhisperModel
from huggingface_hub import snapshot_download
from qwen_tts import Qwen3TTSModel

HERE = pathlib.Path(__file__).parent
NARRATOR, OUT, CACHE = HERE / 'narrator' / 'qwen', HERE / 'auditions-qwen', HERE / 'cache' / 'qwen'
SOURCE, START, END = HERE.parents[1] / 'Parset-Narration-Take-2.mp3', 9.66, 21.42  # silent from 8.3 to 9.7 s
ORIGINAL_TEXT = ("Parset combines that report with the student's practice history and availability, then builds a schedule "
                 "around their exam date. As new results come in, future recommendations change.")
SCRIPT = """Alright, so this is what you'll see when you open Parset.

If you've already taken the SAT, you can upload your score report here. You don't have to go through the whole thing and enter your scores manually.

Parset can actually read those performance bars on the report.

And from there, it'll put together a study plan based on how you've been doing. As you answer more questions, that plan starts to change."""

PERSONA = ("A woman in her late twenties with a General American accent and a warm, slightly low, relaxed voice with a little "
           "breathiness. She sits at her desk, close to a podcast microphone, showing a coworker an app she built. She talks "
           "off the cuff: thinks as she goes, takes soft breaths between thoughts, speeds up over easy phrases, slows down on "
           "what matters, and lets sentences trail off naturally. Unhurried. Never an announcer, never salesy or bubbly.")
# What the designed narrator says to make the clip that B clones. Loose, spoken phrasing so the clone picks up that rhythm.
DESIGN_TEXT = ("Okay, um, so I've got it open on my laptop. Let me just... yeah, there we go. This is pretty much where I start "
               "every time. It's nothing fancy, honestly, but it saves me a lot of clicking around.")
DIRECTION = PERSONA + (" This is a relaxed screen share, not a reading: casual, a bit quieter than presenting, with real pauses "
                       "while the screen catches up, and uneven, natural emphasis.")

SEEDS = (11, 23, 37, 41, 53)
TARGET_WPM = 140
spoken = lambda text: re.sub(r'\bSAT\b', 'S A T', text.replace('Parset', 'Par-set'))


def words(text):
    text = text.lower().replace('’', "'")
    text = re.sub(r'\bpar[ -]set\b', 'parset', text)
    text = re.sub(r'\bs[ .-]?a[ .-]?t\b\.?', 'sat', text)
    text = re.sub(r'\ball right\b', 'alright', text)
    return re.findall(r"[a-z0-9']+", text)


def main():
    for folder in (NARRATOR, OUT, CACHE):
        folder.mkdir(parents=True, exist_ok=True)
    audio, rate = librosa.load(SOURCE, sr=None, mono=True)
    original = NARRATOR / 'original-reference.wav'
    sf.write(original, audio[int(START * rate):int(END * rate)], rate, subtype='PCM_24')
    (NARRATOR / 'original-reference.txt').write_text(ORIGINAL_TEXT)

    listener = WhisperModel('small.en', device='cpu', compute_type='int8', cpu_threads=8)
    loaded = {}

    def model(kind):
        if loaded.get('kind') != kind:
            loaded.clear()
            gc.collect()
            torch.cuda.empty_cache()
            path = snapshot_download(f'Qwen/Qwen3-TTS-12Hz-1.7B-{kind}')
            loaded.update(kind=kind, revision=pathlib.Path(path).name,
                          model=Qwen3TTSModel.from_pretrained(path, device_map='cuda:0', dtype=torch.bfloat16, attn_implementation='sdpa'))
        return loaded['model']

    def take(kind, text, seed, **inputs):
        """One cached generation and its checks."""
        fingerprint = {k: (hashlib.sha256(pathlib.Path(v).read_bytes()).hexdigest() if k == 'ref_audio' else v) for k, v in inputs.items()}
        key = hashlib.sha1(json.dumps([kind, spoken(text), seed, fingerprint], sort_keys=True).encode()).hexdigest()[:16]
        path = CACHE / f'{key}.wav'
        if not path.exists():
            tts = model(kind)
            torch.manual_seed(seed)
            torch.cuda.manual_seed_all(seed)
            make = tts.generate_voice_clone if kind == 'Base' else tts.generate_voice_design
            waves, out_rate = make(text=spoken(text), language='English', max_new_tokens=1200, **inputs)
            sf.write(path, np.asarray(waves[0], dtype=np.float32), out_rate, subtype='FLOAT')
        wave, out_rate = sf.read(path, dtype='float32')
        heard = [w for s in listener.transcribe(librosa.resample(wave, orig_sr=out_rate, target_sr=16000), word_timestamps=True, beam_size=5)[0] for w in s.words]
        said = ''.join(w.word for w in heard).strip()
        expected, got = words(text), words(said)
        differences = [f"{op}: {' '.join(expected[a:b]) or '-'} -> {' '.join(got[c:d]) or '-'}"
                       for op, a, b, c, d in difflib.SequenceMatcher(None, expected, got, autojunk=False).get_opcodes() if op != 'equal']
        seconds = heard[-1].end - heard[0].start
        return {'seed': seed, 'cache': path.name, 'seconds': round(len(wave) / out_rate, 2), 'words_per_minute': round(len(expected) / seconds * 60),
                'longest_gap': round(max(b.start - a.end for a, b in zip(heard, heard[1:])), 2), 'raw_peak': round(float(np.abs(wave).max()), 3),
                'clipped_samples': int((np.abs(wave) >= .999).sum()), 'transcript_differences': differences, 'heard': said}

    def rank(check):
        """Right words and no stalls first, then the pace nearest the target. This says nothing about how human it sounds."""
        return (len(check['transcript_differences']), check['longest_gap'] > 1.6, check['clipped_samples'] > 0, abs(check['words_per_minute'] - TARGET_WPM))

    results = {}
    # A
    takes = [take('Base', SCRIPT, seed, ref_audio=str(original), ref_text=ORIGINAL_TEXT) for seed in SEEDS]
    results['A-cloned-from-your-recording'] = {'method': 'Base model, in-context clone', 'reference': 'narrator/qwen/original-reference.wav',
                                               'reference_text': ORIGINAL_TEXT, 'takes': takes}
    print('A', *takes, sep='\n', flush=True)
    # B and C both need VoiceDesign, so make its takes before switching back to Base
    designs = [take('VoiceDesign', DESIGN_TEXT, seed, instruct=PERSONA) for seed in SEEDS[:3]]
    direct = [take('VoiceDesign', SCRIPT, seed, instruct=DIRECTION) for seed in SEEDS]
    print('designs', *designs, 'C', *direct, sep='\n', flush=True)
    chosen = min(designs, key=lambda c: (len(c['transcript_differences']), c['longest_gap'] > 1.6, abs(c['words_per_minute'] - TARGET_WPM)))
    designed = NARRATOR / 'designed-reference.wav'
    designed.write_bytes((CACHE / chosen['cache']).read_bytes())
    (NARRATOR / 'designed-reference.txt').write_text(DESIGN_TEXT)
    (NARRATOR / 'designed-reference.json').write_text(json.dumps({'instruct': PERSONA, 'text': DESIGN_TEXT, **chosen}, indent=2))
    takes = [take('Base', SCRIPT, seed, ref_audio=str(designed), ref_text=DESIGN_TEXT) for seed in SEEDS]
    results['B-designed-voice-then-cloned'] = {'method': 'VoiceDesign clip, then Base model in-context clone', 'reference': 'narrator/qwen/designed-reference.wav',
                                               'reference_text': DESIGN_TEXT, 'voice_design_instruct': PERSONA, 'reference_takes': designs, 'takes': takes}
    print('B', *takes, sep='\n', flush=True)
    results['C-designed-direct-performance'] = {'method': 'VoiceDesign reads the whole script from a delivery direction', 'instruct': DIRECTION, 'takes': direct}

    for name, result in results.items():
        best = min(result['takes'], key=rank)
        wave, out_rate = sf.read(CACHE / best['cache'], dtype='float32')
        power = librosa.feature.rms(y=wave, frame_length=1200, hop_length=600)[0]
        level = float(np.sqrt((power[power > power.max() * .08] ** 2).mean()))  # spoken parts only, so pauses don't count
        gain = min(10 ** (-23 / 20) / level, 10 ** (-1 / 20) / float(np.abs(wave).max()))
        sf.write(OUT / f'{name}.wav', wave * gain, out_rate, subtype='PCM_24')
        sf.write(OUT / f'{name}.mp3', wave * gain, out_rate, format='MP3', bitrate_mode='CONSTANT', compression_level=0.2)
        result['chosen'] = {**best, 'processing': f'volume only, gain {20 * np.log10(gain):.1f} dB'}
        print(name, result['chosen'], flush=True)

    defaults = json.loads((pathlib.Path(snapshot_download('Qwen/Qwen3-TTS-12Hz-1.7B-Base')) / 'generation_config.json').read_text())
    revisions = {kind: pathlib.Path(snapshot_download(f'Qwen/Qwen3-TTS-12Hz-1.7B-{kind}')).name for kind in ('Base', 'VoiceDesign')}
    (OUT / 'auditions.json').write_text(json.dumps({
        'models': {f'Qwen/Qwen3-TTS-12Hz-1.7B-{k}': v for k, v in revisions.items()}, 'qwen_tts': version('qwen-tts'), 'torch': torch.__version__,
        'gpu': torch.cuda.get_device_name(0), 'dtype': 'bfloat16', 'sampling': defaults, 'max_new_tokens': 1200, 'seeds': SEEDS,
        'script': SCRIPT, 'script_as_spoken': spoken(SCRIPT), 'selection': 'fewest transcript differences, no long stall, pace nearest 140 wpm',
        'original_reference': {'source': SOURCE.name, 'from_seconds': START, 'to_seconds': END}, 'versions': results}, indent=2))


main()
