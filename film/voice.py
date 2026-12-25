"""The voice of the film, one file for each sentence: ~/.local/share/uv/tools/mlx-audio/bin/python voice.py. Writes voice/*.wav and voice/lengths.json."""
import json, numpy as np, wave
from mlx_audio.tts.utils import load_model
SAY = {
    "bleak": "Bleak is the Bluetooth library for Python.",
    "bleed": "This is Bleed. It does the same work, in Blood.",
    "find": "Find a device.",
    "connect": "Connect to it.",
    "read": "Then read its data.",
    "systems": "One library runs on four systems.",
    "names": "Mac. Windows. Linux. Android.",
    "rust": "We compared it with a Rust library.",
    "cpu": "On the Mac, with many packets, Bleed uses less than half of the CPU time.",
    "delay": "And each packet arrives in less than half of the time.",
    "table": "With fewer packets, it uses less on the Mac, Linux, and Android. On Windows, the two are about equal.",
    "end": "Bleed. Bluetooth, for Blood.",
}
model = load_model("mlx-community/Kokoro-82M-bf16")
lengths = {}
for name, text in SAY.items():
    a = np.concatenate([np.array(r.audio).reshape(-1) for r in model.generate(text=text, voice="af_heart", speed=1.0, lang_code="a")])
    loud = np.flatnonzero(np.abs(a) > 0.01); a = a[max(0, loud[0] - 480): loud[-1] + 2400]
    with wave.open(f"voice/{name}.wav", "wb") as w: w.setparams((1, 2, 24000, 0, "NONE", "")); w.writeframes((a.clip(-1, 1) * 32767).astype("<i2").tobytes())
    lengths[name] = round(len(a) / 24000, 3)
json.dump(lengths, open("voice/lengths.json", "w"), indent=1); print(lengths)
