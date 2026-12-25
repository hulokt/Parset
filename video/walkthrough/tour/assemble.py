"""Renders each recorded scene, joins them, lays the Tara narration under them and writes the deliverables."""
import hashlib, json, math, shutil, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import resample_poly

ROOT = Path(__file__).resolve().parents[1]
VIDEO, WORK, OUT = ROOT.parent, ROOT / 'work/tour', ROOT / 'deliverables-tour'
FFMPEG = VIDEO / 'node_modules/@remotion/compositor-win32-x64-msvc/ffmpeg.exe'
ORDER = ['bank', 'drills', 'report', 'plan', 'quiz', 'results', 'analytics', 'calendar', 'mistakes', 'messages', 'together', 'rank', 'close']
FPS, RATE, NAME = 30, 48000, 'parset-demo'
RENDER = ['--codec=h264', '--crf=18', '--jpeg-quality=95', '--color-space=bt709', '--muted', '--log=error']


def run(*args, **kw):
    done = subprocess.run([str(a) for a in args], capture_output=True, text=True, encoding='utf8', errors='replace', **kw)
    if done.returncode:
        sys.exit(f'failed: {args}\n{done.stdout[-2000:]}\n{done.stderr[-3000:]}')
    return done


def remotion(*args):
    run(shutil.which('node'), VIDEO / 'node_modules/@remotion/cli/remotion-cli.js', *args, cwd=VIDEO)


def clock(t, comma=False):
    ms = round(t * 1000)
    h, ms = divmod(ms, 3600000)
    m, ms = divmod(ms, 60000)
    s, ms = divmod(ms, 1000)
    return f'{h:02}:{m:02}:{s:02}{"," if comma else "."}{ms:03}'


