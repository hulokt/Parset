"""Reads narration.json with Orpheus's Tara preset (model, sampling and seed of the approved audition).

    ~/parset-orpheus/.venv/Scripts/python.exe product/narrate_tara.py [paragraph ids]

One cached clip per paragraph in work/voice/<hash of text, model, sampling, voice>.wav + .json, saved as soon as it passes.
Paragraphs are generated four at a time (the most that fits an 8 GB card without paging) with the model loaded once,
and checked by speech recognition on the CPU while the next four generate. A paragraph is read again only when a word
is wrong or missing, it stalls, or the audio is broken. Its pace is nudged with atempo, never regenerated for it.
"""
import difflib, hashlib, json, os, pathlib, re, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor
HERE = pathlib.Path(__file__).parent
ROOT = HERE.parent
HOME = pathlib.Path(os.environ.get('PARSET_ORPHEUS') or pathlib.Path.home() / 'parset-orpheus')
os.environ['HF_HOME'] = str(HOME / 'models')
os.environ['HF_HUB_OFFLINE'] = '1'
import librosa, numpy as np, soundfile as sf

APPROVED = json.loads((ROOT / 'auditions-orpheus' / 'auditions.json').read_text())
VOICE, SAMPLING, REVISION = 'tara', APPROVED['sampling'], APPROVED['model_revision']
SEEDS = (APPROVED['voices']['tara']['seed'], 11, 23, 41)
BATCH, TRIES = 4, 3
TARGET, RATE = 185, 24000
START, END, END_OF_SPEECH, AUDIO_BEGIN, FIRST_AUDIO = [128259], [128009, 128260, 128261, 128257], 128258, 128257, 128266
FFMPEG = ROOT.parent / 'node_modules' / '@remotion' / 'compositor-win32-x64-msvc' / 'ffmpeg.exe'
CACHE = ROOT / 'work' / 'voice'

ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split()
TENS = '_ _ twenty thirty forty fifty sixty seventy eighty ninety'.split()


