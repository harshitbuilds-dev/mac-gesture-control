"""
Mac Gesture Control System
Control your macOS cursor and system functions using hand gestures via webcam.

Primary Gestures:
- OK SIGN (Thumb + Index pinched, Middle/Ring/Pinky UP): Move cursor smoothly.
- THUMB + MIDDLE PINCH: Right Click.
- QUICK PINCH TAP (or Index Point Tap): Left Click / Double Click.
- FIST (Closed hand): Drag & Drop (hold down mouse while moving fist, open hand to drop).
- TWO FINGERS UP (Index + Middle): Trackpad Scroll (move up/down to scroll).
- OPEN PALM SWIPE UP: macOS Mission Control.
- OPEN PALM SWIPE LEFT/RIGHT: Switch Spaces / Desktops.
- THUMBS UP / DOWN: Volume Up / Volume Down.
- PEACE SIGN (V): Play / Pause Media.
"""

import cv2 as cv
import mediapipe as mp
import numpy as np
import time
import math
import subprocess
import json
import os
import Quartz
from AppKit import NSEvent

# ==================== CONFIGURATION ====================
CAMERA_INDEX = 0
FRAME_WIDTH = 640
FRAME_HEIGHT = 480

# Active bounding box margins (percentage of camera frame mapped to full screen)
# Shorter / more compact bounding box means smaller hand movements reach screen edges (higher sensitivity)
FRAME_MARGIN_X = 0.22  # Compact horizontal boundary
FRAME_MARGIN_Y = 0.25  # Shorter vertical boundary

# Smoothing & Sensitivity parameters
SMOOTHING = 0.42       # Higher = snappier cursor response (was 0.25)
DEAD_ZONE = 1.2        # Lower = responds to subtle micro-movements (was 2.0)
SCROLL_SENSITIVITY = 12.0  # Scroll multiplier (was 4.0, now 3x more sensitive)

# Debounce cooldowns (seconds)
SWITCH_COOLDOWN = 0.6
CLICK_COOLDOWN = 0.35
SWIPE_COOLDOWN = 0.7
VOLUME_COOLDOWN = 0.25
MEDIA_COOLDOWN = 1.0
# ========================================================


