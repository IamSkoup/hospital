"""Render dialogue locally with Piper. Pass a directory containing denis/, dmitri/, luka/."""
import argparse
import io
import json
from pathlib import Path
import subprocess
import wave
from imageio_ffmpeg import get_ffmpeg_exe
from piper import PiperVoice, SynthesisConfig
import onnxruntime as ort

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('models', type=Path)
parser.add_argument('--speaker', choices=['l','d','z'])
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
voice_dir = root / 'public' / 'voices'
voice_dir.mkdir(parents=True, exist_ok=True)
groups = {'l': [], 'd': [], 'z': []}
scene = ''
for raw in (root / 'src' / 'script.txt').read_text(encoding='utf-8-sig').splitlines():
    if raw.startswith('['):
        scene, index = raw[1:-1], 0
    elif '|' in raw:
        who, text = raw.split('|', 1)
        groups[who].append((f'{scene}-{index}', text))
        index += 1
profiles = {'l': ('denis', 1.01, 'asetrate=20947,aresample=22050'),
            'd': ('dmitri', .92, 'asetrate=24696,aresample=22050'),
            'z': ('luka', 1.02, 'asetrate=20727,aresample=22050')}
ffmpeg = get_ffmpeg_exe()
for who, lines in groups.items():
    if args.speaker and args.speaker != who:
        continue
    model, pace, eq = profiles[who]
    path = args.models / model / 'voice.onnx'
    voice = PiperVoice.load(path)
    options = ort.SessionOptions()
    options.intra_op_num_threads = 2
    options.inter_op_num_threads = 1
    voice.session = ort.InferenceSession(str(path), sess_options=options, providers=['CPUExecutionProvider'])
    config = SynthesisConfig(length_scale=pace, noise_scale=.54, noise_w_scale=.43, volume=.87)
    output = {}
    for key, text in lines:
        dst = voice_dir / f'{key}.ogg'
        pcm = io.BytesIO()
        with wave.open(pcm,'wb') as wav:
            voice.synthesize_wav(text.replace('№666', 'номер шестьсот шестьдесят шесть').replace('Ш-01','ша ноль один'), wav, syn_config=config)
        with wave.open(io.BytesIO(pcm.getvalue()),'rb') as wav:
            output[key] = round(wav.getnframes() / wav.getframerate() * {'l': 1.0526, 'd': .8929, 'z': 1.0638}[who], 2)
        subprocess.run([ffmpeg,'-hide_banner','-loglevel','error','-y','-i','pipe:0','-af',eq+',highpass=f=75','-c:a','libopus','-b:a','36k',str(dst)],input=pcm.getvalue(),check=True)
        if len(output) % 12 == 0:
            print(model, len(output), '/', len(lines), flush=True)
    (voice_dir / f'{who}.json').write_text(json.dumps(output), encoding='utf-8')
    print(model, len(output), 'complete', flush=True)
