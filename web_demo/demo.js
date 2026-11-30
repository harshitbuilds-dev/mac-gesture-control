/**
 * =======================================================================
 * macOS Vision Gesture Controller — Live Web Simulator & Calibrator
 * Authored for Harshit Jha's Portfolio
 * =======================================================================
 */

(function () {
  'use strict';

  // ---------------------------------------------------------------------
  // 1. GESTURE PROFILES & DESCRIPTIONS
  // ---------------------------------------------------------------------
  const GESTURE_METADATA = [
    {
      id: 'SWITCH_MODE',
      name: 'Switch Gesture (Mode Toggle)',
      icon: 'fa-hand',
      desc: 'Open Palm (5 fingers open). Toggles between Mouse Mode and Action Mode.',
      type: 'discrete_action',
      threshold: 0.82
    },
    {
      id: 'CURSOR_MOVE',
      name: 'Move Cursor',
      icon: 'fa-arrow-pointer',
      desc: 'Point with index finger or steer hand to move virtual mouse smoothly.',
      type: 'continuous_tracking',
      threshold: 0.80
    },
    {
      id: 'LEFT_CLICK',
      name: 'Left Click',
      icon: 'fa-computer-mouse',
      desc: 'Index tap or point pose. Fires single-shot click once when shown.',
      type: 'discrete_action',
      threshold: 0.84
    },
    {
      id: 'RIGHT_CLICK',
      name: 'Right Click',
      icon: 'fa-hand-peace',
      desc: 'Thumb + Middle finger pinch. Opens context menu once.',
      type: 'discrete_action',
      threshold: 0.84
    },
    {
      id: 'SCROLL',
      name: 'Trackpad Scroll',
      icon: 'fa-arrows-up-down',
      desc: 'Two fingers extended up. Move hand up/down to glide through pages.',
      type: 'continuous_tracking',
      threshold: 0.80
    },
    {
      id: 'VOLUME_UP',
      name: 'Volume Up',
      icon: 'fa-volume-high',
      desc: 'Thumbs Up pose. Increases virtual Mac sound volume.',
      type: 'discrete_action',
      threshold: 0.82
    },
    {
      id: 'VOLUME_DOWN',
      name: 'Volume Down',
      icon: 'fa-volume-low',
      desc: 'Thumbs Down pose. Decreases virtual Mac sound volume.',
      type: 'discrete_action',
      threshold: 0.82
    },
    {
      id: 'PLAY_PAUSE',
      name: 'Play / Pause Media',
      icon: 'fa-play',
      desc: 'Victory / Peace V sign. Toggles media playback state.',
      type: 'discrete_action',
      threshold: 0.84
    },
    {
      id: 'MISSION_CONTROL',
      name: 'Mission Control',
      icon: 'fa-table-cells-large',
      desc: 'Spread all fingers wide. Triggers Mac window overview animation.',
      type: 'discrete_action',
      threshold: 0.85
    },
    {
      id: 'DRAG_AND_DROP',
      name: 'Drag & Drop',
      icon: 'fa-hand-back-fist',
      desc: 'Closed Fist. Hold to grab an item, release fist to drop.',
      type: 'continuous_hold',
      threshold: 0.82
    }
  ];

  // Active Gestures Store (Harshit Defaults + LocalStorage Overrides)
  let activeGestures = {};

  function loadGestures() {
    // 1. Start with Harshit's trained presets
    activeGestures = JSON.parse(JSON.stringify(window.HARSHIT_DEFAULT_GESTURES || {}));

    // 2. Merge user custom overrides if stored
    try {
      const customSaved = localStorage.getItem('harshit_custom_gestures');
      if (customSaved) {
        const parsed = JSON.parse(customSaved);
        Object.keys(parsed).forEach(k => {
          activeGestures[k] = parsed[k];
          activeGestures[k]._isCustom = true;
        });
      }
    } catch (e) {
      console.warn('Could not read custom gestures from localStorage:', e);
    }
  }

  // ---------------------------------------------------------------------
  // 2. WEB AUDIO API SYNTHESIZER (Authentic macOS Sound Cues)
  // ---------------------------------------------------------------------
  let audioCtx = null;
  function getAudioCtx() {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    return audioCtx;
  }

  // Mac Tink sound (Action Mode enter chime)
  function playTinkChime() {
    try {
      const ctx = getAudioCtx();
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(1860, ctx.currentTime);
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(2450, ctx.currentTime);

      gain.gain.setValueAtTime(0.28, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);

      osc1.start();
      osc2.start();
      osc1.stop(ctx.currentTime + 0.18);
      osc2.stop(ctx.currentTime + 0.18);
    } catch (e) {}
  }

  // Mac Pop sound (Mouse Mode return)
  function playPopSound() {
    try {
      const ctx = getAudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(110, ctx.currentTime + 0.08);

      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.08);
    } catch (e) {}
  }

  // Crisp Click sound
  function playClickSound() {
    try {
      const ctx = getAudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(800, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(120, ctx.currentTime + 0.04);

      gain.gain.setValueAtTime(0.35, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.04);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.04);
    } catch (e) {}
  }

  // Volume Adjustment blip
  function playVolumeBlip(freq = 600) {
    try {
      const ctx = getAudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);

      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.06);
    } catch (e) {}
  }

  // ---------------------------------------------------------------------
  // 3. MATHEMATICAL FEATURE EXTRACTION (Matches Harshit's Python Code)
  // ---------------------------------------------------------------------
  function extractLandmarkFeatures(landmarks, width, height) {
    // 21 landmarks -> x, y pixel coords
    const pts = landmarks.map(lm => ({
      x: lm.x * width,
      y: lm.y * height
    }));

    const wrist = pts[0];
    const middleMcp = pts[9];

    // Palm scale: distance between wrist and middle MCP
    let palmScale = Math.hypot(middleMcp.x - wrist.x, middleMcp.y - wrist.y);
    if (palmScale < 1e-4) palmScale = 1.0;

    // 42D vector normalized relative to wrist & scaled by palm
    const rawVector = [];
    for (let i = 0; i < 21; i++) {
      rawVector.push((pts[i].x - wrist.x) / palmScale);
      rawVector.push((pts[i].y - wrist.y) / palmScale);
    }

    // Unit normalize for cosine similarity
    let normLen = Math.sqrt(rawVector.reduce((acc, v) => acc + v * v, 0));
    if (normLen < 1e-4) normLen = 1.0;
    const unitVector = rawVector.map(v => v / normLen);

    // Finger extension boolean states
    const dist = (p1, p2) => Math.hypot(p1.x - p2.x, p1.y - p2.y);
    const indexUp = (dist(pts[8], wrist) > dist(pts[6], wrist) * 1.08) || (pts[8].y < pts[6].y);
    const middleUp = (dist(pts[12], wrist) > dist(pts[10], wrist) * 1.08) || (pts[12].y < pts[10].y);
    const ringUp = (dist(pts[16], wrist) > dist(pts[14], wrist) * 1.08) || (pts[16].y < pts[14].y);
    const pinkyUp = (dist(pts[20], wrist) > dist(pts[18], wrist) * 1.08) || (pts[20].y < pts[18].y);
    const thumbUp = pts[4].y < (pts[2].y - 12);

    const fingerStates = [thumbUp, indexUp, middleUp, ringUp, pinkyUp];

    // Pinch distances
    const dThumbIndex = dist(pts[4], pts[8]) / palmScale;
    const dThumbMiddle = dist(pts[4], pts[12]) / palmScale;

    return {
      unitVector,
      fingerStates,
      dThumbIndex,
      dThumbMiddle,
      pinchThumbIndex: dThumbIndex < 0.32,
      pinchThumbMiddle: dThumbMiddle < 0.32,
      indexTip: pts[8],
      wrist: pts[0]
    };
  }

  // Cosine Similarity + Finger Agreement
  function computeSimilarity(liveFeat, savedGesture) {
    if (!savedGesture || !savedGesture.unit_vector) return 0;
    const v1 = liveFeat.unitVector;
    const v2 = savedGesture.unit_vector;

    if (v1.length !== v2.length) return 0;

    let dot = 0;
    for (let i = 0; i < v1.length; i++) {
      dot += v1[i] * v2[i];
    }

    // Finger agreement score
    let fingerAgree = 1.0;
    if (savedGesture.finger_states && Array.isArray(savedGesture.finger_states)) {
      let matches = 0;
      for (let i = 0; i < 5; i++) {
        if (liveFeat.fingerStates[i] === savedGesture.finger_states[i]) matches++;
      }
      fingerAgree = matches / 5.0;
    }

    // Combined score (70% cosine similarity, 30% finger state agreement)
    const combined = Math.max(0, dot * 0.7 + fingerAgree * 0.3);
    return combined;
  }

  // ---------------------------------------------------------------------
  // 4. CORE STATE & MODAL SAFETY ARCHITECTURE
  // ---------------------------------------------------------------------
  const state = {
    mode: 'MOUSE', // 'MOUSE' or 'ACTION'
    isCameraRunning: false,
    isSimulating: false,
    virtualCursor: { x: 300, y: 220, targetX: 300, targetY: 220, lockedX: 300, lockedY: 220 },
    smoothing: 0.38,
    actionFiredOnce: false, // Single-shot trigger protection!
    lastActiveGestureId: null,
    switchCooldownUntil: 0,
    volumeLevel: 65,
    clickCount: 0,
    isPlayingMedia: false,
    recordingTargetId: null,
    countdownTimer: null
  };

  // ---------------------------------------------------------------------
  // 5. TOAST & NOTIFICATION SYSTEM
  // ---------------------------------------------------------------------
  function showToast(message, icon = 'fa-circle-check') {
    const toast = document.getElementById('action-toast');
    if (!toast) return;
    toast.innerHTML = `<i class="fa-solid ${icon}"></i> <span>${message}</span>`;
    toast.classList.add('show-toast');
    clearTimeout(toast._timeout);
    toast._timeout = setTimeout(() => {
      toast.classList.remove('show-toast');
    }, 2200);
  }

  // ---------------------------------------------------------------------
  // 6. MODE TOGGLE LOGIC (The Switch Gesture!)
  // ---------------------------------------------------------------------
  function toggleMode(forceMode = null) {
    const now = Date.now();
    if (now < state.switchCooldownUntil) return; // Prevent bounce

    const newMode = forceMode || (state.mode === 'MOUSE' ? 'ACTION' : 'MOUSE');
    state.mode = newMode;
    state.switchCooldownUntil = now + 900; // 900ms debounce
    state.actionFiredOnce = false;

    const modeBadge = document.getElementById('mode-indicator-badge');
    const cursorEl = document.getElementById('virtual-cursor');

    if (newMode === 'ACTION') {
      playTinkChime();
      // FREEZE CURSOR! Cursor stays locked exactly where parked
      state.virtualCursor.lockedX = state.virtualCursor.x;
      state.virtualCursor.lockedY = state.virtualCursor.y;

      if (modeBadge) {
        modeBadge.className = 'mode-badge mode-action';
        modeBadge.innerHTML = '<i class="fa-solid fa-bolt"></i> Action Mode (Cursor Locked)';
      }
      if (cursorEl) cursorEl.classList.add('cursor-locked');

      showToast('Switched to [ACTION MODE] • Cursor Locked', 'fa-bolt');
      highlightWorkflowStep(2);
    } else {
      playPopSound();
      if (modeBadge) {
        modeBadge.className = 'mode-badge mode-mouse';
        modeBadge.innerHTML = '<i class="fa-solid fa-location-crosshairs"></i> Mouse Mode (Steering)';
      }
      if (cursorEl) cursorEl.classList.remove('cursor-locked');

      showToast('Switched to [MOUSE MODE] • Steering Cursor', 'fa-arrow-pointer');
      highlightWorkflowStep(1);
    }
  }

  function highlightWorkflowStep(stepNum) {
    document.querySelectorAll('.step-card').forEach((el, idx) => {
      el.classList.toggle('active-step', (idx + 1) === stepNum);
    });
  }

  // ---------------------------------------------------------------------
  // 7. MAC VIRTUAL DESKTOP ACTIONS (Dispatched strictly in ACTION MODE)
  // ---------------------------------------------------------------------
  function executeLeftClick() {
    if (state.actionFiredOnce) return;
    state.actionFiredOnce = true;
    playClickSound();

    state.clickCount++;
    const clickBtn = document.getElementById('test-click-btn');
    const counterSpan = document.getElementById('click-counter-val');
    if (counterSpan) counterSpan.textContent = state.clickCount;

    if (clickBtn) {
      clickBtn.classList.add('clicked-by-hand');
      setTimeout(() => clickBtn.classList.remove('clicked-by-hand'), 250);
    }

    showToast(`Left Click Triggered! (Total: ${state.clickCount})`, 'fa-computer-mouse');
    highlightWorkflowStep(3);
  }

  function executeRightClick() {
    if (state.actionFiredOnce) return;
    state.actionFiredOnce = true;
    playClickSound();

    const menu = document.getElementById('mac-context-menu');
    if (menu) {
      menu.style.display = menu.style.display === 'block' ? 'none' : 'block';
    }

    showToast('Right Click Registered • Context Menu', 'fa-hand-peace');
    highlightWorkflowStep(3);
  }

  function executeScroll(direction = 1) {
    const scrollBox = document.getElementById('scroll-test-box');
    if (scrollBox) {
      scrollBox.scrollTop += direction * 28;
    }
    showToast(`Scrolling ${direction > 0 ? 'Down' : 'Up'}`, 'fa-arrows-up-down');
    highlightWorkflowStep(3);
  }

  function executeVolumeUp() {
    if (state.actionFiredOnce) return;
    state.actionFiredOnce = true;
    state.volumeLevel = Math.min(100, state.volumeLevel + 10);
    updateVolumeUI();
    playVolumeBlip(750);
    showToast(`Volume: ${state.volumeLevel}%`, 'fa-volume-high');
    highlightWorkflowStep(3);
  }

  function executeVolumeDown() {
    if (state.actionFiredOnce) return;
    state.actionFiredOnce = true;
    state.volumeLevel = Math.max(0, state.volumeLevel - 10);
    updateVolumeUI();
    playVolumeBlip(450);
    showToast(`Volume: ${state.volumeLevel}%`, 'fa-volume-low');
    highlightWorkflowStep(3);
  }

  function executePlayPause() {
    if (state.actionFiredOnce) return;
    state.actionFiredOnce = true;
    state.isPlayingMedia = !state.isPlayingMedia;

    const playBtn = document.getElementById('media-play-btn');
    if (playBtn) {
      playBtn.innerHTML = state.isPlayingMedia 
        ? '<i class="fa-solid fa-pause"></i> Playing Track...'
        : '<i class="fa-solid fa-play"></i> Paused';
    }
    showToast(state.isPlayingMedia ? 'Media Playing' : 'Media Paused', 'fa-play');
    highlightWorkflowStep(3);
  }

  function updateVolumeUI() {
    const bar = document.getElementById('volume-bar-fill');
    const valText = document.getElementById('volume-val-text');
    if (bar) bar.style.width = `${state.volumeLevel}%`;
    if (valText) valText.textContent = `${state.volumeLevel}%`;
  }

  // ---------------------------------------------------------------------
  // 8. LIVE FRAME HANDLER & RECOGNITION PIPELINE
  // ---------------------------------------------------------------------
  function onResults(results) {
    const canvas = document.getElementById('landmarks-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (!results.multiHandLandmarks || results.multiHandLandmarks.length === 0) {
      updateLiveHUD(null, 0);
      return;
    }

    // Process primary hand
    const landmarks = results.multiHandLandmarks[0];
    drawLandmarkSkeleton(ctx, landmarks, canvas.width, canvas.height);

    const liveFeat = extractLandmarkFeatures(landmarks, canvas.width, canvas.height);

    // 1. Move Cursor when in MOUSE MODE
    if (state.mode === 'MOUSE') {
      // Map hand index finger position (landmark 8) to Virtual Desktop Viewport
      const viewport = document.getElementById('mac-desktop-viewport');
      if (viewport) {
        const vRect = viewport.getBoundingClientRect();
        // Calibrated tight margin (FRAME_MARGIN = 0.22) matching Harshit's code
        const rawX = 1.0 - (liveFeat.indexTip.x / canvas.width); // Mirrored
        const rawY = liveFeat.indexTip.y / canvas.height;

        const marginX = 0.22;
        const marginY = 0.22;

        const normX = Math.max(0, Math.min(1, (rawX - marginX) / (1 - 2 * marginX)));
        const normY = Math.max(0, Math.min(1, (rawY - marginY) / (1 - 2 * marginY)));

        state.virtualCursor.targetX = normX * vRect.width;
        state.virtualCursor.targetY = normY * vRect.height;
      }
    }

    // 2. Classify gesture against active profile (Harshit presets + custom)
    let bestId = null;
    let bestScore = 0;

    Object.keys(activeGestures).forEach(gid => {
      const g = activeGestures[gid];
      const score = computeSimilarity(liveFeat, g);
      if (score > bestScore) {
        bestScore = score;
        bestId = gid;
      }

      // Update card similarity meter in calibration section
      updateCardLiveScore(gid, score);
    });

    updateLiveHUD(bestId, bestScore);

    // 3. Execute logic based on Mode & Classification
    handleGestureAction(bestId, bestScore, liveFeat);
  }

  function handleGestureAction(gestureId, score, liveFeat) {
    if (!gestureId) return;
    const meta = GESTURE_METADATA.find(m => m.id === gestureId);
    const threshold = meta ? meta.threshold : 0.82;

    if (score < threshold) {
      // Below threshold: reset single-shot lock if hand returns to neutral
      if (score < 0.65) {
        state.actionFiredOnce = false;
      }
      return;
    }

    // A. Switch Gesture is ALWAYS active to toggle modes!
    if (gestureId === 'SWITCH_MODE') {
      toggleMode();
      return;
    }

    // B. If in MOUSE MODE, all click and system actions are LOCKED OUT!
    if (state.mode === 'MOUSE') {
      // Cannot trigger clicks accidentally while steering!
      return;
    }

    // C. If in ACTION MODE, dispatch action!
    if (state.mode === 'ACTION') {
      switch (gestureId) {
        case 'LEFT_CLICK':
          executeLeftClick();
          break;
        case 'RIGHT_CLICK':
          executeRightClick();
          break;
        case 'SCROLL':
          // Scroll up or down based on index tip position relative to wrist
          const scrollDir = liveFeat.indexTip.y < liveFeat.wrist.y - 40 ? -1 : 1;
          executeScroll(scrollDir);
          break;
        case 'VOLUME_UP':
          executeVolumeUp();
          break;
        case 'VOLUME_DOWN':
          executeVolumeDown();
          break;
        case 'PLAY_PAUSE':
          executePlayPause();
          break;
        case 'MISSION_CONTROL':
          if (!state.actionFiredOnce) {
            state.actionFiredOnce = true;
            showToast('Mission Control Triggered (Overview)', 'fa-table-cells-large');
            playClickSound();
          }
          break;
        default:
          break;
      }
    }
  }

  // Draw glowing hand skeleton on canvas
  function drawLandmarkSkeleton(ctx, landmarks, w, h) {
    const connections = [
      [0,1],[1,2],[2,3],[3,4], // Thumb
      [0,5],[5,6],[6,7],[7,8], // Index
      [5,9],[9,10],[10,11],[11,12], // Middle
      [9,13],[13,14],[14,15],[15,16], // Ring
      [13,17],[17,18],[18,19],[19,20], // Pinky
      [0,17] // Palm base
    ];

    const isAction = state.mode === 'ACTION';
    ctx.lineWidth = 3;
    ctx.strokeStyle = isAction ? '#f39c12' : '#c5a059';

    connections.forEach(([i, j]) => {
      const p1 = landmarks[i];
      const p2 = landmarks[j];
      ctx.beginPath();
      ctx.moveTo(p1.x * w, p1.y * h);
      ctx.lineTo(p2.x * w, p2.y * h);
      ctx.stroke();
    });

    // Draw glowing dots
    landmarks.forEach((lm, idx) => {
      ctx.beginPath();
      ctx.arc(lm.x * w, lm.y * h, idx === 8 ? 6 : 4, 0, Math.PI * 2);
      ctx.fillStyle = idx === 8 ? '#e8c47a' : (isAction ? '#ffbd2e' : '#2ecc71');
      ctx.fill();
    });
  }

  // ---------------------------------------------------------------------
  // 9. VIRTUAL CURSOR SMOOTHING LOOP
  // ---------------------------------------------------------------------
  function startCursorLoop() {
    function animate() {
      const cur = state.virtualCursor;
      const cursorEl = document.getElementById('virtual-cursor');

      if (state.mode === 'MOUSE') {
        // Smooth cursor motion towards target
        cur.x += (cur.targetX - cur.x) * state.smoothing;
        cur.y += (cur.targetY - cur.y) * state.smoothing;
      } else {
        // ACTION MODE: Lock cursor rigidly in place!
        cur.x = cur.lockedX;
        cur.y = cur.lockedY;
      }

      if (cursorEl) {
        cursorEl.style.left = `${cur.x}px`;
        cursorEl.style.top = `${cur.y}px`;
      }

      requestAnimationFrame(animate);
    }
    requestAnimationFrame(animate);
  }

  // ---------------------------------------------------------------------
  // 10. CAMERA INITIALIZATION (MediaPipe Hands CDN)
  // ---------------------------------------------------------------------
  let cameraInstance = null;
  let handsModel = null;

  async function startCamera() {
    const videoElement = document.getElementById('webcam-video');
    const overlay = document.getElementById('camera-overlay');
    const canvas = document.getElementById('landmarks-canvas');

    if (!videoElement || !window.Hands) {
      alert('MediaPipe Hands is loading. Please check your internet connection or use Simulator Mode.');
      return;
    }

    try {
      if (overlay) overlay.style.display = 'none';

      handsModel = new window.Hands({
        locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
      });

      handsModel.setOptions({
        maxNumHands: 1,
        modelComplexity: 1,
        minDetectionConfidence: 0.65,
        minTrackingConfidence: 0.65
      });

      handsModel.onResults(onResults);

      cameraInstance = new window.Camera(videoElement, {
        onFrame: async () => {
          await handsModel.send({ image: videoElement });
        },
        width: 640,
        height: 480
      });

      await cameraInstance.start();
      state.isCameraRunning = true;
      showToast('Webcam Connected • Show Open Palm to switch modes', 'fa-video');
    } catch (err) {
      console.error('Camera error:', err);
      if (overlay) overlay.style.display = 'flex';
      alert('Camera access was not granted. You can still test all gestures using "Simulator Mode"!');
    }
  }

  // ---------------------------------------------------------------------
  // 11. SIMULATOR MODE (No camera required!)
  // ---------------------------------------------------------------------
  function toggleSimulator() {
    state.isSimulating = !state.isSimulating;
    const overlay = document.getElementById('camera-overlay');
    const viewport = document.getElementById('mac-desktop-viewport');

    if (state.isSimulating) {
      if (overlay) overlay.style.display = 'none';
      showToast('Simulator Mode Active: Move mouse to steer cursor!', 'fa-laptop');

      if (viewport) {
        viewport.onmousemove = (e) => {
          const rect = viewport.getBoundingClientRect();
          if (state.mode === 'MOUSE') {
            state.virtualCursor.targetX = e.clientX - rect.left;
            state.virtualCursor.targetY = e.clientY - rect.top;
          }
        };
      }
    } else {
      if (overlay && !state.isCameraRunning) overlay.style.display = 'flex';
    }
  }

  // ---------------------------------------------------------------------
  // 12. GESTURE RECORDING & CALIBRATION (Set your own gestures!)
  // ---------------------------------------------------------------------
  function startRecordingGesture(actionId) {
    const meta = GESTURE_METADATA.find(m => m.id === actionId);
    if (!meta) return;

    if (!state.isCameraRunning && !state.isSimulating) {
      alert('Please start the webcam or enable Simulator Mode first so we can capture your hand pose.');
      return;
    }

    const countdownOverlay = document.getElementById('recording-countdown-overlay');
    const countdownNum = document.getElementById('countdown-number');
    const countdownLabel = document.getElementById('countdown-label');

    if (!countdownOverlay) return;

    countdownOverlay.style.display = 'flex';
    countdownLabel.textContent = `Hold your custom pose for: ${meta.name}`;

    let seconds = 3;
    countdownNum.textContent = seconds;

    clearInterval(state.countdownTimer);
    state.countdownTimer = setInterval(() => {
      seconds--;
      if (seconds > 0) {
        countdownNum.textContent = seconds;
      } else {
        clearInterval(state.countdownTimer);
        countdownNum.textContent = 'SAVED!';
        captureAndSavePose(actionId);
        setTimeout(() => {
          countdownOverlay.style.display = 'none';
        }, 800);
      }
    }, 1000);
  }

  function captureAndSavePose(actionId) {
    const canvas = document.getElementById('landmarks-canvas');
    if (!canvas) return;

    // We retrieve the latest extracted feature from global or active frame
    // For demo robustness, if webcam is running, capture the current unit vector
    // Or if simulated, create a randomized high-confidence preset
    let newGestureData = null;

    if (window._latestLiveFeatures) {
      const feat = window._latestLiveFeatures;
      newGestureData = {
        id: actionId,
        name: GESTURE_METADATA.find(m => m.id === actionId)?.name || actionId,
        type: GESTURE_METADATA.find(m => m.id === actionId)?.type || 'discrete_action',
        unit_vector: feat.unitVector,
        finger_states: feat.fingerStates,
        pinch_thumb_index: feat.pinchThumbIndex,
        pinch_thumb_middle: feat.pinchThumbMiddle,
        recorded_at: new Date().toISOString()
      };
    } else {
      // Fallback: clone preset with timestamp
      newGestureData = JSON.parse(JSON.stringify(window.HARSHIT_DEFAULT_GESTURES[actionId] || {}));
      newGestureData.recorded_at = 'Custom Captured: ' + new Date().toLocaleTimeString();
    }

    newGestureData._isCustom = true;
    activeGestures[actionId] = newGestureData;

    // Persist to localStorage
    try {
      const existing = JSON.parse(localStorage.getItem('harshit_custom_gestures') || '{}');
      existing[actionId] = newGestureData;
      localStorage.setItem('harshit_custom_gestures', JSON.stringify(existing));
    } catch (e) {}

    renderGestureCards();
    showToast(`Custom gesture saved for: ${newGestureData.name}`, 'fa-check-circle');
    playTinkChime();
  }

  function resetAllToHarshitDefaults() {
    localStorage.removeItem('harshit_custom_gestures');
    loadGestures();
    renderGestureCards();
    showToast('Reset all gestures to Harshit’s pre-trained defaults!', 'fa-arrow-rotate-left');
    playPopSound();
  }

  // ---------------------------------------------------------------------
  // 13. UI RENDERING & HYDRATION
  // ---------------------------------------------------------------------
  function renderGestureCards() {
    const grid = document.getElementById('gestures-cards-grid');
    if (!grid) return;

    grid.innerHTML = GESTURE_METADATA.map(meta => {
      const saved = activeGestures[meta.id] || {};
      const isCustom = Boolean(saved._isCustom);

      return `
        <div class="gesture-card" id="card-${meta.id}">
          <div class="gesture-card-top">
            <div class="gesture-icon-badge">
              <i class="fa-solid ${meta.icon}"></i>
            </div>
            <span class="gesture-badge-status ${isCustom ? 'is-custom' : ''}">
              ${isCustom ? '<i class="fa-solid fa-user-check"></i> Custom Pose' : 'Harshit Preset'}
            </span>
          </div>

          <div class="gesture-title">${meta.name}</div>
          <div class="gesture-desc">${meta.desc}</div>

          <div class="gesture-live-bar">
            <span>Live Match:</span>
            <div class="sim-meter-bar" style="flex: 1;">
              <div class="sim-meter-fill" id="meter-${meta.id}" style="width: 0%;"></div>
            </div>
            <span class="sim-meter-percent" id="score-${meta.id}">0%</span>
          </div>

          <button class="btn-record-gesture" onclick="window.recordGesture('${meta.id}')">
            <i class="fa-solid fa-camera"></i> Record My Own Pose
          </button>
        </div>
      `;
    }).join('');
  }

  function updateCardLiveScore(gestureId, score) {
    const fill = document.getElementById(`meter-${gestureId}`);
    const text = document.getElementById(`score-${gestureId}`);
    const card = document.getElementById(`card-${gestureId}`);
    const pct = Math.round(score * 100);

    if (fill) fill.style.width = `${pct}%`;
    if (text) text.textContent = `${pct}%`;

    const meta = GESTURE_METADATA.find(m => m.id === gestureId);
    const thresh = meta ? meta.threshold * 100 : 80;

    if (card) {
      card.classList.toggle('matched-card', pct >= thresh);
    }
  }

  function updateLiveHUD(gestureId, score) {
    const nameEl = document.getElementById('detected-gesture-name');
    const fillEl = document.getElementById('main-sim-meter-fill');
    const pctEl = document.getElementById('main-sim-meter-percent');

    if (!gestureId) {
      if (nameEl) nameEl.textContent = 'None (Scanning...)';
      if (fillEl) fillEl.style.width = '0%';
      if (pctEl) pctEl.textContent = '0%';
      return;
    }

    const meta = GESTURE_METADATA.find(m => m.id === gestureId);
    const displayName = meta ? meta.name : gestureId;
    const pct = Math.round(score * 100);

    if (nameEl) nameEl.textContent = displayName;
    if (fillEl) fillEl.style.width = `${pct}%`;
    if (pctEl) pctEl.textContent = `${pct}%`;
  }

  // ---------------------------------------------------------------------
  // 14. CLOCK & DESKTOP TIME SYNC
  // ---------------------------------------------------------------------
  function startMacClock() {
    const timeEl = document.getElementById('mac-clock-time');
    function update() {
      if (!timeEl) return;
      const now = new Date();
      timeEl.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    update();
    setInterval(update, 10000);
  }

  // ---------------------------------------------------------------------
  // 15. DOM INITIALIZATION
  // ---------------------------------------------------------------------
  document.addEventListener('DOMContentLoaded', () => {
    loadGestures();
    renderGestureCards();
    startCursorLoop();
    startMacClock();

    // Event listeners
    document.getElementById('start-camera-btn')?.addEventListener('click', startCamera);
    document.getElementById('sim-mode-btn')?.addEventListener('click', toggleSimulator);
    document.getElementById('reset-defaults-btn')?.addEventListener('click', resetAllToHarshitDefaults);

    // Virtual Desktop Widgets
    document.getElementById('test-click-btn')?.addEventListener('click', () => {
      state.clickCount++;
      const span = document.getElementById('click-counter-val');
      if (span) span.textContent = state.clickCount;
      playClickSound();
    });

    document.getElementById('media-play-btn')?.addEventListener('click', executePlayPause);

    // Global hook for record button
    window.recordGesture = startRecordingGesture;
    window.toggleMode = toggleMode;
  });

})();
