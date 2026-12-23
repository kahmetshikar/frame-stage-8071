(() => {
  const CONFIG = {
  "slug": "ar_joker_classic",
  "title": "Joker's Classic",
  "duration": 15.65,
  "manualSpins": {
    "spin1Seek": 0.65,
    "autoPauseAt": 3.75,
    "spin2Seek": 4.05,
    "spinZone": {
      "x": 24,
      "y": 64,
      "w": 52,
      "h": 24
    }
  },
  "checkpoints": [
    {
      "id": "spin_1",
      "label": "Spin 1",
      "tapTime": 0.7,
      "seekTo": 0.65,
      "zone": {
        "x": 36,
        "y": 69,
        "w": 28,
        "h": 12
      }
    },
    {
      "id": "spin_2",
      "label": "Spin 2 (Win)",
      "tapTime": 4.1,
      "seekTo": 4.05,
      "zone": {
        "x": 36,
        "y": 69,
        "w": 28,
        "h": 12
      }
    },
    {
      "id": "big_win",
      "label": "MEGA 3.000.000",
      "tapTime": 10.15,
      "seekTo": 10.05,
      "zone": {
        "x": 15,
        "y": 14,
        "w": 70,
        "h": 18
      }
    }
  ]
};
  const VIBE_LEAD = 0.35; // seconds before key tap

  const video = document.getElementById('vid');
  const topUnlockZone = document.getElementById('topUnlockZone');
  const spinHitZone = document.getElementById('spinHitZone');
  const zonesLayer = document.getElementById('zonesLayer');
  const hudTime = document.getElementById('hudTime');
  const hudNext = document.getElementById('hudNext');
  const cpBar = document.getElementById('cpBar');
  const trainToggle = document.getElementById('trainToggle');
  const cornerTrigger = document.getElementById('cornerTrigger');

  let trainingMode = false;
  let audioUnlocked = false;
  // Manual 2-spin state for AR Jokers:
  // 0 = paused at 0.0s waiting for 1st spin tap
  // 1 = playing 1st spin (will auto-pause at autoPauseAt)
  // 2 = paused at autoPauseAt waiting for 2nd spin tap
  // 3 = playing 2nd spin + MEGA win to end
  let spinState = 0;
  const firedVibe = new Set();

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  // Ensure clean first frame is rendered immediately on pause at 0.0s
  video.addEventListener('loadedmetadata', () => {
    try { video.currentTime = 0.05; } catch (_) {}
    video.pause();
  });

  // Configure invisible Spin hit zone for manual 2-spin games
  if (CONFIG.manualSpins) {
    const sz = CONFIG.manualSpins.spinZone;
    spinHitZone.style.left = sz.x + '%';
    spinHitZone.style.top = sz.y + '%';
    spinHitZone.style.width = sz.w + '%';
    spinHitZone.style.height = sz.h + '%';
    spinHitZone.style.display = 'block';
  }

  // Top 20% invisible zone: fullscreen + unlock audio while keeping video paused
  topUnlockZone.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    const el = document.documentElement;
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    if (!isStandalone && !document.fullscreenElement && el.requestFullscreen) {
      el.requestFullscreen().catch(() => {});
    }
    if (!audioUnlocked) {
      const wasPaused = video.paused;
      const savedTime = video.currentTime;
      video.muted = false;
      const p = video.play();
      if (p && p.then) {
        p.then(() => {
          audioUnlocked = true;
          if (wasPaused) {
            video.pause();
            try { video.currentTime = savedTime; } catch (_) {}
          }
        }).catch(() => {});
      }
    }
  });

  function playFrom(t) {
    video.muted = false;
    try { video.currentTime = t; } catch (_) {}
    const p = video.play();
    if (p && p.catch) {
      p.then(() => { audioUnlocked = true; }).catch(() => {
        video.muted = true;
        video.play().catch(() => {});
      });
    }
  }

  // Manual 2-spin handler on Spin button (clickable on both pauses!)
  spinHitZone.addEventListener('pointerdown', (e) => {
    if (!CONFIG.manualSpins) return;
    e.stopPropagation();
    const ms = CONFIG.manualSpins;
    if (spinState === 0) {
      firedVibe.clear();
      spinState = 1;
      playFrom(ms.spin1Seek);
    } else if (spinState === 2) {
      spinState = 3;
      playFrom(ms.spin2Seek);
    } else if (video.ended || video.currentTime >= CONFIG.duration - 0.25) {
      firedVibe.clear();
      spinState = 0;
      video.pause();
      try { video.currentTime = 0.05; } catch (_) {}
    }
  });

  // Main screen tap for non-manual-spin games (Rocketon, Chicken Wars)
  video.addEventListener('pointerdown', (e) => {
    if (CONFIG.manualSpins) return;
    if (trainingMode) return;
    if (video.paused) {
      if (video.ended || video.currentTime >= CONFIG.duration - 0.25) {
        firedVibe.clear();
        playFrom(0);
      } else {
        playFrom(video.currentTime);
      }
      return;
    }
    const t = video.currentTime;
    const next = CONFIG.checkpoints.find((cp) => cp.tapTime > t + 0.4);
    if (next) {
      playFrom(next.seekTo);
    }
  });

  // Build Training Mode tap zones & checkpoint jump bar
  const zoneEls = [];
  CONFIG.checkpoints.forEach((cp, idx) => {
    const z = document.createElement('div');
    z.className = 'tap-zone';
    z.style.left = cp.zone.x + '%';
    z.style.top = cp.zone.y + '%';
    z.style.width = cp.zone.w + '%';
    z.style.height = cp.zone.h + '%';
    z.innerHTML = `<span class="zone-badge">${idx + 1}. ${cp.label} (${cp.tapTime.toFixed(2)}s)</span>`;
    z.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      jumpTo(cp);
    });
    zonesLayer.appendChild(z);
    zoneEls.push({ el: z, cp });

    const btn = document.createElement('button');
    btn.className = 'cp-btn';
    btn.textContent = `${idx + 1}. ${cp.label}`;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      jumpTo(cp);
    });
    cpBar.appendChild(btn);
  });

  function jumpTo(cp) {
    firedVibe.clear();
    if (CONFIG.manualSpins) {
      spinState = cp.seekTo >= CONFIG.manualSpins.autoPauseAt ? 3 : 1;
    }
    playFrom(cp.seekTo);
  }

  function setTrainingMode(on) {
    trainingMode = on;
    document.body.classList.toggle('training', trainingMode);
    trainToggle.textContent = trainingMode ? 'Training: ON' : 'Training: OFF';
  }

  // Discreet triple-tap top-left corner to toggle Training Mode
  let cornerTaps = 0;
  let cornerTimer = null;
  cornerTrigger.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    cornerTaps++;
    clearTimeout(cornerTimer);
    if (cornerTaps >= 3) {
      cornerTaps = 0;
      setTrainingMode(!trainingMode);
    } else {
      cornerTimer = setTimeout(() => { cornerTaps = 0; }, 600);
    }
  });

  trainToggle.addEventListener('click', (e) => {
    e.stopPropagation();
    setTrainingMode(!trainingMode);
  });

  function tick() {
    const t = video.currentTime || 0;

    // Auto-pause right after 1st spin reels stop (for manual 2nd spin in AR Jokers)
    if (CONFIG.manualSpins && spinState === 1 && !video.paused && t >= CONFIG.manualSpins.autoPauseAt) {
      video.pause();
      try { video.currentTime = CONFIG.manualSpins.autoPauseAt; } catch (_) {}
      spinState = 2;
      if (navigator.vibrate) navigator.vibrate(40);
    }

    if (!video.paused) {
      if (t < 0.15) firedVibe.clear();
      let nextCp = null;
      for (const { el, cp } of zoneEls) {
        const dt = cp.tapTime - t;
        if (dt <= VIBE_LEAD && dt > 0 && !firedVibe.has(cp.id)) {
          firedVibe.add(cp.id);
          if (navigator.vibrate) navigator.vibrate(40);
        }
        const active = dt <= 1.2 && dt >= -0.4;
        el.classList.toggle('active', active);
        if (!nextCp && dt > -0.2) nextCp = { cp, dt };
      }
      if (trainingMode) {
        hudTime.textContent = t.toFixed(2) + 's / ' + CONFIG.duration.toFixed(2) + 's';
        hudNext.textContent = nextCp
          ? `Next: ${nextCp.cp.label} in ${Math.max(0, nextCp.dt).toFixed(2)}s`
          : 'End of clip';
      }
    } else if (trainingMode) {
      const stateLabel = CONFIG.manualSpins
        ? (spinState === 0 ? 'Paused (Tap Spin 1)' : spinState === 2 ? 'Paused (Tap Spin 2)' : 'Paused')
        : 'Paused';
      hudTime.textContent = t.toFixed(2) + 's / ' + CONFIG.duration.toFixed(2) + 's';
      hudNext.textContent = stateLabel;
    }

    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  if (new URLSearchParams(location.search).get('train') === '1') {
    setTrainingMode(true);
  }
})();