def spoken_number(n):
    if n < 20: return ONES[n]
    if n < 100: return TENS[n // 10] + (ONES[n % 10] if n % 10 else '')
    if n < 1000: return ONES[n // 100] + 'hundred' + (spoken_number(n % 100) if n % 100 else '')
    return spoken_number(n // 1000) + 'thousand' + (spoken_number(n % 1000) if n % 1000 else '')


def squash(text):
    """Letters only, with numbers in words, so '2,985' and the way it is said compare equal."""
    text = re.sub(r'(\d),(\d)', r'\1\2', text.lower())
    for number, said in (('1210', 'twelve ten'), ('1420', 'fourteen twenty'), ('1550', 'fifteen fifty')):  # scores are said in pairs
        text = text.replace(number, said)
    text = re.sub(r'\d+', lambda m: spoken_number(int(m.group())), text)
    text = re.sub(r'\bthousand,? and\b', 'thousand', re.sub(r'\bhundred and\b', 'hundred', text))
    return re.sub(r'[^a-z]', '', text)


def timing(text, heard, seconds):
    """When each written word is said, matched letter by letter against what the recognizer heard."""
    letters = lambda v: re.sub(r'[^a-z0-9]', '', v.lower())
    written, ours, spans = text.split(), '', []
    for word in written:
        spans.append((len(ours), len(ours) + len(letters(word))))
        ours += letters(word)
    theirs, at = '', []
    for word in heard:
        part = letters(word.word)
        for i in range(len(part)):
            step = (word.end - word.start) / len(part)
            at.append((word.start + step * i, word.start + step * (i + 1)))
        theirs += part
    found = {}
    for block in difflib.SequenceMatcher(None, ours, theirs, autojunk=False).get_matching_blocks():
        for offset in range(block.size):
            found[block.a + offset] = at[block.b + offset]
    words, last = [], 0.0
    for word, (a, b) in zip(written, spans):
        times = [found[i] for i in range(a, b) if i in found]
        begin = max(last, times[0][0]) if times else last
        last = max(begin + .06, times[-1][1]) if times else begin + .22
        words.append({'word': word, 'from': round(float(min(begin, seconds)), 3), 'to': round(float(min(last, seconds)), 3)})
    return words


def count(text):
    return len(re.sub(r'\b(?:[A-Z] ){1,}[A-Z]\b', 'X', text).split())


def trim(wave):
    _, (a, b) = librosa.effects.trim(wave, top_db=45)
    return wave[max(0, a - int(.06 * RATE)):b + int(.16 * RATE)]


def level(wave):
    """One gain to a common speaking level; only the rare peak above .75 is rounded off. No compression or denoising."""
    power = librosa.feature.rms(y=wave, frame_length=1200, hop_length=600)[0]
    wave = wave * (10 ** (-19 / 20) / np.sqrt((power[power > power.max() * .08] ** 2).mean()))
    over = np.abs(wave) > .75
    wave[over] = np.sign(wave[over]) * (.75 + .2 * np.tanh((np.abs(wave[over]) - .75) / .2))
    return wave.astype(np.float32), int(over.sum())


def check(text, wave, listener):
    heard = [w for s in listener.transcribe(librosa.resample(wave, orig_sr=RATE, target_sr=16000), word_timestamps=True, beam_size=5,
                                            condition_on_previous_text=False)[0] for w in s.words]
    said = ''.join(w.word for w in heard).strip()
    match = difflib.SequenceMatcher(None, squash(text), squash(said), autojunk=False).ratio()
    gap = float(max([b.start - a.end for a, b in zip(heard, heard[1:])] or [0]))
    wpm = count(text) / len(wave) * RATE * 60
    laugh = bool(re.search(r'\b(ha|haha|heh|hehe)\b', said, re.I))
    good = not laugh and match >= .96 and gap <= 1.3 and 140 <= wpm <= 230
    return heard, {'raw_wpm': round(wpm), 'longest_gap': round(gap, 2), 'match': round(match, 3), 'heard': said, 'laugh_word': laugh}, good


def finish(name, text, key, wave, raw, heard, take, tried):
    """Writes the chosen take as the paragraph's clip."""
    sf.write(CACHE / f'{key}.raw.wav', raw, RATE, subtype='FLOAT')  # the model's own output, untouched
    tempo = 1.0
    if not 181 <= take['raw_wpm'] <= 189:  # a small pitch-preserving nudge toward 185, never more than 6 percent
        tempo = round(min(1.06, max(.96, TARGET / take['raw_wpm'])), 3)
    sf.write(CACHE / f'{key}.tmp.wav', wave, RATE, subtype='PCM_16')
    subprocess.run([str(FFMPEG), '-y', '-loglevel', 'error', '-i', str(CACHE / f'{key}.tmp.wav'), '-filter:a', f'atempo={tempo}',
                    '-c:a', 'pcm_s16le', str(CACHE / f'{key}.wav')], check=True)
    (CACHE / f'{key}.tmp.wav').unlink()
    final, rounded = level(sf.read(CACHE / f'{key}.wav', dtype='float32')[0])
    sf.write(CACHE / f'{key}.wav', final, RATE, subtype='FLOAT')
    seconds = len(final) / RATE
    words = [{'word': w['word'], 'from': round(min(w['from'] / tempo, seconds), 3), 'to': round(min(w['to'] / tempo, seconds), 3)}
             for w in timing(text, heard, len(wave) / RATE)]
    (CACHE / f'{key}.json').write_text(json.dumps({'id': name, 'text': text, 'seconds': round(seconds, 3), 'words': words, 'take': take,
                                                   'takes_tried': tried, 'tempo': tempo, 'wpm': round(count(text) / seconds * 60),
                                                   'peak_samples_rounded': rounded}, indent=1), encoding='utf8')
    print(f'  saved {name}: {seconds:.1f}s {take["raw_wpm"]}wpm x{tempo} match {take["match"]}', flush=True)


def main():
    CACHE.mkdir(parents=True, exist_ok=True)
    lines = json.loads((HERE / 'narration.json').read_text(encoding='utf8'))
    key_of = lambda text: hashlib.sha1(json.dumps([REVISION, VOICE, SAMPLING, SEEDS, text], sort_keys=True).encode()).hexdigest()[:16]
    jobs = [(name, text, key_of(text)) for name, text in lines]
    missing = [job for job in jobs if not (CACHE / f'{job[2]}.json').exists() and (len(sys.argv) < 2 or job[0] in sys.argv[1:])]
    print(f'{len(missing)} paragraphs to read', flush=True)
    if missing:
        import torch
        from faster_whisper import WhisperModel
        from huggingface_hub import snapshot_download
        from snac import SNAC
        from transformers import AutoModelForCausalLM, AutoTokenizer
        begun = time.time()
        path = snapshot_download('unsloth/orpheus-3b-0.1-ft', revision=REVISION, allow_patterns=['*.safetensors', '*.json'])
        tokenizer = AutoTokenizer.from_pretrained(path)
        model = AutoModelForCausalLM.from_pretrained(path, torch_dtype=torch.bfloat16, device_map='cuda:0').eval()
        decoder = SNAC.from_pretrained(snapshot_download('hubertsiuzdak/snac_24khz')).eval()
        listener = WhisperModel('small.en', device='cpu', compute_type='int8', cpu_threads=8,
                                download_root=str(pathlib.Path.home() / 'parset-voice' / 'models' / 'hub'), local_files_only=True)

    def generate(batch, seed):
        seqs = [START + tokenizer(f'{VOICE}: {text}').input_ids + END for _, text, _ in batch]
        width = max(map(len, seqs))
        ids = torch.tensor([[END_OF_SPEECH] * (width - len(q)) + q for q in seqs], device='cuda')
        mask = torch.tensor([[0] * (width - len(q)) + [1] * len(q) for q in seqs], device='cuda')
        torch.manual_seed(seed)
        torch.cuda.manual_seed_all(seed)
        with torch.inference_mode():
            rows = model.generate(ids, attention_mask=mask, do_sample=True, eos_token_id=END_OF_SPEECH,
                                  pad_token_id=END_OF_SPEECH, **SAMPLING)[:, width:].tolist()
        torch.cuda.empty_cache()
        return rows

    def decode(out):
        if AUDIO_BEGIN in out:
            out = out[len(out) - out[::-1].index(AUDIO_BEGIN):]
        codes = [t - FIRST_AUDIO for t in out if t >= FIRST_AUDIO]
        layers = [[], [], []]
        for i in range(0, len(codes) - 6, 7):
            f = [codes[i + k] - k * 4096 for k in range(7)]
            if all(0 <= c < 4096 for c in f):
                layers[0].append(f[0]); layers[1] += [f[1], f[4]]; layers[2] += [f[2], f[3], f[5], f[6]]
        with torch.inference_mode():
            return decoder.decode([torch.tensor([layer]) for layer in layers])[0, 0].float().numpy()

    ears = ThreadPoolExecutor(1)
    takes, pending = {}, []
    queue = sorted(missing, key=lambda job: len(job[1]))  # similar lengths share a batch

    def settle(job, raw, wave, seed, result):
        name, text, key = job
        heard, take, good = result.result()
        take = {'seed': seed, **take}
        takes.setdefault(name, []).append((good, take['match'], -take['longest_gap'], wave, raw, heard, take))
        if good or len(takes[name]) >= TRIES:
            best = max(takes[name], key=lambda t: t[:3])
            finish(name, text, key, best[3], best[4], best[5], best[6], [t[6] for t in takes[name]])
        else:
            print(f'  again {name}: match {take["match"]} gap {take["longest_gap"]} {take["raw_wpm"]}wpm | {take["heard"]}', flush=True)
            queue.insert(0, job)

    while queue or pending:
        while pending and (pending[0][-1].done() or not queue):
            settle(*pending.pop(0))
        if not queue:
            continue
        seed = SEEDS[len(takes.get(queue[0][0], []))]
        batch = [job for job in queue if SEEDS[len(takes.get(job[0], []))] == seed][:BATCH]
        for job in batch:
            queue.remove(job)
        for job, row in zip(batch, generate(batch, seed)):
            raw = decode(row)
            wave = trim(raw)
            pending.append((job, raw, wave, seed, ears.submit(check, job[1], wave, listener)))
        print(f'batch done, {len(queue)} waiting ({time.time() - begun:.0f}s)', flush=True)
    done = {name: key for name, _, key in jobs if (CACHE / f'{key}.json').exists()}
    (ROOT / 'work' / 'narration.json').write_text(json.dumps(done, indent=1))
    print('done', len(done), 'of', len(jobs))


main()
