"""Synthesize the new Russian dialogue locally with Piper."""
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
parser.add_argument("models", type=Path)
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
voice_dir = root / "public" / "voices"
voice_dir.mkdir(parents=True, exist_ok=True)

profiles = {
    "l": ("denis", 1.00, .96, "equalizer=f=260:width_type=o:width=1.2:g=3"),
    "d": ("dmitri", .97, 1.10, "equalizer=f=1850:width_type=o:width=2:g=3"),
    "z": ("ruslan", 1.05, .89, "equalizer=f=310:width_type=o:width=1.6:g=4"),
    "k": ("denis", .92, 1.08, "equalizer=f=1800:width_type=o:width=1.6:g=3"),
}
rows = [row.split("|", 2) for row in (root / "src" / "script.txt").read_text(encoding="utf-8-sig").splitlines() if row]
options = ort.SessionOptions()
options.intra_op_num_threads = 2
options.inter_op_num_threads = 1
ffmpeg = get_ffmpeg_exe()
voices = {}
for who, (model, pace, pitch, eq) in profiles.items():
    path = args.models / model / "voice.onnx"
    if model not in voices:
        voices[model] = PiperVoice.load(path)
        voices[model].session = ort.InferenceSession(str(path), sess_options=options, providers=["CPUExecutionProvider"])
    config = SynthesisConfig(length_scale=pace, noise_scale=.54, noise_w_scale=.53, volume=.93)
    durations = {}
    for key, speaker, text in rows:
        if speaker != who:
            continue
        pcm = io.BytesIO()
        with wave.open(pcm, "wb") as wav:
            voices[model].synthesize_wav(text, wav, syn_config=config)
        with wave.open(io.BytesIO(pcm.getvalue()), "rb") as wav:
            speed = round(wav.getframerate() * pitch)
            durations[key] = round(wav.getnframes() / speed, 3)
        effects = f"asetrate={speed},aresample=24000,highpass=f=75,{eq}"
        subprocess.run([ffmpeg, "-hide_banner", "-loglevel", "error", "-y", "-i", "pipe:0",
                        "-af", effects, "-c:a", "libopus", "-b:a", "36k", str(voice_dir / f"{key}.ogg")],
                        input=pcm.getvalue(), check=True)
    (voice_dir / f"{who}.json").write_text(json.dumps(durations), encoding="utf-8")
    print(who, model, len(durations), flush=True)
