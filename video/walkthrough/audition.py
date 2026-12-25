"""Three auditions of the same script with Chatterbox Turbo, cloned from narrator/reference.wav, on this computer.

Run with the isolated environment:  ~/parset-chatterbox/.venv/Scripts/python.exe audition.py
Each paragraph is generated on its own and cached, so changing one sentence only reads that paragraph again.
"""
import hashlib, json, os, pathlib, re, difflib
HOME = pathlib.Path(os.environ.get('PARSET_CHATTERBOX') or pathlib.Path.home() / 'parset-chatterbox')
os.environ.setdefault('HF_HOME', str(HOME / 'models'))
import librosa, numpy as np, pyloudnorm, soundfile as sf, torch
from importlib.metadata import version
from faster_whisper import WhisperModel
from huggingface_hub import snapshot_download
from chatterbox.tts_turbo import ChatterboxTurboTTS

HERE = pathlib.Path(__file__).parent
REFERENCE, OUT, CACHE = HERE / 'narrator' / 'reference.wav', HERE / 'auditions', HERE / 'cache' / 'voice'
SCRIPT = [
    "So when you open Parset, this is the page you'll land on. If you've already taken the SAT, you can upload your score report straight into the app.",
    "There are these little performance bars on the report that show how you did in each area. Parset actually reads those from the PDF and uses them to figure out where you should start studying.",
    "As you work through more questions, your study plan adjusts based on how you're doing.",
]
SEED, ATTEMPTS, LOUDNESS = 1234, 5, -24  # low enough that no paragraph hits the peak ceiling
VERSIONS = {
    'A-steady':  {'temperature': 0.6,  'top_p': 0.90, 'top_k': 1000, 'repetition_penalty': 1.2,  'paragraph_pause': 0.55},
    'B-default': {'temperature': 0.8,  'top_p': 0.95, 'top_k': 1000, 'repetition_penalty': 1.2,  'paragraph_pause': 0.65},
    'C-lively':  {'temperature': 0.95, 'top_p': 0.97, 'top_k': 1000, 'repetition_penalty': 1.15, 'paragraph_pause': 0.75},
}
spoken = lambda text: re.sub(r'\bSAT\b', 'S A T', text.replace('Parset', 'Par-set'))


def words(text):
    text = text.lower().replace('’', "'")
    text = re.sub(r'\bpar[ -]set\b', 'parset', text)
    text = re.sub(r'\bs[ .-]?a[ .-]?t\b\.?', 'sat', text)
    return re.findall(r"[a-z0-9']+", text)


def silences(wave, rate):
    """Lengths of the quiet stretches inside the clip (edges excluded)."""
    loud = librosa.effects.split(wave, top_db=40, frame_length=1024, hop_length=256)
    return [(b[0] - a[1]) / rate for a, b in zip(loud, loud[1:])]


