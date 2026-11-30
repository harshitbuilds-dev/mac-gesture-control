# 🖐️ Mac Hand Gesture Control & Custom Trainer

Control your macOS cursor, mouse clicks, scrolling, and system features using hand gestures via your webcam with MediaPipe and native Apple Quartz / CoreGraphics.

---

## ⚡ Performance & Sensitivity Upgrades

- **Shorter & Tighter Boundary Box (`FRAME_MARGIN_X = 0.22`, `FRAME_MARGIN_Y = 0.25`)**:
  The active control box on screen is now shorter and more compact. You only need small, comfortable hand and wrist movements to traverse the entire Mac display.
- **Enhanced Mouse Responsiveness (`SMOOTHING = 0.42`, `DEAD_ZONE = 1.2`)**:
  Cursor tracking is snappier, latency is reduced, and subtle micro-movements are recognized immediately.
- **3x Faster Trackpad Scrolling (`SCROLL_SENSITIVITY = 12.0`, threshold `0.8`)**:
  Gentle two-finger movements glide up and down pages effortlessly without exaggerated hand strokes.
- **Single-Shot Click Engine (Zero Spam)**:
  Left Click and Right Click now fire **strictly ONCE** when you show the gesture. Even if you keep your hand in the click pose, it will never repeat or spam. To click again, simply relax your hand and gesture once more.

---

## 🛡️ Modal Safety Architecture (Prevents Accidental Triggers)

```
+-------------------------------------------------------------------------+
|                              [MOUSE MODE]                               |
|   • Hand ONLY moves the mouse cursor.                                   |
|   • All clicks, scrolls, and volume actions are locked out.             |
|   • Impossible to trigger accidental clicks while moving your hand!     |
+-------------------------------------------------------------------------+
                                     │   ▲
                  SHOW SWITCH GESTURE│   │SHOW SWITCH GESTURE
                  (Default: Open Palm│   │(Default: Open Palm
                   or Custom Gesture)│   │ or Custom Gesture)
                                     ▼   │
+-------------------------------------------------------------------------+
|                             [ACTION MODE]                               |
|   • Mouse cursor is FROZEN in place (no drifting off target!).          |
|   • Left Click, Right Click, Scroll, Volume, etc. are armed.            |
|   • Single-shot trigger: clicks execute once per gesture.               |
+-------------------------------------------------------------------------+
```

### Real-World Workflow:
1. **Move Cursor:** Steer your cursor onto your target in `[MOUSE MODE]`.
2. **Switch to Action:** Show the **Switch Gesture** (Default: **Open Palm** / 5 fingers open, or your custom gesture):
   - Mac plays a chime (`Tink.aiff`).
   - The top banner turns **Orange** `[ACTION MODE]`.
   - The cursor locks right where you parked it.
3. **Execute Action:** Do your **Left Click** (point/tap), **Right Click**, **Scroll**, etc. (fires once, cleanly).
4. **Return to Mouse:** Show the **Switch Gesture** again:
   - Mac plays `Pop.aiff`.
   - The top banner turns **Green** `[MOUSE MODE]`.
   - Cursor movement unlocks.

*(You can also press **`m`** on your keyboard anytime to toggle modes manually).*

---

## 🌟 Set Custom Gestures & Custom Switch Pose

You can calibrate your own gestures using the step-by-step wizard:

```bash
source .venv/bin/activate
python record_gestures.py
```

- **Step 1:** Move Cursor
- **Step 2:** **Switch Gesture (Mode Toggle)**
- **Step 3:** Left Click
- **Step 4:** Right Click
- **Step 5:** Drag & Drop
- **Step 6:** Trackpad Scroll
- **Step 7:** Volume Up / Down
- **Step 8:** Play / Pause Media
- **Step 9:** Mission Control

Hold your pose, press **`SPACE`** to record, press **`N`** for next, and **`Q`** to save.

---

## 🚀 How to Run the Controller

```bash
cd /Users/harshitjha/MY_Project_HAND_GESTURE
source .venv/bin/activate
python mac_gesture_control.py
```

### Controls in the camera window:
- **`m`**: Toggle MOUSE <-> ACTION mode manually.
- **`p`**: Pause / Resume tracking.
- **`q`**: Quit.