class MacController:
    """Handles native macOS mouse and system event execution using Quartz and AppleScript."""

    def __init__(self):
        # Fetch main screen resolution
        main_display = Quartz.CGMainDisplayID()
        self.screen_w = Quartz.CGDisplayPixelsWide(main_display)
        self.screen_h = Quartz.CGDisplayPixelsHigh(main_display)
        self.is_dragging = False

    def move_mouse(self, x, y):
        x = max(0, min(self.screen_w - 1, x))
        y = max(0, min(self.screen_h - 1, y))

        if self.is_dragging:
            event_type = Quartz.kCGEventLeftMouseDragged
            mouse_btn = Quartz.kCGMouseButtonLeft
        else:
            event_type = Quartz.kCGEventMouseMoved
            mouse_btn = Quartz.kCGMouseButtonLeft

        event = Quartz.CGEventCreateMouseEvent(None, event_type, (x, y), mouse_btn)
        Quartz.CGEventPost(Quartz.kCGHIDEventTap, event)

    def left_click(self, x=None, y=None):
        if x is None or y is None:
            loc = NSEvent.mouseLocation()
            x = loc.x
            y = self.screen_h - loc.y

        down = Quartz.CGEventCreateMouseEvent(None, Quartz.kCGEventLeftMouseDown, (x, y), Quartz.kCGMouseButtonLeft)
        up = Quartz.CGEventCreateMouseEvent(None, Quartz.kCGEventLeftMouseUp, (x, y), Quartz.kCGMouseButtonLeft)
        Quartz.CGEventPost(Quartz.kCGHIDEventTap, down)
        Quartz.CGEventPost(Quartz.kCGHIDEventTap, up)

    def double_click(self, x=None, y=None):
        if x is None or y is None:
            loc = NSEvent.mouseLocation()
            x = loc.x
            y = self.screen_h - loc.y

        for _ in range(2):
            down = Quartz.CGEventCreateMouseEvent(None, Quartz.kCGEventLeftMouseDown, (x, y), Quartz.kCGMouseButtonLeft)
            up = Quartz.CGEventCreateMouseEvent(None, Quartz.kCGEventLeftMouseUp, (x, y), Quartz.kCGMouseButtonLeft)
            Quartz.CGEventSetIntegerValueField(down, Quartz.kCGMouseEventClickState, 2)
            Quartz.CGEventSetIntegerValueField(up, Quartz.kCGMouseEventClickState, 2)
            Quartz.CGEventPost(Quartz.kCGHIDEventTap, down)
            Quartz.CGEventPost(Quartz.kCGHIDEventTap, up)
            time.sleep(0.05)

    def right_click(self, x=None, y=None):
        if x is None or y is None:
            loc = NSEvent.mouseLocation()
            x = loc.x
            y = self.screen_h - loc.y

        down = Quartz.CGEventCreateMouseEvent(None, Quartz.kCGEventRightMouseDown, (x, y), Quartz.kCGMouseButtonRight)
        up = Quartz.CGEventCreateMouseEvent(None, Quartz.kCGEventRightMouseUp, (x, y), Quartz.kCGMouseButtonRight)
        Quartz.CGEventPost(Quartz.kCGHIDEventTap, down)
        Quartz.CGEventPost(Quartz.kCGHIDEventTap, up)

    def start_drag(self, x, y):
        if not self.is_dragging:
            down = Quartz.CGEventCreateMouseEvent(None, Quartz.kCGEventLeftMouseDown, (x, y), Quartz.kCGMouseButtonLeft)
            Quartz.CGEventPost(Quartz.kCGHIDEventTap, down)
            self.is_dragging = True

    def end_drag(self, x, y):
        if self.is_dragging:
            up = Quartz.CGEventCreateMouseEvent(None, Quartz.kCGEventLeftMouseUp, (x, y), Quartz.kCGMouseButtonLeft)
            Quartz.CGEventPost(Quartz.kCGHIDEventTap, up)
            self.is_dragging = False

    def scroll(self, delta_y):
        # delta_y: positive = scroll up, negative = scroll down
        event = Quartz.CGEventCreateScrollWheelEvent(
            None, Quartz.kCGScrollEventUnitPixel, 1, int(delta_y)
        )
        Quartz.CGEventPost(Quartz.kCGHIDEventTap, event)

    def mission_control(self):
        # Trigger macOS Mission Control (Ctrl + Up)
        script = 'tell application "System Events" to key code 126 using control down'
        subprocess.Popen(["osascript", "-e", script])

    def switch_desktop_left(self):
        # Trigger switch space left (Ctrl + Left)
        script = 'tell application "System Events" to key code 123 using control down'
        subprocess.Popen(["osascript", "-e", script])

    def switch_desktop_right(self):
        # Trigger switch space right (Ctrl + Right)
        script = 'tell application "System Events" to key code 124 using control down'
        subprocess.Popen(["osascript", "-e", script])

    def change_volume(self, delta):
        # delta: e.g. +5 or -5
        sign = "+" if delta > 0 else "-"
        amt = abs(delta)
        script = f'set volume output volume ((output volume of (get volume settings)) {sign} {amt})'
        subprocess.Popen(["osascript", "-e", script])

    def play_pause_media(self):
        # Toggle play/pause using space key code 49
        script = 'tell application "System Events" to key code 49'
        subprocess.Popen(["osascript", "-e", script])


