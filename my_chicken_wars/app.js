(() => {
  const VIBE_LEAD = 0.30; // seconds before each jump / final cashout
  const FREEZE_AT = 10.30; // victory frame (x25.58 + 7 674) before rollback to x1.00
  // Exact action timestamps in my_chicken_wars_blur.mp4 (7 jumps + final cashout)
  const ACTION_TIMES = [1.85, 2.65, 3.85, 5.05, 6.25, 7.35, 8.55, 9.35];

  const stage = document.getElementById('stage');
  const video = document.getElementById('vid');

  let started = false;
  let finished = false;
  const fired = new Set();

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  video.addEventListener('loadedmetadata', () => {
    try { video.currentTime = 0.05; } catch (_) {}
    video.pause();
  });

  function freezeVictory() {
    if (finished) return;
    finished = true;
    video.pause();
    try { video.currentTime = FREEZE_AT; } catch (_) {}
  }

  video.addEventListener('timeupdate', () => {
    if (started && !finished && video.currentTime >= FREEZE_AT) {
      freezeVictory();
    }
  });

  video.addEventListener('ended', () => {
    finished = true;
  });

  stage.addEventListener('pointerdown', (e) => {
    e.preventDefault();

    // Only after video froze on victory frame / ended: reset to 0.05s paused for next take
    if (finished) {
      started = false;
      finished = false;
      fired.clear();
      video.pause();
      try { video.currentTime = 0.05; } catch (_) {}
      return;
    }

    // Ignore ALL taps during playback so actor can freely mimic taps on camera
    if (started) return;

    // 1st tap anywhere: unmute and play continuously until victory freeze-frame
    started = true;
    fired.clear();
    video.muted = false;
    try { video.currentTime = 0.05; } catch (_) {}
    const p = video.play();
    if (p && p.catch) {
      p.catch(() => {
        video.muted = true;
        video.play().catch(() => {});
      });
    }
  });

  function tick() {
    if (started && !finished && !video.paused) {
      const t = video.currentTime;
      if (t >= FREEZE_AT) {
        freezeVictory();
      } else {
        for (let i = 0; i < ACTION_TIMES.length; i++) {
          if (fired.has(i)) continue;
          if (t >= ACTION_TIMES[i] - VIBE_LEAD) {
            fired.add(i);
            if (navigator.vibrate) navigator.vibrate(40);
          }
        }
      }
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();
