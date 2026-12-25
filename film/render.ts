// The film: bun render.ts                 bleed.mp4, with the sound of sound.wav (python sound.py)
// Stills:   bun render.ts 1.5 4.6 ...     one picture for each time, in OUT (default: the system's temporary folder)
import { mkdirSync, readdirSync, rmSync } from "node:fs"; import { homedir, tmpdir } from "node:os"; import { join } from "node:path";
const LENGTH = Number((await Bun.file(join(import.meta.dir, "film.js")).text()).match(/LENGTH = (\d+)/)![1]);
const shells = join(homedir(), "Library/Caches/ms-playwright"), shell = process.env.CHROME ?? join(shells, readdirSync(shells).filter(x => x.startsWith("chromium_headless")).at(-1)!, "chrome-headless-shell-mac-arm64/chrome-headless-shell");
const times = Bun.argv.slice(2).map(Number), all = times.length ? times.map(t => Math.round(t * 60)) : Array.from({ length: LENGTH * 60 }, (_, i) => i), todo = [...all];
const out = process.env.OUT ?? join(tmpdir(), "bleed-film"); rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
let came = 0, done: () => void; const ready = new Promise<void>(r => (done = r)), start = Date.now();
const server = Bun.serve({ port: 0, hostname: "127.0.0.1", idleTimeout: 120, async fetch(r) {
  const path = new URL(r.url).pathname;
  if (path === "/next") return new Response(String(todo.shift() ?? ""));
  if (path.startsWith("/frame/")) { await Bun.write(join(out, path.slice(7).padStart(5, "0") + ".jpg"), await r.blob()); if (++came % 300 === 0) console.log(came, "frames,", Math.round((Date.now() - start) / 1000), "s"); if (came === all.length) done(); return new Response(); }
  return new Response(Bun.file(join(import.meta.dir, path === "/" ? "index.html" : path)));
} });
const workers = Array.from({ length: Math.min(all.length, Number(process.env.WORKERS ?? 8)) }, (_, i) => Bun.spawn([shell, "--no-first-run", "--disable-background-timer-throttling", `--user-data-dir=${join(out, "chrome" + i)}`, "--remote-debugging-port=0", `http://127.0.0.1:${server.port}/?worker`], { stdout: "ignore", stderr: "ignore" }));
await ready; for (const w of workers) w.kill(); await Promise.all(workers.map(w => w.exited)); server.stop(true);
if (times.length) console.log(out);
else {
  const lost = all.filter(i => !Bun.file(join(out, String(i).padStart(5, "0") + ".jpg")).size); if (lost.length) throw new Error("missing frames: " + lost);
  const r = Bun.spawnSync(["ffmpeg", "-v", "error", "-y", "-framerate", "60", "-i", join(out, "%05d.jpg"), "-i", join(import.meta.dir, "sound.wav"), "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", join(import.meta.dir, "bleed.mp4")], { stderr: "inherit" });
  if (r.exitCode) process.exit(r.exitCode); rmSync(out, { recursive: true });
}
