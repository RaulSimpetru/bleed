# The film

Every frame depends on its time alone. `film.js` draws them, `index.html` plays them in a browser.

```sh
python voice.py      # voice/*.wav, with Kokoro through mlx-audio
python sound.py      # sound.wav, everything else is made with numpy and scipy
bun render.ts        # bleed.mp4, with Playwright's headless Chromium and ffmpeg
```

The look follows [Blood](https://blood-lang.org)'s own launch film. Fonts: Noto Serif and OpenMono, both under the SIL Open Font License, see `../fonts`.
