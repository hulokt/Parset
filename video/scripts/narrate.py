"""Reads tutorial lines aloud with Qwen3-TTS (Apache-2.0), preset voice Aiden, on this computer.

Run by scripts/lib/voice.mjs:  python narrate.py <jobs.json> <cache folder>
A job is {key, text, say}: `text` is what is written, `say` is the same line spelled for the voice.
For each job it leaves <key>.pcm (float32, 24 kHz) and <key>.json (when each written word is said, and how the take measured).
Every take is read back by a speech recognizer; a take with a wrong word, an odd pace or a long gap is read again.
"""
import ctypes, difflib, json, os, re, sys, time
from concurrent.futures import ThreadPoolExecutor
home = os.environ.get('PARSET_VOICE') or os.path.join(os.path.expanduser('~'), 'parset-voice')
os.environ.setdefault('HF_HOME', os.path.join(home, 'models'))
import librosa, numpy as np, torch
from faster_whisper import WhisperModel
from qwen_tts import Qwen3TTSModel

SPEAKER, SEEDS, RATE = 'Aiden', (202, 207, 213, 221, 232, 244), 24000
STYLE = 'Relaxed and conversational, like showing a friend an app you know well. Unhurried, with natural pauses.'
LOUD = 10 ** (-20 / 20)  # the level of the spoken parts, the same in every clip
letters = lambda value: re.sub(r'[^a-z0-9]', '', value.lower())


def level(samples):
    frames = librosa.util.frame(samples, frame_length=1200, hop_length=600)
    power = np.sqrt((frames ** 2).mean(axis=0))
    spoken = power[power > power.max() * .08]
    samples = samples * (LOUD / np.sqrt((spoken ** 2).mean()))
    over = np.abs(samples) > .7  # round off the few peaks instead of clipping them
    samples[over] = np.sign(samples[over]) * (.7 + .25 * np.tanh((np.abs(samples[over]) - .7) / .25))
    loud = np.flatnonzero(np.abs(samples) > .006)
    return samples[max(0, loud[0] - 960):min(len(samples), loud[-1] + 2400)].astype(np.float32)


def timing(text, heard, seconds):
    """When each written word is said, matched letter by letter against what the recognizer heard."""
    written = text.split()
    ours, spans = '', []
    for word in written:
        spans.append((len(ours), len(ours) + len(letters(word))))
        ours += letters(word)
    theirs, at = '', []
    for word in heard:
        part = letters(word.word)
        for index in range(len(part)):
            step = (word.end - word.start) / len(part)
            at.append((word.start + step * index, word.start + step * (index + 1)))
        theirs += part
    match = difflib.SequenceMatcher(None, ours, theirs, autojunk=False)
    found = {}
    for block in match.get_matching_blocks():
        for offset in range(block.size):
            found[block.a + offset] = at[block.b + offset]
    words, last = [], 0.0
    for word, (start, end) in zip(written, spans):
        times = [found[i] for i in range(start, end) if i in found]
        begin = max(last, times[0][0]) if times else last
        last = max(begin + .08, times[-1][1]) if times else begin + .25
        words.append({'word': word, 'from': round(min(begin, seconds), 3), 'to': round(min(last, seconds), 3)})
    return words, match.ratio()


def batches(jobs):
    """Neighbouring lines read together. Six short lines fit in 8 GB of graphics memory; longer ones go in smaller groups."""
    group, size = [], 0
    for job in jobs:
        if group and (len(group) == 6 or size + len(job['say']) > 540):
            yield group
            group, size = [], 0
        group.append(job)
        size += len(job['say'])
    if group:
        yield group


def measure(listener, job, wave, take):
    samples = level(np.asarray(wave, dtype=np.float32))
    seconds = len(samples) / RATE
    heard = [w for part in listener.transcribe(librosa.resample(samples, orig_sr=RATE, target_sr=16000), word_timestamps=True, beam_size=5)[0] for w in part.words]
    words, ratio = timing(job['text'], heard, seconds)
    pace = len(job['text'].split()) / seconds * 60
    gap = max([b.start - a.end for a, b in zip(heard, heard[1:])] or [0])
    said = ''.join(w.word for w in heard).strip()
    faults = (ratio < .94) * 100 * (1 - ratio) + (gap > 1.1) * (gap - 1.1) * 3 + max(0, 130 - pace) / 20 + max(0, pace - 230) / 20
    return (faults, -ratio, take, samples, words, {'seconds': round(seconds, 2), 'wpm': round(pace), 'gap': round(gap, 2), 'match': round(ratio, 3), 'take': take, 'heard': said})


def keep(cache, job, best):
    faults, _, _, samples, words, check = best
    samples.tofile(os.path.join(cache, job['key'] + '.pcm'))
    with open(os.path.join(cache, job['key'] + '.json'), 'w', encoding='utf8') as handle:
        json.dump({'words': words, 'check': check, 'text': job['text']}, handle)
    print(f"voice {check['seconds']:5.1f}s {check['wpm']:3d}wpm match {check['match']} take {check['take']}  {job['text'][:44]}" + ('  LOOK: ' + check['heard'] if faults else ''), flush=True)


def main(jobs_file, cache):
    with open(jobs_file, encoding='utf8') as handle:
        jobs = json.load(handle)
    jobs = [job for job in jobs if not os.path.exists(os.path.join(cache, job['key'] + '.json'))]
    device = 'cuda:0' if torch.cuda.is_available() else 'cpu'
    if device == 'cpu' and os.environ.get('NARRATE_CPU') != '1':
        sys.exit('No graphics card is available for the voice. Switch it on, or set NARRATE_CPU=1 to read slowly on the processor.')
    if os.name == 'nt':
        ctypes.windll.kernel32.SetThreadExecutionState(0x80000001)  # no sleep while this program runs
    model = Qwen3TTSModel.from_pretrained('Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice', device_map=device, dtype=torch.bfloat16, attn_implementation='sdpa')
    listener = WhisperModel('small.en', device='cpu', compute_type='int8', cpu_threads=8)
    done, total, begun = 0, len(jobs), time.time()
    # The recognizer works on the processor while the graphics card reads the next batch.
    with ThreadPoolExecutor(max_workers=1) as checker:
        best, waiting = {}, jobs
        for take, seed in enumerate(SEEDS, 1):
            checks = []
            for group in batches(waiting):
                torch.manual_seed(seed)
                many = len(group)
                waves, rate = model.generate_custom_voice(text=[job['say'] for job in group], language=['English'] * many, speaker=[SPEAKER] * many, instruct=[STYLE] * many,
                                                          max_new_tokens=max(160, int(max(len(job['say']) for job in group) * 1.8)))
                if rate != RATE:
                    sys.exit(f'The voice returned {rate} Hz, not {RATE}.')

                def check(group=group, waves=waves, take=take):
                    global_done = []
                    for job, wave in zip(group, waves):
                        result = measure(listener, job, wave, take)
                        if job['key'] not in best or result[:2] < best[job['key']][:2]:
                            best[job['key']] = result
                        if result[0] == 0 or take == len(SEEDS):
                            keep(cache, job, best[job['key']])
                            global_done.append(job)
                    return global_done

                checks.append(checker.submit(check))
                torch.cuda.empty_cache()
            kept = {job['key'] for future in checks for job in future.result()}
            done += len(kept)
            waiting = [job for job in waiting if job['key'] not in kept]
            print(f'round {take}: {done}/{total} done, {len(waiting)} to read again, {time.time() - begun:.0f}s', flush=True)
            if not waiting:
                break


main(sys.argv[1], sys.argv[2])