class GestureRecognizer:
    """Classifies hand poses into specific actions using MediaPipe landmarks, supporting both custom recorded gestures and built-in defaults."""

    def __init__(self, config_file="custom_gestures.json"):
        self.custom_gestures = {}
        if os.path.exists(config_file):
            try:
                with open(config_file, "r") as f:
                    self.custom_gestures = json.load(f)
                print(f"[OK] Loaded {len(self.custom_gestures)} custom gestures from {config_file}:")
                for k in self.custom_gestures:
                    print(f"     -> {k}")
            except Exception as e:
                print(f"Warning: could not read {config_file}: {e}")

    @staticmethod
    def _dist(p1, p2):
        return math.hypot(p1[0] - p2[0], p1[1] - p2[1])

    def _extract_unit_vector(self, pts, wrist, palm_scale):
        norm_pts = (pts - wrist) / palm_scale
        vector = norm_pts.flatten()
        norm_len = np.linalg.norm(vector)
        if norm_len > 1e-4:
            return vector / norm_len
        return vector

    def recognize(self, landmarks, frame_w, frame_h):
        """
        landmarks: list of (x, y) coordinates for 21 points
        Returns: gesture_name (str), gesture_info (dict)
        """
        pts_np = np.array([(lm[0] * frame_w, lm[1] * frame_h) for lm in landmarks], dtype=np.float32)
        pts = [(lm[0] * frame_w, lm[1] * frame_h) for lm in landmarks]

        # Key points:
        wrist = pts[0]
        thumb_tip = pts[4]
        thumb_ip = pts[3]
        thumb_mcp = pts[2]

        index_mcp = pts[5]
        index_pip = pts[6]
        index_tip = pts[8]

        middle_mcp = pts[9]
        middle_pip = pts[10]
        middle_tip = pts[12]

        ring_mcp = pts[13]
        ring_pip = pts[14]
        ring_tip = pts[16]

        pinky_mcp = pts[17]
        pinky_pip = pts[18]
        pinky_tip = pts[20]

        palm_size = max(1.0, self._dist(wrist, middle_mcp))

        # Check finger extension
        index_up = bool((self._dist(wrist, index_tip) > self._dist(wrist, index_pip) * 1.1) or (index_tip[1] < index_pip[1]))
        middle_up = bool((self._dist(wrist, middle_tip) > self._dist(wrist, middle_pip) * 1.1) or (middle_tip[1] < middle_pip[1]))
        ring_up = bool((self._dist(wrist, ring_tip) > self._dist(wrist, ring_pip) * 1.1) or (ring_tip[1] < ring_pip[1]))
        pinky_up = bool((self._dist(wrist, pinky_tip) > self._dist(wrist, pinky_pip) * 1.1) or (pinky_tip[1] < pinky_pip[1]))
        thumb_up = bool(thumb_tip[1] < thumb_mcp[1] - 15)

        current_states = [thumb_up, index_up, middle_up, ring_up, pinky_up]

        # Distances normalized by palm size
        d_thumb_index = self._dist(thumb_tip, index_tip) / palm_size
        d_thumb_middle = self._dist(thumb_tip, middle_tip) / palm_size
        d_index_middle = self._dist(index_tip, middle_tip) / palm_size

        is_thumb_index_pinch = d_thumb_index < 0.28
        is_thumb_middle_pinch = d_thumb_middle < 0.26

        # Check custom recorded gestures first if available
        if self.custom_gestures:
            curr_vec = self._extract_unit_vector(pts_np, np.array(wrist), palm_size)
            best_match_id = None
            best_match_score = 0.0

            for gid, gdata in self.custom_gestures.items():
                ref_vec = np.array(gdata["unit_vector"])
                cos_sim = float(np.dot(curr_vec, ref_vec))
                ref_states = gdata.get("finger_states", [])
                state_agreement = sum(1 for a, b in zip(current_states, ref_states) if a == b) / 5.0 if ref_states else 1.0

                score = 0.7 * max(0.0, cos_sim) + 0.3 * state_agreement
                if score > best_match_score:
                    best_match_score = score
                    best_match_id = gid

            if best_match_score >= 0.82 and best_match_id:
                # Custom gesture matched!
                action_type = self.custom_gestures[best_match_id].get("type", "discrete_action")
                # Provide point context for tracking actions
                ref_pt = (
                    (thumb_tip[0] + index_tip[0]) / 2.0 if is_thumb_index_pinch else index_tip[0],
                    (thumb_tip[1] + index_tip[1]) / 2.0 if is_thumb_index_pinch else index_tip[1]
                )
                if best_match_id == "CURSOR_MOVE":
                    return "CURSOR_MOVE", {"point": ref_pt, "palm_size": palm_size, "centroid": middle_mcp, "custom": True}
                elif best_match_id == "SCROLL":
                    return "TWO_FINGERS_SCROLL", {"point": ref_pt, "custom": True}
                elif best_match_id == "DRAG_AND_DROP":
                    return "FIST", {"point": index_mcp, "custom": True}
                else:
                    return best_match_id, {"point": ref_pt, "centroid": middle_mcp, "custom": True}

        # Built-in Default Recognizer:
        # 1. OK SIGN (The user's default gesture):
        if is_thumb_index_pinch and middle_up and ring_up and pinky_up:
            pinch_pt = (
                (thumb_tip[0] + index_tip[0]) / 2.0,
                (thumb_tip[1] + index_tip[1]) / 2.0,
            )
            return "OK_SIGN", {"point": pinch_pt, "palm_size": palm_size, "centroid": middle_mcp, "d_pinch": d_thumb_index}

        # 2. THUMB + MIDDLE PINCH (Right Click):
        if is_thumb_middle_pinch and not is_thumb_index_pinch and ring_up and pinky_up:
            return "RIGHT_CLICK", {"point": middle_tip}

        # 3. CLOSED FIST (Drag & Drop):
        if not middle_up and not ring_up and not pinky_up and not index_up:
            return "FIST", {"point": index_mcp}

        # 4. TWO FINGERS UP (Scroll mode):
        if index_up and middle_up and not ring_up and not pinky_up and not is_thumb_index_pinch and d_index_middle < 0.40:
            midpoint = ((index_tip[0] + middle_tip[0]) / 2.0, (index_tip[1] + middle_tip[1]) / 2.0)
            return "TWO_FINGERS_SCROLL", {"point": midpoint}

        # 5. PEACE SIGN (V) (Play / Pause Media):
        if index_up and middle_up and not ring_up and not pinky_up and d_index_middle >= 0.40:
            return "PEACE_SIGN", {}

        # 6. THUMBS UP / THUMBS DOWN (Volume):
        if not index_up and not middle_up and not ring_up and not pinky_up:
            if thumb_tip[1] < thumb_mcp[1] - 25:
                return "THUMBS_UP", {}
            elif thumb_tip[1] > wrist[1] + 10:
                return "THUMBS_DOWN", {}

        # 7. OPEN PALM (Mission Control / Swipe or Neutral Rest):
        if index_up and middle_up and ring_up and pinky_up and not is_thumb_index_pinch:
            return "OPEN_PALM", {"centroid": middle_mcp, "palm_size": palm_size}

        # 8. POINTING (Index only extended -> Left Click):
        if index_up and not middle_up and not ring_up and not pinky_up:
            return "POINTING", {"point": index_tip}

        return "UNKNOWN", {}


