// Interactive demo as a grid: the input take on the left, every generated shot beside it, all playing in sync.
// Reuses SCENES / PLOT_LAYOUTS / ASSET from main.js (shared global scope of classic scripts).
(() => {
  const grid = document.getElementById("shot-grid");
  const genWrap = document.getElementById("shot-gen");
  const caption = document.getElementById("shot-caption");
  const legend = document.getElementById("demo-legend");
  if (!grid || !genWrap) return;

  const ORDER = ["cu-a", "cu-b", "ots-b", "ots-a"];
  const inputCell = grid.querySelector(".shot-input");
  const inputVideo = inputCell.querySelector("video");

  // Shot labels checked by eye against Bowen, Grammar of the Shot: CU = head to top of chest, MCU = bottom of frame
  // at mid-chest, MS = waist up, full shot = whole body, OTS = over a foreground shoulder onto the other person.
  // "left"/"right" is where the framed person stands in the input take.
  // Each entry lists the generated shots in display order: [file, label].
  const SHOT_LABELS = {
    up1: [["cu-a", "MCU, left"], ["cu-b", "MCU, right"], ["ots-b", "OTS onto right"], ["ots-a", "OTS onto left"]],
    panda: [["cu-a", "MS, left"], ["cu-b", "MS, right"], ["ots-b", "OTS onto left"], ["ots-a", "OTS onto right"]],
    harry: [["cu-a", "MCU, left"], ["cu-b", "MCU, right"], ["ots-b", "OTS onto left"], ["ots-a", "OTS onto right"]],
    sunshine: [["cu-a", "MCU, left"], ["cu-b", "MCU, right"], ["ots-b", "OTS onto left"], ["ots-a", "OTS onto right"]],
    couch2: [["cu-a", "MCU, left"], ["cu-b", "MS, right"], ["ots-a", "OTS onto left"], ["ots-b", "OTS onto right"]],
    twinpeaks: [["cu-a", "MCU, left"], ["cu-b", "MCU, right"], ["ots-a", "OTS onto left group"], ["ots-b", "OTS onto right group"]],
    lalaland: [["cu-a", "MCU, left"], ["cu-b", "MCU, right"], ["ots-b", "OTS onto left"], ["ots-a", "OTS onto right"]],
    hsm: [["cu-a", "CU, left"], ["cu-b", "CU, right"], ["ots-b", "OTS onto left"], ["ots-a", "OTS onto right"]],
    stagebw: [["cu-b", "MCU, left"], ["cu-a", "MCU, right"], ["ots-b", "OTS onto left"], ["ots-a", "OTS onto right"]],
    singin2: [["ots-a", "Bird's-eye wide shot"], ["ots-b", "Full shot"]],
    couch1: [["ots-a", "Bird's-eye wide shot"], ["ots-b", "Full shot"]],
    blood: [["ots-a", "OTS onto left"], ["ots-b", "OTS onto right"]],
    basterds: [["cu-a", "MCU, left"], ["cu-b", "MCU, right"]],
  };
  // Subtitles for the input take only, from Whisper large-v3-turbo, trimmed to words it was confident about and
  // cut where the clip cuts ("…"). Song scenes show a music cue instead of lyrics.
  const MUSIC = "music";
  const SUBTITLES = {
    up1: [[0.0, 1.34, "If I get it,"], [1.46, 3.84, "I will become a Senior Wilderness…"]],
    panda: [[0.0, 2.7, "You may wish for an apple or an orange,"], [3.12, 3.84, "but you…"]],
    harry: [[0.0, 1.68, "We’re just going to be friends, okay?"], [1.96, 3.48, "Great, friends. It’s the best thing."]],
    sunshine: [[0.0, 1.36, "…looking for my own peace of mind."], [2.16, 3.24, "Don’t assign me yours."]],
    couch2: [[0.0, 0.92, "What’s happened?"]],
    twinpeaks: [[0.0, 1.54, "We challenge you to a rumble."], [1.54, 3.88, "All out, once and for all…"]],
    blood: [[0.0, 1.7, "He’s the smart one."], [2.58, 4.74, "He knew what was there and he found me."]],
    basterds: [[0.0, 2.34, "…particularities to be found. Rest assured, they will be."], [2.34, 4.84, "That is, unless you have something to tell…"]],
    hsm: MUSIC, lalaland: MUSIC, stagebw: MUSIC, singin2: MUSIC, couch1: MUSIC,
  };
  const subEl = document.createElement("div");
  subEl.className = "shot-subtitle";
  subEl.setAttribute("aria-live", "off");
  inputCell.querySelector(".shot-frame").appendChild(subEl);
  function updateSubtitle() {
    const cues = SUBTITLES[scene];
    let text = "";
    if (cues === MUSIC) text = "♪ ♪";
    else if (cues) {
      const t = inputVideo.currentTime;
      const cue = cues.find(([s, e]) => t >= s && t < e + 0.15);
      text = cue ? cue[2] : "";
    }
    if (subEl.textContent !== text) subEl.textContent = text;
    subEl.hidden = !text;
  }
  ["timeupdate", "seeked", "loadeddata", "pause"].forEach((ev) => inputVideo.addEventListener(ev, updateSubtitle));

  const LEGEND_TERMS = {
    CU: "<strong>CU</strong> close-up", MCU: "<strong>MCU</strong> medium close-up", MS: "<strong>MS</strong> medium shot",
    OTS: "<strong>OTS</strong> over-the-shoulder", "Bird's-eye": "<strong>Bird's-eye</strong> camera straight overhead",
    "Full shot": "<strong>Full shot</strong> whole bodies in frame",
  };
  function legendFor(entries) {
    const used = Object.keys(LEGEND_TERMS).filter((k) => entries.some(([, l]) => l.startsWith(k + ",") || l.startsWith(k + " ") || l === k));
    const sides = entries.some(([, l]) => / (left|right)/.test(l)) ? " &nbsp;·&nbsp; left / right: where the framed person stands in the input" : "";
    return used.map((k) => LEGEND_TERMS[k]).join(" &nbsp;·&nbsp; ") + sides;
  }
  let scene = null;
  let playing = false;
  let raf = 0;

  const layoutOf = (id) => PLOT_LAYOUTS[SCENES[id]?.plot || "default"] || PLOT_LAYOUTS.default;
  const labelOf = (id, shot) => layoutOf(id).labels?.[shot] || PLOT_LAYOUTS.default.labels[shot] || shot;
  const src = (id, shot) => `${SCENES[id].base}/${shot}.mp4?${ASSET}`;
  const poster = (id, shot) => `${SCENES[id].base}/${shot === "two-shot" ? "source.jpg" : `${shot}.png`}?${ASSET}`;
  const videos = () => [...grid.querySelectorAll("video")];
  const followers = () => videos().filter((v) => v !== inputVideo);

  let startToken = 0;

  // Seek a video and resolve once the frame at that time is ready.
  function seekTo(v, t) {
    return new Promise((resolve) => {
      if (Math.abs(v.currentTime - t) < 0.001 && v.readyState >= 3) return resolve();
      const done = () => { v.removeEventListener("seeked", done); resolve(); };
      v.addEventListener("seeked", done);
      try { v.currentTime = t; } catch (_) { done(); }
      setTimeout(done, 1500);
    });
  }

  async function setPlaying(on) {
    const token = ++startToken;
    playing = on;
    grid.classList.toggle("is-paused", !on);
    cancelAnimationFrame(raf);
    videos().forEach((v) => { v.pause(); v.playbackRate = 1; });
    // Paused or resuming, first put every view on the input's exact frame.
    const t = inputVideo.currentTime || 0;
    await Promise.all(followers().map((v) => seekTo(v, t)));
    if (!on || token !== startToken) return;
    inputVideo.muted = false; // only the input take carries sound
    const starts = videos().map((v) => v.play().catch(() => null));
    await inputVideo.play().catch(() => { inputVideo.muted = true; return inputVideo.play(); }).catch(() => setPlaying(false));
    await Promise.all(starts);
    if (token === startToken && playing) tick();
  }

  // Keep every generated shot locked to the input's clock (all clips share 25 fps and frame count).
  // Small drift is absorbed by nudging playbackRate (no stutter); only a large gap triggers a seek.
  function tick() {
    cancelAnimationFrame(raf);
    if (!playing) return;
    updateSubtitle();
    const t = inputVideo.currentTime;
    const dur = inputVideo.duration || 0;
    followers().forEach((v) => {
      if (v.readyState < 2 || v.seeking) return;
      let d = v.currentTime - t;
      if (dur && Math.abs(d) > dur / 2) d -= Math.sign(d) * dur; // across the loop point
      if (Math.abs(d) > 0.25) { v.playbackRate = 1; try { v.currentTime = t; } catch (_) {} }
      else v.playbackRate = Math.abs(d) < 0.015 ? 1 : 1 - Math.max(-0.1, Math.min(0.1, d * 2));
      if (v.paused && !inputVideo.paused) v.play().catch(() => {});
    });
    raf = requestAnimationFrame(tick);
  }

  function render(id) {
    if (!SCENES[id] || id === scene) return;
    scene = id;
    setPlaying(false);
    const shots = (SCENES[id].shots || Object.keys(PLOT_LAYOUTS.default.labels)).filter((s) => s !== "two-shot");
    const entries = SHOT_LABELS[id] ||
      ORDER.filter((s) => shots.includes(s)).concat(shots.filter((s) => !ORDER.includes(s))).map((s) => [s, labelOf(id, s)]);
    const ordered = entries.map(([s]) => s);
    const labelFor = Object.fromEntries(entries);
    inputVideo.poster = poster(id, "two-shot");
    inputVideo.src = src(id, "two-shot");
    inputVideo.muted = true;
    inputCell.querySelector(".shot-tag").textContent = "INPUT";
    genWrap.dataset.count = String(ordered.length);
    grid.dataset.count = String(ordered.length);
    genWrap.innerHTML = ordered
      .map(
        (s) => `<figure class="shot-cell" data-shot="${s}">
          <figcaption><span class="shot-tag shot-tag--gen">GENERATED: ${labelFor[s]}</span></figcaption>
          <div class="shot-frame"><video playsinline loop muted preload="auto" poster="${poster(id, s)}" src="${src(id, s)}"></video></div></figure>`
      )
      .join("");
    if (caption) caption.textContent = SCENES[id].title || "";
    updateSubtitle();
    legendHtml = SHOT_LABELS[id] ? legendFor(entries) : layoutOf(id).legend || PLOT_LAYOUTS.default.legend;
    if (legend) legend.innerHTML = legendHtml;
  }

  // Match the input frame's shape to the source clip so the input and the generated block line up.
  inputVideo.addEventListener("loadedmetadata", () => {
    if (inputVideo.videoWidth) grid.style.setProperty("--ar", (inputVideo.videoWidth / inputVideo.videoHeight).toFixed(4));
  });

  // main.js rewrites the legend on resize (old camera-plot code); put ours back afterwards.
  let legendHtml = "";
  window.addEventListener("resize", () => { if (legend && legendHtml) legend.innerHTML = legendHtml; });

  grid.addEventListener("click", () => setPlaying(!playing));
  document.querySelectorAll(".scene-tab[data-scene]").forEach((tab) => tab.addEventListener("click", () => render(tab.dataset.scene)));

  const initial = document.querySelector(".scene-tab.on")?.dataset.scene || window.DEMO_CONFIG?.defaultScene || "up1";
  grid.classList.add("is-paused");
  render(initial);
})();