def main():
    run(shutil.which('node'), 'tour/recue.mjs', cwd=ROOT)
    OUT.mkdir(exist_ok=True)
    (WORK / 'render').mkdir(exist_ok=True)
    sources = b''.join(p.read_bytes() for p in sorted((ROOT / 'tour/src').glob('*.jsx')))
    scenes, offset, jobs = [], 0.0, []
    for name in ORDER:
        folder = WORK / 'scenes' / name
        data = json.loads((folder / 'data.json').read_text(encoding='utf8'))
        shutil.copy(ROOT / 'work/report.png', folder / 'report.png')
        key = hashlib.sha1(sources + (folder / 'data.json').read_bytes()).hexdigest()[:12]
        clip = WORK / 'render' / f'{name}-{key}.mp4'
        if not clip.exists():
            jobs.append((name, folder, clip))
        frames = math.ceil(data['seconds'] * FPS)
        scenes.append((data, clip, offset))
        offset += frames / FPS
    total = offset

    def render(job):
        name, folder, clip = job
        part = clip.with_suffix('.part.mp4')
        remotion('render', 'walkthrough/tour/src/index.jsx', 'Scene', part, f'--public-dir={folder}', '--concurrency=6', *RENDER)
        part.replace(clip)
        print('rendered', name, flush=True)
    with ThreadPoolExecutor(3) as pool:
        list(pool.map(render, jobs))

    # picture
    (WORK / 'render/list.txt').write_text(''.join(f"file '{clip.name}'\n" for _, clip, _ in scenes))
    picture = WORK / 'render/picture.mp4'
    run(FFMPEG, '-y', '-f', 'concat', '-safe', '0', '-i', WORK / 'render/list.txt', '-c', 'copy', picture)

    # sound: every paragraph at the moment its actions begin
    track = np.zeros(int(round(total * RATE)), dtype=np.float64)
    words, seconds_spoken, busy_until, takes = 0, 0.0, 0.0, []
    for data, _, start in scenes:
        for beat in data['beats']:
            voice = json.loads((WORK / 'voice' / f"{beat['key']}.json").read_text(encoding='utf8'))
            wave, rate = sf.read(WORK / 'voice' / f"{beat['key']}.wav", dtype='float64')
            wave = resample_poly(wave, RATE // 1000, rate // 1000)
            at = int(round((start + beat['at']) * RATE))
            assert start + beat['at'] >= busy_until - .02, f"{beat['id']} overlaps the paragraph before it"
            busy_until = start + beat['at'] + len(wave) / RATE
            wave = wave[:len(track) - at]
            track[at:at + len(wave)] += wave
            words += len(voice['text'].split())
            seconds_spoken += voice['seconds']
            takes.append({'id': beat['id'], 'key': beat['key'], 'seed': voice['take']['seed'], 'tempo': voice['tempo'], 'wpm': voice['wpm'],
                          'transcript_match': voice['take']['match'], 'heard': voice['take']['heard']})
    raw = WORK / 'render/narration-raw.wav'
    sf.write(raw, track, RATE, subtype='PCM_24')
    target = 'loudnorm=I=-16:TP=-1.5:LRA=11'
    measured = json.loads('{' + run(FFMPEG, '-i', raw, '-af', f'{target}:print_format=json', '-f', 'null', '-').stderr.rsplit('{', 1)[1].split('}')[0] + '}')
    second = (f"{target}:linear=true:measured_I={measured['input_i']}:measured_TP={measured['input_tp']}:measured_LRA={measured['input_lra']}"
              f":measured_thresh={measured['input_thresh']}:offset={measured['target_offset']}")
    wav = OUT / f'{NAME}-narration.wav'
    run(FFMPEG, '-y', '-i', raw, '-af', second, '-ar', str(RATE), '-c:a', 'pcm_s24le', wav)
    run(FFMPEG, '-y', '-i', wav, '-c:a', 'libmp3lame', '-b:a', '192k', OUT / f'{NAME}-narration.mp3')
    movie = OUT / f'{NAME}-video.mp4'
    run(FFMPEG, '-y', '-i', picture, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ac', '2',
        '-movflags', '+faststart', movie)

    # captions, chapters, transcript
    cues = [(start + c['from'], start + c['to'], c['text']) for data, _, start in scenes for c in data['cues']]
    cues = [(a, min(b, cues[i + 1][0]) if i + 1 < len(cues) else b, t) for i, (a, b, t) in enumerate(cues)]
    (OUT / f'{NAME}-captions.srt').write_text(''.join(f'{i}\n{clock(a, True)} --> {clock(b, True)}\n{t}\n\n' for i, (a, b, t) in enumerate(cues, 1)), encoding='utf8')
    beats = [(start + b['at'], b.get('chapter'), b['text']) for data, _, start in scenes for b in data['beats']]
    chapters = [{'title': title, 'start': 0.0 if not i else round(at, 3)} for i, (at, title, _) in enumerate([b for b in beats if b[1]])]
    for i, chapter in enumerate(chapters):
        chapter['end'] = chapters[i + 1]['start'] if i + 1 < len(chapters) else round(total, 3)
        chapter['timestamp'] = clock(chapter['start'])[3:8]
    (OUT / f'{NAME}-chapters.json').write_text(json.dumps(chapters, indent=1), encoding='utf8')
    script = "import('./tour/narration.mjs').then(m => process.stdout.write(JSON.stringify(m.SCRIPT)))"
    approved = {i: t for i, t, *_ in json.loads(run(shutil.which('node'), '-e', script, cwd=ROOT).stdout)}
    shown = [approved[b['id']] for data, _, _ in scenes for b in data['beats']]
    (OUT / f'{NAME}-transcript.txt').write_text('\n'.join((f'\n{title}\n\n' if title else '') + text + '\n' for (_, title, _), text in zip(beats, shown)).lstrip(), encoding='utf8')

    # thumbnail
    home = WORK / 'scenes/close'
    frames = json.loads((home / 'data.json').read_text(encoding='utf8'))['frames']
    shutil.copy(home / 'frames' / frames[0]['name'], home / 'thumb.png')
    remotion('still', 'walkthrough/tour/src/index.jsx', 'Thumbnail', OUT / f'{NAME}-thumbnail.png', f'--public-dir={home}', '--log=error')

    first = json.loads((WORK / 'voice' / f"{takes[0]['key']}.json").read_text(encoding='utf8'))
    auditions = json.loads((ROOT / 'auditions-orpheus/auditions.json').read_text(encoding='utf8'))
    summary = {
        'duration_seconds': round(total, 2), 'resolution': '1920x1080', 'fps': FPS, 'size_bytes': movie.stat().st_size,
        'narration_words': words, 'wpm_within_paragraphs': round(words / seconds_spoken * 60), 'wpm_over_whole_video': round(words / total * 60),
        'loudness_before': measured, 'loudness_target': target, 'video': ' '.join(RENDER), 'audio': 'AAC 192k 48 kHz',
        'voice': {'preset': 'tara', **{k: v for k, v in auditions.items() if k not in ('voices', 'script', 'processing')}},
        'processing': 'per paragraph: trim, atempo 0.96-1.08 toward 194 wpm, level to -19 dBFS; whole track: two-pass loudnorm',
        'seconds_first_paragraph': first['seconds'], 'takes': takes,
    }
    (OUT / f'{NAME}-generation-settings.json').write_text(json.dumps(summary, indent=1), encoding='utf8')
    print(json.dumps({k: summary[k] for k in ('duration_seconds', 'size_bytes', 'narration_words', 'wpm_within_paragraphs', 'wpm_over_whole_video')}))


main()