def main():
    print("=" * 65)
    print("       MAC GESTURE CONTROL SYSTEM (MODAL SAFETY ENGINE)")
    print("=" * 65)
    print("Mode Architecture (Prevents Accidental Gesture Collapse):")
    print("  1. [MOUSE MODE]  (Default): Cursor moves freely. Actions are locked out.")
    print("  2. [SWITCH GESTURE]: Toggle between MOUSE and ACTION modes.")
    print("     -> Default Switch: Open Palm (all 5 fingers open)")
    print("     -> Or calibrate your custom switch gesture with record_gestures.py")
    print("  3. [ACTION MODE] : Cursor freezes on target. Actions are armed:")
    print("     - Left Click        (Pointing or Tap)")
    print("     - Right Click       (Thumb+Middle Pinch)")
    print("     - Trackpad Scroll   (Two Fingers Up)")
    print("     - Drag & Drop       (Closed Fist)")
    print("     - Volume Up / Down  (Thumbs Up / Down)")
    print("     - Play / Pause      (Peace Sign V)")
    print("  4. Show [SWITCH GESTURE] again to return to MOUSE MODE.")
    print("=" * 65)
    print("Keys in camera window:")
    print("  'm' : Toggle MOUSE <-> ACTION mode manually")
    print("  'p' : Pause / Resume tracking")
    print("  'q' : Quit")
    print("=" * 65)

    cap = cv.VideoCapture(CAMERA_INDEX)
    cap.set(cv.CAP_PROP_FRAME_WIDTH, FRAME_WIDTH)
    cap.set(cv.CAP_PROP_FRAME_HEIGHT, FRAME_HEIGHT)

    if not cap.isOpened():
        print("ERROR: Could not open camera. Please ensure camera access is enabled.")
        return

    mp_hands = mp.solutions.hands
    mp_draw = mp.solutions.drawing_utils
    hands = mp_hands.Hands(
        max_num_hands=1,
        min_detection_confidence=0.7,
        min_tracking_confidence=0.7,
        model_complexity=1
    )

    dot_style = mp_draw.DrawingSpec(color=(0, 255, 255), thickness=2, circle_radius=3)
    line_style = mp_draw.DrawingSpec(color=(0, 255, 0), thickness=2)

    controller = MacController()
    recognizer = GestureRecognizer()

    # Modal State
    current_mode = "MOUSE"  # "MOUSE" or "ACTIONS"
    switch_gesture_held = False
    last_switch_time = 0

    # Single-shot action flags (prevent click spamming)
    left_click_done = False
    right_click_done = False
    media_done = False
    mission_done = False

    # Filter state
    prev_screen_x, prev_screen_y = None, None
    prev_scroll_y = None

    # Swiping & state tracking
    palm_history = []  # list of (x, y, time)
    last_click_time = 0
    last_swipe_time = 0
    last_vol_time = 0
    last_media_time = 0

    ptime = time.time()
    fps = 0
    paused = False

    # Bounding box coordinates in frame
    box_x1 = int(FRAME_WIDTH * FRAME_MARGIN_X)
    box_y1 = int(FRAME_HEIGHT * FRAME_MARGIN_Y)
    box_x2 = int(FRAME_WIDTH * (1.0 - FRAME_MARGIN_X))
    box_y2 = int(FRAME_HEIGHT * (1.0 - FRAME_MARGIN_Y))

    while True:
        success, frame = cap.read()
        if not success:
            print("Failed to read camera frame.")
            break

        # Mirror frame horizontally for intuitive mirror-like control
        frame = cv.flip(frame, 1)
        h, w, _ = frame.shape

        # Visual active control rectangle
        cv.rectangle(frame, (box_x1, box_y1), (box_x2, box_y2), (255, 200, 50), 1, cv.LINE_AA)
        cv.putText(frame, "ACTIVE REGION", (box_x1 + 6, box_y1 - 8), cv.FONT_HERSHEY_SIMPLEX, 0.45, (255, 200, 50), 1)

        status_text = "SEARCHING FOR HAND..."
        status_color = (180, 180, 180)

        if not paused:
            rgb = cv.cvtColor(frame, cv.COLOR_BGR2RGB)
            result = hands.process(rgb)

            if result.multi_hand_landmarks:
                hand_landmarks = result.multi_hand_landmarks[0]
                mp_draw.draw_landmarks(frame, hand_landmarks, mp_hands.HAND_CONNECTIONS, dot_style, line_style)

                lms = [(lm.x, lm.y) for lm in hand_landmarks.landmark]
                gesture, info = recognizer.recognize(lms, w, h)
                now = time.time()

                # --- CHECK SWITCH GESTURE ---
                # Either custom SWITCH_MODE if calibrated, or default OPEN_PALM
                has_custom_switch = "SWITCH_MODE" in recognizer.custom_gestures
                is_switch = (gesture == "SWITCH_MODE") if has_custom_switch else (gesture == "OPEN_PALM")

                if is_switch:
                    if not switch_gesture_held and (now - last_switch_time > SWITCH_COOLDOWN):
                        # Toggle mode
                        current_mode = "ACTIONS" if current_mode == "MOUSE" else "MOUSE"
                        last_switch_time = now
                        switch_gesture_held = True

                        # Play native macOS sound
                        sound_file = "/System/Library/Sounds/Tink.aiff" if current_mode == "ACTIONS" else "/System/Library/Sounds/Pop.aiff"
                        try:
                            subprocess.Popen(["afplay", sound_file], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                        except Exception:
                            pass
                else:
                    switch_gesture_held = False

                # ==============================================================
                # 🟢 MODE 1: MOUSE NAVIGATION (Cursor moves, all actions locked)
                # ==============================================================
                if current_mode == "MOUSE":
                    if is_switch:
                        status_text = "SWITCHING TO ACTION MODE..."
                        status_color = (0, 220, 255)
                    elif gesture in ["OK_SIGN", "CURSOR_MOVE"]:
                        status_text = "STEERING CURSOR (NAV MODE)"
                        status_color = (0, 255, 0)

                        pt = info["point"]
                        cv.circle(frame, (int(pt[0]), int(pt[1])), 10, (0, 255, 0), cv.FILLED)

                        # Normalize point within active region
                        norm_x = (pt[0] - box_x1) / max(1, (box_x2 - box_x1))
                        norm_y = (pt[1] - box_y1) / max(1, (box_y2 - box_y1))

                        # Clamp between 0.0 and 1.0
                        norm_x = max(0.0, min(1.0, norm_x))
                        norm_y = max(0.0, min(1.0, norm_y))

                        target_x = norm_x * controller.screen_w
                        target_y = norm_y * controller.screen_h

                        if prev_screen_x is None:
                            curr_x, curr_y = target_x, target_y
                        else:
                            # Dead zone check
                            if math.hypot(target_x - prev_screen_x, target_y - prev_screen_y) > DEAD_ZONE:
                                curr_x = prev_screen_x + SMOOTHING * (target_x - prev_screen_x)
                                curr_y = prev_screen_y + SMOOTHING * (target_y - prev_screen_y)
                            else:
                                curr_x, curr_y = prev_screen_x, prev_screen_y

                        controller.move_mouse(curr_x, curr_y)
                        prev_screen_x, prev_screen_y = curr_x, curr_y
                    else:
                        status_text = "MOUSE MODE (Show Switch gesture to arm Actions)"
                        status_color = (0, 255, 180)

                # ==============================================================
                # 🟠 MODE 2: ACTION MODE (Cursor locked, Actions armed)
                # ==============================================================
                elif current_mode == "ACTIONS":
                    # In ACTION mode, cursor does not steer, eliminating cursor drift while gesturing!
                    if is_switch:
                        status_text = "SWITCHING TO MOUSE MODE..."
                        status_color = (0, 255, 180)

                    # --- Action A: Left Click (Single-Shot Trigger - NO SPAM) ---
                    if gesture in ["POINTING", "LEFT_CLICK"]:
                        status_text = "ACTION: LEFT CLICK"
                        status_color = (0, 200, 255)
                        pt = info.get("point")
                        if pt:
                            cv.circle(frame, (int(pt[0]), int(pt[1])), 8, (0, 200, 255), cv.FILLED)
                        if not left_click_done and (now - last_click_time > CLICK_COOLDOWN):
                            controller.left_click()
                            left_click_done = True
                            last_click_time = now
                    else:
                        left_click_done = False  # Re-arm only after releasing the gesture

                    # --- Action B: Right Click (Single-Shot Trigger - NO SPAM) ---
                    if gesture == "RIGHT_CLICK":
                        status_text = "ACTION: RIGHT CLICK"
                        status_color = (255, 0, 255)
                        if not right_click_done and (now - last_click_time > CLICK_COOLDOWN):
                            controller.right_click()
                            right_click_done = True
                            last_click_time = now
                    else:
                        right_click_done = False  # Re-arm only after releasing the gesture

                    # --- Action C: Drag & Drop ---
                    if gesture in ["FIST", "DRAG_AND_DROP"]:
                        status_text = "ACTION: DRAGGING"
                        status_color = (0, 0, 255)
                        pt = info["point"]
                        norm_x = max(0.0, min(1.0, (pt[0] - box_x1) / max(1, (box_x2 - box_x1))))
                        norm_y = max(0.0, min(1.0, (pt[1] - box_y1) / max(1, (box_y2 - box_y1))))
                        target_x = norm_x * controller.screen_w
                        target_y = norm_y * controller.screen_h

                        if prev_screen_x is None:
                            curr_x, curr_y = target_x, target_y
                        else:
                            curr_x = prev_screen_x + SMOOTHING * (target_x - prev_screen_x)
                            curr_y = prev_screen_y + SMOOTHING * (target_y - prev_screen_y)

                        controller.start_drag(curr_x, curr_y)
                        controller.move_mouse(curr_x, curr_y)
                        prev_screen_x, prev_screen_y = curr_x, curr_y

                    # --- Action D: High-Sensitivity Trackpad Scrolling ---
                    elif gesture in ["TWO_FINGERS_SCROLL", "SCROLL"]:
                        status_text = "ACTION: SCROLLING"
                        status_color = (255, 255, 0)
                        pt = info["point"]
                        cv.circle(frame, (int(pt[0]), int(pt[1])), 8, (255, 255, 0), cv.FILLED)

                        if prev_scroll_y is not None:
                            diff = prev_scroll_y - pt[1]
                            if abs(diff) > 0.8:  # Lower threshold for immediate responsiveness
                                scroll_amount = diff * SCROLL_SENSITIVITY  # 12.0 multiplier
                                controller.scroll(scroll_amount)
                        prev_scroll_y = pt[1]

                    # --- Action E: Play / Pause Media (Single-Shot) ---
                    if gesture in ["PEACE_SIGN", "PLAY_PAUSE"]:
                        status_text = "ACTION: PLAY / PAUSE"
                        status_color = (255, 128, 0)
                        if not media_done and (now - last_media_time > MEDIA_COOLDOWN):
                            controller.play_pause_media()
                            media_done = True
                            last_media_time = now
                    else:
                        media_done = False

                    # --- Action F: Volume Controls ---
                    if gesture in ["THUMBS_UP", "VOLUME_UP"]:
                        status_text = "ACTION: VOLUME +"
                        status_color = (50, 255, 100)
                        if now - last_vol_time > VOLUME_COOLDOWN:
                            controller.change_volume(+5)
                            last_vol_time = now
                    elif gesture in ["THUMBS_DOWN", "VOLUME_DOWN"]:
                        status_text = "ACTION: VOLUME -"
                        status_color = (50, 100, 255)
                        if now - last_vol_time > VOLUME_COOLDOWN:
                            controller.change_volume(-5)
                            last_vol_time = now

                    # --- Action G: Mission Control (Single-Shot) ---
                    if gesture == "MISSION_CONTROL":
                        status_text = "ACTION: MISSION CONTROL"
                        status_color = (200, 100, 255)
                        if not mission_done and (now - last_swipe_time > SWIPE_COOLDOWN):
                            controller.mission_control()
                            mission_done = True
                            last_swipe_time = now
                    else:
                        mission_done = False

                    if not is_switch and gesture not in ["POINTING", "LEFT_CLICK", "RIGHT_CLICK", 
                                                        "FIST", "DRAG_AND_DROP", "TWO_FINGERS_SCROLL", 
                                                        "SCROLL", "PEACE_SIGN", "PLAY_PAUSE", 
                                                        "THUMBS_UP", "VOLUME_UP", "THUMBS_DOWN", 
                                                        "VOLUME_DOWN", "MISSION_CONTROL"]:
                        status_text = "ACTION READY (Do Click/Scroll, or Switch to Mouse)"
                        status_color = (0, 160, 255)

                # Clean up dragging if gesture changed away from fist
                if gesture != "FIST" and gesture != "DRAG_AND_DROP" and controller.is_dragging:
                    loc = NSEvent.mouseLocation()
                    controller.end_drag(loc.x, controller.screen_h - loc.y)

                # Reset scroll tracker if not in scrolling gesture
                if gesture not in ["TWO_FINGERS_SCROLL", "SCROLL"]:
                    prev_scroll_y = None

            else:
                # No hand detected
                switch_gesture_held = False
                left_click_done = False
                right_click_done = False
                media_done = False
                mission_done = False
                if controller.is_dragging:
                    loc = NSEvent.mouseLocation()
                    controller.end_drag(loc.x, controller.screen_h - loc.y)
                prev_scroll_y = None
                prev_screen_x, prev_screen_y = None, None
                palm_history.clear()
        else:
            status_text = "PAUSED (Press 'p' to Resume)"
            status_color = (0, 0, 255)

        # FPS calculation
        ctime = time.time()
        fps = 0.9 * fps + 0.1 * (1.0 / max(1e-4, (ctime - ptime)))
        ptime = ctime

        # --- HUD OVERLAY ---
        # Top banner background: Color reflects current mode
        banner_bg = (20, 60, 20) if current_mode == "MOUSE" else (20, 40, 70)
        cv.rectangle(frame, (0, 0), (w, 55), banner_bg, cv.FILLED)

        # Mode Badge
        mode_badge = "[MOUSE MODE]" if current_mode == "MOUSE" else "[ACTION MODE]"
        badge_color = (0, 255, 120) if current_mode == "MOUSE" else (0, 180, 255)
        cv.putText(frame, mode_badge, (12, 35), cv.FONT_HERSHEY_DUPLEX, 0.65, badge_color, 2, cv.LINE_AA)

        # Status text
        cv.putText(frame, status_text, (200, 35), cv.FONT_HERSHEY_SIMPLEX, 0.48, status_color, 1, cv.LINE_AA)
        cv.putText(frame, f"FPS: {int(fps)}", (w - 95, 35), cv.FONT_HERSHEY_DUPLEX, 0.55, (0, 255, 200), 1, cv.LINE_AA)

        # Bottom help toolbar
        cv.rectangle(frame, (0, h - 30), (w, h), (20, 20, 20), cv.FILLED)
        switch_name = "Custom Switch" if ("SWITCH_MODE" in recognizer.custom_gestures) else "Open Palm"
        cv.putText(frame, f"Switch: {switch_name} | 'm': Mode Toggle | 'p': Pause | 'q': Quit", 
                   (12, h - 10), cv.FONT_HERSHEY_SIMPLEX, 0.42, (220, 220, 220), 1, cv.LINE_AA)

        cv.imshow("Mac Gesture Control", frame)
        key = cv.waitKey(1) & 0xFF
        if key == ord('q'):
            break
        elif key == ord('p'):
            paused = not paused
        elif key == ord('m'):
            current_mode = "ACTIONS" if current_mode == "MOUSE" else "MOUSE"
            sound_file = "/System/Library/Sounds/Tink.aiff" if current_mode == "ACTIONS" else "/System/Library/Sounds/Pop.aiff"
            try:
                subprocess.Popen(["afplay", sound_file], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            except Exception:
                pass

    cap.release()
    cv.destroyAllWindows()


if __name__ == "__main__":
    main()
