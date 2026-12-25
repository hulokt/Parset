"""Cuts the chosen narrator out of the source recording. Run once; reference.wav is what every later generation uses."""
import hashlib, json, pathlib
import librosa, soundfile as sf

HERE = pathlib.Path(__file__).parent
SOURCE = HERE.parents[2] / 'Parset-Narration-Take-2.mp3'
START, END = 9.75, 21.35  # the second narrator; the first speaks from 0.6 to 8.4 s

audio, rate = librosa.load(SOURCE, sr=None, mono=True)
clip = audio[int(START * rate):int(END * rate)]
sf.write(HERE / 'reference.wav', clip, rate, subtype='PCM_24')
info = {'source': SOURCE.name, 'from_seconds': START, 'to_seconds': END, 'seconds': round(len(clip) / rate, 2), 'sample_rate': rate,
        'processing': 'mixed to mono, no other processing',
        'sha256': hashlib.sha256((HERE / 'reference.wav').read_bytes()).hexdigest()}
(HERE / 'reference.json').write_text(json.dumps(info, indent=2))
print(info)