def main():
    OUT.mkdir(exist_ok=True)
    CACHE.mkdir(parents=True, exist_ok=True)
    weights = pathlib.Path(snapshot_download('ResembleAI/chatterbox-turbo', token=None, allow_patterns=['*.safetensors', '*.json', '*.txt', '*.pt', '*.model']))
    model = ChatterboxTurboTTS.from_local(weights, 'cuda')
    model.prepare_conditionals(str(REFERENCE))
    listener = WhisperModel('small.en', device='cpu', compute_type='int8', cpu_threads=8)
    reference_hash = hashlib.sha256(REFERENCE.read_bytes()).hexdigest()
    rate, meter = model.sr, pyloudnorm.Meter(model.sr)

    def embed(wave, sr):
        return model.ve.embeds_from_wavs([librosa.resample(wave, orig_sr=sr, target_sr=16000)], sample_rate=16000)[0]

    cosine = lambda a, b: float(np.dot(a, b) / np.linalg.norm(a) / np.linalg.norm(b))
    reference_wave, reference_rate = sf.read(REFERENCE, dtype='float32')
    reference_voice = embed(reference_wave, reference_rate)

    def pitch(wave, sr):
        f0, voiced, _ = librosa.pyin(wave, fmin=70, fmax=450, sr=sr)
        level = librosa.feature.rms(y=wave)[0]
        voiced &= level > level.max() * .03  # the tracker reports a false high pitch in near-digital silence
        return [round(float(np.percentile(f0[voiced], p))) for p in (10, 50, 90)]

    def take(text, settings, seed):
        sampling = {k: v for k, v in settings.items() if k != 'paragraph_pause'}
        key = hashlib.sha1(json.dumps([weights.name, reference_hash, spoken(text), sampling, seed], sort_keys=True).encode()).hexdigest()[:16]
        path = CACHE / f'{key}.wav'
        if not path.exists():
            torch.manual_seed(seed)
            torch.cuda.manual_seed_all(seed)
            np.random.seed(seed)
            sf.write(path, model.generate(spoken(text), **sampling).squeeze(0).numpy(), rate, subtype='FLOAT')
        wave, _ = sf.read(path, dtype='float32')
        heard = ' '.join(s.text.strip() for s in listener.transcribe(librosa.resample(wave, orig_sr=rate, target_sr=16000), beam_size=5)[0])
        expected, got = words(text), words(heard)
        differences = [f"{op}: {' '.join(expected[a:b]) or '-'} -> {' '.join(got[c:d]) or '-'}"
                       for op, a, b, c, d in difflib.SequenceMatcher(None, expected, got, autojunk=False).get_opcodes() if op != 'equal']
        loud = librosa.effects.split(wave, top_db=40)
        wave = wave[max(0, loud[0][0] - int(.08 * rate)):loud[-1][1] + int(.2 * rate)]
        check = {'seed': seed, 'cache': path.name, 'seconds': round(len(wave) / rate, 2), 'raw_peak': round(float(np.abs(wave).max()), 3),
                 'longest_silence': round(max(silences(wave, rate), default=0), 2), 'voice_similarity': round(cosine(embed(wave, rate), reference_voice), 3),
                 'pitch_hz_p10_median_p90': pitch(wave, rate), 'transcript_differences': differences, 'heard': heard}
        score = (len(differences), check['longest_silence'] > 1.2, check['voice_similarity'] < .82, -check['voice_similarity'])
        return score, wave, check

    report = {'model': 'ResembleAI/chatterbox-turbo', 'model_revision': weights.name, 'package': f"chatterbox-tts {version('chatterbox-tts')}",
              'torch': torch.__version__, 'gpu': torch.cuda.get_device_name(0), 'reference': 'narrator/reference.wav', 'reference_sha256': reference_hash,
              'script_as_written': SCRIPT, 'script_as_spoken': [spoken(t) for t in SCRIPT], 'versions': {}}
    for name, settings in VERSIONS.items():
        pieces, checks = [], []
        for index, text in enumerate(SCRIPT):
            takes = []
            for attempt in range(ATTEMPTS):
                takes.append(take(text, settings, SEED + attempt))
                if not any(takes[-1][0][:3]):
                    break
            _, wave, check = min(takes, key=lambda t: t[0])
            check.update(paragraph=index + 1, takes_tried=len(takes),
                         rejected_takes=[{k: t[2][k] for k in ('seed', 'longest_silence', 'voice_similarity', 'transcript_differences')} for t in takes if t[2] is not check])
            # one gain per paragraph, never past -1 dBFS, so the level matches without clipping
            gain = 10 ** ((LOUDNESS - meter.integrated_loudness(wave)) / 20)
            gain = min(gain, 10 ** (-1 / 20) / np.abs(wave).max())
            if pieces:
                pieces.append(np.zeros(int(settings['paragraph_pause'] * rate), dtype=np.float32))
            pieces.append((wave * gain).astype(np.float32))
            checks.append(check)
            print(name, check, flush=True)
        full = np.concatenate(pieces)
        sf.write(OUT / f'{name}.wav', full, rate, subtype='PCM_16')
        sf.write(OUT / f'{name}.mp3', full, rate, format='MP3', bitrate_mode='CONSTANT', compression_level=0.2)
        windows = [cosine(embed(full[i:i + 4 * rate], rate), reference_voice) for i in range(0, max(1, len(full) - 4 * rate), rate)]
        summary = {'seconds': round(len(full) / rate, 1), 'words_per_minute': round(len(' '.join(SCRIPT).split()) / len(full) * rate * 60),
                   'peak': round(float(np.abs(full).max()), 3), 'clipped_samples': int((np.abs(full) >= .999).sum()),
                   'loudness_lufs': round(float(meter.integrated_loudness(full)), 1), 'longest_silence': round(max(silences(full, rate), default=0), 2),
                   'voice_similarity_4s_windows_min_max': [round(min(windows), 3), round(max(windows), 3)],
                   'gpu_peak_gb': round(torch.cuda.max_memory_allocated() / 1e9, 2)}
        report['versions'][name] = {'settings': settings, 'summary': summary, 'paragraphs': checks}
        print(name, summary, flush=True)
    report['reference_pitch_hz_p10_median_p90'] = pitch(reference_wave, reference_rate)
    (OUT / 'auditions.json').write_text(json.dumps(report, indent=2))


main()
