"""One audition for each of Orpheus TTS's preset voices tara, leah and jess. Local, offline, no cloning.

    ~/parset-orpheus/.venv/Scripts/python.exe audition_orpheus.py

Prompt format follows the official package (canopyai/Orpheus-TTS, engine_class.py); sampling follows its English notebook.
The package itself needs vLLM, so the model runs through transformers here. The audio is what the decoder produced:
no volume change, trimming, denoising or other processing.
"""
import difflib, json, os, pathlib, re
HOME = pathlib.Path(os.environ.get('PARSET_ORPHEUS') or pathlib.Path.home() / 'parset-orpheus')
os.environ['HF_HOME'] = str(HOME / 'models')
os.environ['HF_HUB_OFFLINE'] = '1'
import librosa, numpy as np, soundfile as sf, torch
from importlib.metadata import version
from faster_whisper import WhisperModel
from huggingface_hub import snapshot_download
from snac import SNAC
from transformers import AutoModelForCausalLM, AutoTokenizer

OUT = pathlib.Path(__file__).parent / 'auditions-orpheus'
# <chuckle> is one of the model's own tags. "um" is ordinary text. Nothing asks for breaths.
SCRIPT = ("Alright, so this is what you'll see when you open Parset. If you've already taken the S A T, you can just, um, "
          "upload your score report here. You don't have to sit there typing all your scores in, which <chuckle> nobody "
          "really wants to do. Parset actually reads those little performance bars on the report, and from there it puts "
          "together a study plan based on how you've been doing. As you answer more questions, that plan starts to change.")
VOICES = ('tara', 'leah', 'jess')
SAMPLING = {'temperature': 0.6, 'top_p': 0.95, 'repetition_penalty': 1.1, 'max_new_tokens': 4000}
SEED = 7
START, END, END_OF_SPEECH, AUDIO_BEGIN, FIRST_AUDIO = [128259], [128009, 128260, 128261, 128257], 128258, 128257, 128266


def words(text):
    text = re.sub(r'<\w+>', ' ', text.lower().replace('’', "'"))
    text = re.sub(r'\bpar[ -]set\b', 'parset', text)
    text = re.sub(r'\bs[ .-]?a[ .-]?t\b\.?', 'sat', text)
    text = re.sub(r'\ball right\b', 'alright', text)
    return re.findall(r"[a-z0-9']+", text)


def main():
    OUT.mkdir(exist_ok=True)
    path = snapshot_download('unsloth/orpheus-3b-0.1-ft', allow_patterns=['*.safetensors', '*.json'])
    snac_path = snapshot_download('hubertsiuzdak/snac_24khz')
    tokenizer = AutoTokenizer.from_pretrained(path)
    model = AutoModelForCausalLM.from_pretrained(path, torch_dtype=torch.bfloat16, device_map='cuda:0').eval()
    decoder = SNAC.from_pretrained(snac_path).eval().to('cuda')
    listener = WhisperModel('small.en', device='cpu', compute_type='int8', cpu_threads=8,
                            download_root=str(pathlib.Path.home() / 'parset-voice' / 'models' / 'hub'), local_files_only=True)
    report = {}
    for voice in VOICES:
        ids = torch.tensor([START + tokenizer(f'{voice}: {SCRIPT}').input_ids + END], device='cuda')
        torch.manual_seed(SEED)
        torch.cuda.manual_seed_all(SEED)
        out = model.generate(ids, attention_mask=torch.ones_like(ids), do_sample=True, eos_token_id=END_OF_SPEECH,
                             pad_token_id=END_OF_SPEECH, **SAMPLING)[0].tolist()
        new = out[ids.shape[1]:]
        if AUDIO_BEGIN in new:
            new = new[len(new) - new[::-1].index(AUDIO_BEGIN):]
        codes = [t - FIRST_AUDIO for t in new if t >= FIRST_AUDIO]
        layers, invalid = [[], [], []], 0
        for i in range(0, len(codes) - 6, 7):  # seven tokens make one frame across SNAC's three layers
            frame = [codes[i + k] - k * 4096 for k in range(7)]
            if not all(0 <= c < 4096 for c in frame):
                invalid += 1
                continue
            layers[0].append(frame[0])
            layers[1] += [frame[1], frame[4]]
            layers[2] += [frame[2], frame[3], frame[5], frame[6]]
        with torch.inference_mode():
            wave = decoder.decode([torch.tensor([layer], device='cuda') for layer in layers])[0, 0].float().cpu().numpy()
        peak = float(np.abs(wave).max())
        sf.write(OUT / f'{voice}.wav', wave, 24000, subtype='FLOAT')
        sf.write(OUT / f'{voice}.mp3', wave / max(1.0, peak), 24000, format='MP3', bitrate_mode='CONSTANT', compression_level=0.0)

        heard = [w for s in listener.transcribe(librosa.resample(wave, orig_sr=24000, target_sr=16000), word_timestamps=True, beam_size=5)[0] for w in s.words]
        said = ''.join(w.word for w in heard).strip()
        expected, got = words(SCRIPT), words(said)
        report[voice] = {
            'seed': SEED, 'seconds': round(len(wave) / 24000, 2), 'words_per_minute': round(len(expected) / float(heard[-1].end - heard[0].start) * 60),
            'longest_gap': round(float(max(b.start - a.end for a, b in zip(heard, heard[1:]))), 2), 'peak': round(peak, 3),
            'reached_token_limit': END_OF_SPEECH not in out[ids.shape[1]:], 'invalid_frames': invalid,
            'transcript_differences': [f"{op}: {' '.join(expected[a:b]) or '-'} -> {' '.join(got[c:d]) or '-'}"
                                       for op, a, b, c, d in difflib.SequenceMatcher(None, expected, got, autojunk=False).get_opcodes() if op != 'equal'],
            'heard': said}
        print(voice, report[voice], flush=True)

    (OUT / 'auditions.json').write_text(json.dumps({
        'model': 'unsloth/orpheus-3b-0.1-ft (16-bit copy of canopylabs/orpheus-3b-0.1-ft)', 'model_revision': pathlib.Path(path).name,
        'decoder': 'hubertsiuzdak/snac_24khz', 'decoder_revision': pathlib.Path(snac_path).name, 'quantization': 'none', 'dtype': 'bfloat16',
        'torch': torch.__version__, 'transformers': version('transformers'), 'gpu': torch.cuda.get_device_name(0),
        'gpu_peak_gb': round(torch.cuda.max_memory_allocated() / 1e9, 2), 'sampling': SAMPLING, 'script': SCRIPT,
        'processing': 'none', 'voices': report}, indent=2))


main()
