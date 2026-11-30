/**
 * =======================================================================
 * macOS Vision Gesture Controller — Live Web Simulator & Calibrator
 * Fast, Low-Latency Web Engine for Harshit Jha's Portfolio
 * =======================================================================
 */

(function () {
  'use strict';

  // ---------------------------------------------------------------------
  // 1. GESTURE PROFILES & METADATA
  // ---------------------------------------------------------------------
  const GESTURE_METADATA = [
    {
      id: 'SWITCH_MODE',
      name: 'Switch Gesture (Mode Toggle)',
      icon: 'fa-hand',
      desc: 'Open Palm (5 fingers open). Toggles between Mouse Mode and Action Mode.',
      type: 'discrete_action',
      threshold: 0.75
    },
    {
      id: 'CURSOR_MOVE',
      name: 'Move Cursor',
      icon: 'fa-arrow-pointer',
      desc: 'Point with index finger or steer hand to move virtual mouse smoothly.',
      type: 'continuous_tracking',
      threshold: 0.72
    },
    {
      id: 'LEFT_CLICK',
      name: 'Left Click',
      icon: 'fa-computer-mouse',
      desc: 'Index tap or point pose (or Pinch index+thumb). Fires single-shot click.',
      type: 'discrete_action',
      threshold: 0.76
    },
    {
      id: 'RIGHT_CLICK',
      name: 'Right Click',
      icon: 'fa-hand-peace',
      desc: 'Thumb + Middle finger pinch. Opens context menu once.',
      type: 'discrete_action',
      threshold: 0.76
    },
    {
      id: 'SCROLL',
      name: 'Trackpad Scroll',
      icon: 'fa-arrows-up-down',
      desc: 'Two fingers extended up. Move hand up/down to glide through pages.',
      type: 'continuous_tracking',
      threshold: 0.74
    },
    {
      id: 'VOLUME_UP',
      name: 'Volume Up',
      icon: 'fa-volume-high',
      desc: 'Thumbs Up pose. Increases virtual Mac sound volume.',
      type: 'discrete_action',
      threshold: 0.76
    },
    {
      id: 'VOLUME_DOWN',
      name: 'Volume Down',
      icon: 'fa-volume-low',
      desc: 'Thumbs Down pose. Decreases virtual Mac sound volume.',
      type: 'discrete_action',
      threshold: 0.76
    },
    {
      id: 'PLAY_PAUSE',
      name: 'Play / Pause Media',
      icon: 'fa-play',
      desc: 'Victory / Peace V sign. Toggles media playback state.',
      type: 'discrete_action',
      threshold: 0.76
    },
    {
      id: 'MISSION_CONTROL',
      name: 'Mission Control',
      icon: 'fa-table-cells-large',
      desc: 'Spread all fingers wide. Triggers Mac window overview animation.',
      type: 'discrete_action',
      threshold: 0.78
    },
    {
      id: 'DRAG_AND_DROP',
      name: 'Drag & Drop',
      icon: 'fa-hand-back-fist',
      desc: 'Closed Fist. Hold to grab an item, release fist to drop.',
      type: 'continuous_hold',
      threshold: 0.76
    }
  ];

  let activeGestures = {};

  function loadGestures() {
    const defaults = window.HARSHIT_DEFAULT_GESTURES || (typeof HARSHIT_DEFAULT_GESTURES !== 'undefined' ? HARSHIT_DEFAULT_GESTURES : {});
    activeGestures = JSON.parse(JSON.stringify(defaults || {}));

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
      console.warn('Could not read custom gestures:', e);
    }
  }

  // ---------------------------------------------------------------------
  // 2. SYNTHESIZED AUDIO CUES (macOS Tink / Pop / Click)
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

      gain.gain.setValueAtTime(0.25, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);

      osc1.start();
      osc2.start();
      osc1.stop(ctx.currentTime + 0.16);
      osc2.stop(ctx.currentTime + 0.16);
    } catch (e) {}
  }

  function playPopSound() {
    try {
      const ctx = getAudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(120, ctx.currentTime + 0.07);

      gain.gain.setValueAtTime(0.28, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.07);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.07);
    } catch (e) {}
  }

  function playClickSound() {
    try {
      const ctx = getAudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(850, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(150, ctx.currentTime + 0.035);

      gain.gain.setValueAtTime(0.35, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.035);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.035);
    } catch (e) {}
  }

  function playVolumeBlip(freq = 600) {
    try {
      const ctx = getAudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);

      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.05);
    } catch (e) {}
  }

  // ---------------------------------------------------------------------
  // 3. FAST FEATURE EXTRACTION & ROBUST RECOGNITION
  // ---------------------------------------------------------------------
  function dist(p1, p2) {
    return Math.hypot(p1.x - p2.x, p1.y - p2.y);
  }

  function extractFeatures(landmarks, width, height) {
    const pts = landmarks.map(lm => ({
      x: lm.x * width,
      y: lm.y * height
    }));

    const wrist = pts[0];
    const thumbTip = pts[4];
    const thumbMcp = pts[2];
    const indexTip = pts[8];
    const indexPip = pts[6];
    const middleTip = pts[12];
    const middlePip = pts[10];
    const middleMcp = pts[9];
    const ringTip = pts[16];
    const ringPip = pts[14];
    const pinkyTip = pts[20];
    const pinkyPip = pts[18];

    let palmScale = dist(middleMcp, wrist);
    if (palmScale < 1e-4) palmScale = 1.0;

    // 42D normalized vector relative to wrist
    const rawVector = [];
    for (let i = 0; i < 21; i++) {
      rawVector.push((pts[i].x - wrist.x) / palmScale);
      rawVector.push((pts[i].y - wrist.y) / palmScale);
    }

    let normLen = Math.sqrt(rawVector.reduce((a, b) => a + b * b, 0));
    if (normLen < 1e-4) normLen = 1.0;
    const unitVector = rawVector.map(v => v / normLen);

    // Finger extensions (Direct Rule-Based Logic from Harshit's mac_gesture_control.py)
    const indexUp = Boolean((dist(wrist, indexTip) > dist(wrist, indexPip) * 1.08) || (indexTip.y < indexPip.y));
    const middleUp = Boolean((dist(wrist, middleTip) > dist(wrist, middlePip) * 1.08) || (middleTip.y < middlePip.y));
    const ringUp = Boolean((dist(wrist, ringTip) > dist(wrist, ringPip) * 1.08) || (ringTip.y < ringPip.y));
    const pinkyUp = Boolean((dist(wrist, pinkyTip) > dist(wrist, pinkyPip) * 1.08) || (pinkyTip.y < pinkyPip.y));
    const thumbUp = Boolean(thumbTip.y < thumbMcp.y - 12);

    const fingerStates = [thumbUp, indexUp, middleUp, ringUp, pinkyUp];

    // Pinches
    const dThumbIndex = dist(thumbTip, indexTip) / palmScale;
    const dThumbMiddle = dist(thumbTip, middleTip) / palmScale;
    const dIndexMiddle = dist(indexTip, middleTip) / palmScale;

    const isThumbIndexPinch = dThumbIndex < 0.28;
    const isThumbMiddlePinch = dThumbMiddle < 0.28;

    return {
      pts,
      unitVector,
      fingerStates,
      indexTip,
      middleMcp,
      wrist,
      thumbTip,
      isThumbIndexPinch,
      isThumbMiddlePinch,
      dIndexMiddle,
      indexUp,
      middleUp,
      ringUp,
      pinkyUp,
      thumbUp,
      palmScale
    };
  }

  // Hybrid Classifier: Rules + Vector Match
  function classifyGesture(feat) {
    const { indexUp, middleUp, ringUp, pinkyUp, thumbUp, isThumbIndexPinch, isThumbMiddlePinch, dIndexMiddle } = feat;

    // 1. OPEN_PALM / SWITCH_MODE (All 5 fingers extended)
    if (indexUp && middleUp && ringUp && pinkyUp && !isThumbIndexPinch) {
      return { id: 'SWITCH_MODE', score: 0.95 };
    }

    // 2. POINTING / LEFT_CLICK (Index extended, others curled, OR thumb-index pinch)
    if ((indexUp && !middleUp && !ringUp && !pinkyUp) || isThumbIndexPinch) {
      return { id: 'LEFT_CLICK', score: 0.92 };
    }

    // 3. THUMB + MIDDLE PINCH (Right Click)
    if (isThumbMiddlePinch && !isThumbIndexPinch) {
      return { id: 'RIGHT_CLICK', score: 0.92 };
    }

    // 4. TWO FINGERS UP (Scroll)
    if (indexUp && middleUp && !ringUp && !pinkyUp && !isThumbIndexPinch && dIndexMiddle < 0.35) {
      return { id: 'SCROLL', score: 0.90 };
    }

    // 5. PEACE SIGN (V) (Play / Pause)
    if (indexUp && middleUp && !ringUp && !pinkyUp && dIndexMiddle >= 0.35) {
      return { id: 'PLAY_PAUSE', score: 0.90 };
    }

    // 6. THUMBS UP / DOWN (Volume)
    if (!indexUp && !middleUp && !ringUp && !pinkyUp) {
      if (feat.thumbTip.y < feat.middleMcp.y - 20) {
        return { id: 'VOLUME_UP', score: 0.88 };
      }
      if (feat.thumbTip.y > feat.wrist.y + 15) {
        return { id: 'VOLUME_DOWN', score: 0.88 };
      }
      return { id: 'DRAG_AND_DROP', score: 0.85 }; // Closed fist
    }

    // 7. Check Custom Recorded Gestures via Vector Cosine Similarity
    let bestCustomId = null;
    let bestCustomScore = 0;

    Object.keys(activeGestures).forEach(gid => {
      const g = activeGestures[gid];
      if (!g.unit_vector) return;
      let dot = 0;
      for (let i = 0; i < feat.unitVector.length; i++) {
        dot += feat.unitVector[i] * g.unit_vector[i];
      }
      let matches = 0;
      if (g.finger_states) {
        for (let i = 0; i < 5; i++) {
          if (feat.fingerStates[i] === g.finger_states[i]) matches++;
        }
      }
      const score = Math.max(0, dot * 0.7 + (matches / 5.0) * 0.3);
      if (score > bestCustomScore) {
        bestCustomScore = score;
        bestCustomId = gid;
      }
    });

    if (bestCustomScore >= 0.74 && bestCustomId) {
      return { id: bestCustomId, score: bestCustomScore };
    }

    // Default tracking pose
    return { id: 'CURSOR_MOVE', score: 0.70 };
  }

  // ---------------------------------------------------------------------
  // 4. APPLICATION STATE & MODAL SAFETY ARCHITECTURE
  // ---------------------------------------------------------------------
  const state = {
    mode: 'MOUSE', // 'MOUSE' or 'ACTION'
    isCameraRunning: false,
    isSimulating: false,
    virtualCursor: { x: 320, y: 220, targetX: 320, targetY: 220, lockedX: 320, lockedY: 220 },
    smoothing: 0.45,
    actionFiredOnce: false, // Single-shot trigger lock
    switchCooldownUntil: 0,
    volumeLevel: 65,
    clickCount: 0,
    isPlayingMedia: false,
    countdownTimer: null,
    latestFeatures: null
  };

  // ---------------------------------------------------------------------
  // 5. TOAST & SOUND FEEDBACK
  // ---------------------------------------------------------------------
  function showToast(message, icon = 'fa-circle-check') {
    const toast = document.getElementById('action-toast');
    if (!toast) return;
    toast.innerHTML = `<i class="fa-solid ${icon}"></i> <span>${message}</span>`;
    toast.classList.add('show-toast');
    clearTimeout(toast._timeout);
    toast._timeout = setTimeout(() => {
      toast.classList.remove('show-toast');
    }, 2000);
  }

  // ---------------------------------------------------------------------
  // 6. MODE TOGGLE (Switch Gesture)
  // ---------------------------------------------------------------------
  function toggleMode(forceMode = null) {
    const now = Date.now();
    if (now < state.switchCooldownUntil) return;

    const newMode = forceMode || (state.mode === 'MOUSE' ? 'ACTION' : 'MOUSE');
    state.mode = newMode;
    state.switchCooldownUntil = now + 800; // 800ms debounce
    state.actionFiredOnce = false;

    const modeBadge = document.getElementById('mode-indicator-badge');
    const cursorEl = document.getElementById('virtual-cursor');

    if (newMode === 'ACTION') {
      playTinkChime();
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
  // 7. VIRTUAL DESKTOP ACTIONS (Left Click / Right Click / Scroll)
  // ---------------------------------------------------------------------
  function triggerLeftClick() {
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

    // Cursor click ripple effect
    createClickRipple(state.virtualCursor.x, state.virtualCursor.y);

    showToast(`Left Click Triggered! (Total: ${state.clickCount})`, 'fa-computer-mouse');
    highlightWorkflowStep(3);
  }

  function triggerRightClick() {
    if (state.actionFiredOnce) return;
    state.actionFiredOnce = true;
    playClickSound();

    const menu = document.getElementById('mac-context-menu');
    if (menu) {
      menu.style.display = menu.style.display === 'block' ? 'none' : 'block';
    }

    createClickRipple(state.virtualCursor.x, state.virtualCursor.y, '#e8c47a');
    showToast('Right Click Triggered • Context Menu', 'fa-hand-peace');
    highlightWorkflowStep(3);
  }

  function triggerScroll(dir = 1) {
    const scrollBox = document.getElementById('scroll-test-box');
    if (scrollBox) {
      scrollBox.scrollTop += dir * 28;
    }
    showToast(`Scrolling ${dir > 0 ? 'Down' : 'Up'}`, 'fa-arrows-up-down');
    highlightWorkflowStep(3);
  }

  function triggerVolume(delta) {
    if (state.actionFiredOnce) return;
    state.actionFiredOnce = true;
    state.volumeLevel = Math.max(0, Math.min(100, state.volumeLevel + delta));

    const bar = document.getElementById('volume-bar-fill');
    const txt = document.getElementById('volume-val-text');
    if (bar) bar.style.width = `${state.volumeLevel}%`;
    if (txt) txt.textContent = `${state.volumeLevel}%`;

    playVolumeBlip(delta > 0 ? 750 : 420);
    showToast(`Volume: ${state.volumeLevel}%`, delta > 0 ? 'fa-volume-high' : 'fa-volume-low');
    highlightWorkflowStep(3);
  }

  function createClickRipple(x, y, color = '#2ecc71') {
    const viewport = document.getElementById('mac-desktop-viewport');
    if (!viewport) return;
    const rip = document.createElement('div');
    rip.style.cssText = `
      position: absolute;
      left: ${x}px;
      top: ${y}px;
      width: 32px;
      height: 32px;
      border-radius: 50%;
      border: 2px solid ${color};
      box-shadow: 0 0 12px ${color};
      transform: translate(-50%, -50%) scale(0.2);
      pointer-events: none;
      z-index: 120;
      transition: transform 0.3s ease-out, opacity 0.3s ease-out;
      opacity: 1;
    `;
    viewport.appendChild(rip);
    requestAnimationFrame(() => {
      rip.style.transform = 'translate(-50%, -50%) scale(1.6)';
      rip.style.opacity = '0';
    });
    setTimeout(() => rip.remove(), 350);
  }

  // ---------------------------------------------------------------------
  // 8. MEDIAPIPE FRAME PROCESSING (Optimized & Fast!)
  // ---------------------------------------------------------------------
  function onResults(results) {
    const canvas = document.getElementById('landmarks-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (!results.multiHandLandmarks || results.multiHandLandmarks.length === 0) {
      updateLiveHUD(null, 0);
      state.latestFeatures = null;
      return;
    }

    const landmarks = results.multiHandLandmarks[0];
    drawHandSkeleton(ctx, landmarks, canvas.width, canvas.height);

    const feat = extractFeatures(landmarks, canvas.width, canvas.height);
    state.latestFeatures = feat;
    window._latestLiveFeatures = feat;

    // 1. Cursor Steering in MOUSE MODE
    if (state.mode === 'MOUSE') {
      const viewport = document.getElementById('mac-desktop-viewport');
      if (viewport) {
        const vRect = viewport.getBoundingClientRect();
        // Mirrored coordinate mapping with 0.18 boundary padding for effortless reach
        const rawX = 1.0 - (feat.indexTip.x / canvas.width);
        const rawY = feat.indexTip.y / canvas.height;

        const margin = 0.18;
        const normX = Math.max(0, Math.min(1, (rawX - margin) / (1 - 2 * margin)));
        const normY = Math.max(0, Math.min(1, (rawY - margin) / (1 - 2 * margin)));

        state.virtualCursor.targetX = normX * vRect.width;
        state.virtualCursor.targetY = normY * vRect.height;
      }
    }

    // 2. Classify gesture
    const recognized = classifyGesture(feat);
    updateLiveHUD(recognized.id, recognized.score);

    // Update calibration meters
    updateCardLiveScore(recognized.id, recognized.score);

    // 3. Dispatch action
    dispatchGestureEvent(recognized.id, recognized.score, feat);
  }

  function dispatchGestureEvent(gestureId, score, feat) {
    if (!gestureId) return;

    // A. Switch Gesture is ALWAYS enabled to switch between Mouse & Action Mode!
    if (gestureId === 'SWITCH_MODE') {
      toggleMode();
      return;
    }

    // B. Direct Left Click via Thumb-Index Pinch works EVEN in Mouse Mode!
    if (feat.isThumbIndexPinch) {
      triggerLeftClick();
      return;
    }

    // Reset single-shot trigger lock if hand returns to neutral / open
    if (score < 0.65 || gestureId === 'CURSOR_MOVE') {
      state.actionFiredOnce = false;
    }

    // C. Action Mode Triggers (Cursor is frozen, actions armed)
    if (state.mode === 'ACTION') {
      switch (gestureId) {
        case 'LEFT_CLICK':
          triggerLeftClick();
          break;
        case 'RIGHT_CLICK':
          triggerRightClick();
          break;
        case 'SCROLL':
          const scrollDir = feat.indexTip.y < feat.wrist.y - 30 ? -1 : 1;
          triggerScroll(scrollDir);
          break;
        case 'VOLUME_UP':
          triggerVolume(10);
          break;
        case 'VOLUME_DOWN':
          triggerVolume(-10);
          break;
        case 'PLAY_PAUSE':
          if (!state.actionFiredOnce) {
            state.actionFiredOnce = true;
            state.isPlayingMedia = !state.isPlayingMedia;
            const playBtn = document.getElementById('media-play-btn');
            if (playBtn) {
              playBtn.innerHTML = state.isPlayingMedia 
                ? '<i class="fa-solid fa-pause"></i> Playing Track...'
                : '<i class="fa-solid fa-play"></i> Paused';
            }
            showToast(state.isPlayingMedia ? 'Playing' : 'Paused', 'fa-play');
          }
          break;
        case 'MISSION_CONTROL':
          if (!state.actionFiredOnce) {
            state.actionFiredOnce = true;
            showToast('Mission Control Window Overview', 'fa-table-cells-large');
            playClickSound();
          }
          break;
        default:
          break;
      }
    }
  }

  function drawHandSkeleton(ctx, landmarks, w, h) {
    const connections = [
      [0,1],[1,2],[2,3],[3,4],
      [0,5],[5,6],[6,7],[7,8],
      [5,9],[9,10],[10,11],[11,12],
      [9,13],[13,14],[14,15],[15,16],
      [13,17],[17,18],[18,19],[19,20],
      [0,17]
    ];

    const isAction = state.mode === 'ACTION';
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = isAction ? '#f39c12' : '#c5a059';

    connections.forEach(([i, j]) => {
      const p1 = landmarks[i];
      const p2 = landmarks[j];
      ctx.beginPath();
      ctx.moveTo(p1.x * w, p1.y * h);
      ctx.lineTo(p2.x * w, p2.y * h);
      ctx.stroke();
    });

    landmarks.forEach((lm, idx) => {
      ctx.beginPath();
      ctx.arc(lm.x * w, lm.y * h, idx === 8 ? 6 : 3.5, 0, Math.PI * 2);
      ctx.fillStyle = idx === 8 ? '#e8c47a' : (isAction ? '#ffbd2e' : '#2ecc71');
      ctx.fill();
    });
  }

  // ---------------------------------------------------------------------
  // 9. SMOOTH CURSOR LOOP
  // ---------------------------------------------------------------------
  function startCursorLoop() {
    function animate() {
      const cur = state.virtualCursor;
      const cursorEl = document.getElementById('virtual-cursor');

      if (state.mode === 'MOUSE') {
        cur.x += (cur.targetX - cur.x) * state.smoothing;
        cur.y += (cur.targetY - cur.y) * state.smoothing;
      } else {
        // ACTION MODE: Frozen on target!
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
  // 10. LIGHTWEIGHT & FAST CAMERA PIPELINE
  // ---------------------------------------------------------------------
  let cameraInstance = null;
  let handsModel = null;
  let isProcessingFrame = false;

  async function startCamera() {
    const videoElement = document.getElementById('webcam-video');
    const overlay = document.getElementById('camera-overlay');

    if (!videoElement || !window.Hands) {
      alert('MediaPipe Hands is initializing. Please wait a moment or try Simulator Mode.');
      return;
    }

    try {
      if (overlay) overlay.style.display = 'none';

      // Use modelComplexity: 0 (Lite model for fast, smooth web performance!)
      handsModel = new window.Hands({
        locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
      });

      handsModel.setOptions({
        maxNumHands: 1,
        modelComplexity: 0, // 0 = LITE (Fast, high FPS!)
        minDetectionConfidence: 0.55,
        minTrackingConfidence: 0.55
      });

      handsModel.onResults(onResults);

      // Frame-dropping lock prevents queue buildup and latency!
      cameraInstance = new window.Camera(videoElement, {
        onFrame: async () => {
          if (isProcessingFrame) return; // Drop frame if previous is still computing!
          isProcessingFrame = true;
          try {
            await handsModel.send({ image: videoElement });
          } catch (e) {
            console.warn(e);
          } finally {
            isProcessingFrame = false;
          }
        },
        width: 480,
        height: 360
      });

      await cameraInstance.start();
      state.isCameraRunning = true;
      showToast('Camera Connected (High FPS Lite Model)', 'fa-video');
    } catch (err) {
      console.error('Camera start error:', err);
      if (overlay) overlay.style.display = 'flex';
      alert('Could not start webcam. You can use "Simulator Mode" to test all features with your mouse!');
    }
  }

  // ---------------------------------------------------------------------
  // 11. RECORD & SAVE CUSTOM GESTURES (Bug Fixed!)
  // ---------------------------------------------------------------------
  function startRecordingGesture(actionId) {
    const meta = GESTURE_METADATA.find(m => m.id === actionId);
    if (!meta) return;

    const overlay = document.getElementById('recording-countdown-overlay');
    const numEl = document.getElementById('countdown-number');
    const labelEl = document.getElementById('countdown-label');

    if (!overlay) return;

    overlay.style.display = 'flex';
    labelEl.textContent = `Hold your custom pose for: ${meta.name}`;

    let seconds = 3;
    numEl.textContent = seconds;

    clearInterval(state.countdownTimer);
    state.countdownTimer = setInterval(() => {
      seconds--;
      if (seconds > 0) {
        numEl.textContent = seconds;
      } else {
        clearInterval(state.countdownTimer);
        numEl.textContent = 'SAVED!';
        try {
          saveCurrentPose(actionId);
        } catch (err) {
          console.error('Error saving pose:', err);
        } finally {
          setTimeout(() => {
            overlay.style.display = 'none';
          }, 600);
        }
      }
    }, 1000);
  }

  function cancelRecording() {
    clearInterval(state.countdownTimer);
    const overlay = document.getElementById('recording-countdown-overlay');
    if (overlay) overlay.style.display = 'none';
    showToast('Recording Cancelled', 'fa-xmark');
  }

  function saveCurrentPose(actionId) {
    const feat = state.latestFeatures || window._latestLiveFeatures;
    let newGestureData = null;

    if (feat && feat.unitVector) {
      newGestureData = {
        id: actionId,
        name: GESTURE_METADATA.find(m => m.id === actionId)?.name || actionId,
        type: 'discrete_action',
        unit_vector: feat.unitVector,
        finger_states: feat.fingerStates,
        pinch_thumb_index: feat.isThumbIndexPinch,
        pinch_thumb_middle: feat.isThumbMiddlePinch,
        recorded_at: new Date().toLocaleTimeString()
      };
    } else {
      // Fallback: use existing default preset
      const defaults = window.HARSHIT_DEFAULT_GESTURES || {};
      newGestureData = JSON.parse(JSON.stringify(defaults[actionId] || {}));
      newGestureData.recorded_at = 'Calibrated ' + new Date().toLocaleTimeString();
    }

    newGestureData._isCustom = true;
    activeGestures[actionId] = newGestureData;

    try {
      const existing = JSON.parse(localStorage.getItem('harshit_custom_gestures') || '{}');
      existing[actionId] = newGestureData;
      localStorage.setItem('harshit_custom_gestures', JSON.stringify(existing));
    } catch (e) {}

    renderGestureCards();
    showToast(`Custom Pose Saved: ${newGestureData.name}`, 'fa-check');
    playTinkChime();
  }

  function resetAllToHarshitDefaults() {
    localStorage.removeItem('harshit_custom_gestures');
    loadGestures();
    renderGestureCards();
    showToast('Reset to Harshit’s pre-trained defaults!', 'fa-arrow-rotate-left');
    playPopSound();
  }

  // ---------------------------------------------------------------------
  // 12. UI RENDERING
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
              ${isCustom ? '<i class="fa-solid fa-user-check"></i> Custom Active' : 'Harshit Preset'}
            </span>
          </div>

          <div class="gesture-title">${meta.name}</div>
          <div class="gesture-desc">${meta.desc}</div>

          <div class="gesture-live-bar">
            <span>Match:</span>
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
    if (!gestureId) return;
    const fill = document.getElementById(`meter-${gestureId}`);
    const text = document.getElementById(`score-${gestureId}`);
    const card = document.getElementById(`card-${gestureId}`);
    const pct = Math.round(score * 100);

    if (fill) fill.style.width = `${pct}%`;
    if (text) text.textContent = `${pct}%`;

    const meta = GESTURE_METADATA.find(m => m.id === gestureId);
    const thresh = meta ? meta.threshold * 100 : 75;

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

  function toggleSimulator() {
    state.isSimulating = !state.isSimulating;
    const overlay = document.getElementById('camera-overlay');
    const viewport = document.getElementById('mac-desktop-viewport');

    if (state.isSimulating) {
      if (overlay) overlay.style.display = 'none';
      showToast('Simulator Mode Active: Move your mouse inside the Mac window!', 'fa-laptop');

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
  // 13. DOM READY
  // ---------------------------------------------------------------------
  document.addEventListener('DOMContentLoaded', () => {
    loadGestures();
    renderGestureCards();
    startCursorLoop();

    // Clock
    const timeEl = document.getElementById('mac-clock-time');
    const updateTime = () => {
      if (timeEl) timeEl.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    };
    updateTime();
    setInterval(updateTime, 10000);

    // Event Handlers
    document.getElementById('start-camera-btn')?.addEventListener('click', startCamera);
    document.getElementById('sim-mode-btn')?.addEventListener('click', toggleSimulator);
    document.getElementById('reset-defaults-btn')?.addEventListener('click', resetAllToHarshitDefaults);
    document.getElementById('cancel-countdown-btn')?.addEventListener('click', cancelRecording);

    // Clickable Mode Badge in HUD
    document.getElementById('mode-indicator-badge')?.addEventListener('click', () => toggleMode());

    // Keyboard shortcut 'M' for mode toggle
    window.addEventListener('keydown', (e) => {
      if (e.key === 'm' || e.key === 'M') {
        toggleMode();
      }
    });

    // Test buttons in Mac window
    document.getElementById('test-click-btn')?.addEventListener('click', triggerLeftClick);
    document.getElementById('right-click-zone')?.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      triggerRightClick();
    });

    // Global hooks
    window.recordGesture = startRecordingGesture;
    window.cancelRecording = cancelRecording;
    window.toggleMode = toggleMode;
  });

})();
