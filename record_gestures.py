"""
Interactive Hand Gesture Recorder & Calibration Tool for macOS.
Set up custom hand movements step-by-step for your Mac.
"""

import cv2 as cv
import mediapipe as mp
import numpy as np
import time
import math
import json
import os

CONFIG_FILE = "custom_gestures.json"

ACTIONS_TO_CALIBRATE = [
    {
        "id": "CURSOR_MOVE",
        "name": "Move Cursor",
        "desc": "Hold your gesture to steer cursor (e.g., OK sign or pinch)",
        "type": "continuous_tracking"
    },
    {
        "id": "SWITCH_MODE",
        "name": "Switch Gesture (Mode Toggle)",
        "desc": "Toggle between Mouse Navigation and Action/Click mode (e.g., Open Palm)",
        "type": "discrete_action"
    },
    {
        "id": "LEFT_CLICK",
        "name": "Left Click",
        "desc": "Gesture to trigger Left Click (e.g., Index point or tap)",
        "type": "discrete_action"
    },
    {
        "id": "RIGHT_CLICK",
        "name": "Right Click",
        "desc": "Gesture to trigger Right Click (e.g., Thumb + Middle pinch)",
        "type": "discrete_action"
    },
    {
        "id": "DRAG_AND_DROP",
        "name": "Drag & Drop",
        "desc": "Hold this gesture to drag; release to drop (e.g., Fist)",
        "type": "continuous_hold"
    },
    {
        "id": "SCROLL",
        "name": "Trackpad Scroll",
        "desc": "Move hand up/down while holding this gesture (e.g., 2 fingers up)",
        "type": "continuous_tracking"
    },
    {
        "id": "VOLUME_UP",
        "name": "Volume Up",
        "desc": "Gesture to increase volume (e.g., Thumbs Up)",
        "type": "discrete_action"
    },
    {
        "id": "VOLUME_DOWN",
        "name": "Volume Down",
        "desc": "Gesture to decrease volume (e.g., Thumbs Down)",
        "type": "discrete_action"
    },
    {
        "id": "PLAY_PAUSE",
        "name": "Play / Pause Media",
        "desc": "Toggle media playback (e.g., Peace sign V)",
        "type": "discrete_action"
    },
    {
        "id": "MISSION_CONTROL",
        "name": "Mission Control",
        "desc": "Show all Mac windows (e.g., 5 fingers open)",
        "type": "discrete_action"
    }
]


def extract_features(landmarks, frame_w, frame_h):
    """
    Extracts:
    1. 42D normalized landmark vector relative to wrist, scaled by palm size
    2. Finger extension boolean array [thumb, index, middle, ring, pinky]
    3. Pinch metrics
    """
    pts = np.array([(lm.x * frame_w, lm.y * frame_h) for lm in landmarks], dtype=np.float32)
    wrist = pts[0]
    middle_mcp = pts[9]

    # Palm scale: distance between wrist and middle_mcp
    palm_scale = np.linalg.norm(middle_mcp - wrist)
    if palm_scale < 1e-4:
        palm_scale = 1.0

    # Normalized points centered at wrist
    norm_pts = (pts - wrist) / palm_scale
    vector = norm_pts.flatten()
    # Normalize unit length for cosine similarity
    norm_len = np.linalg.norm(vector)
    if norm_len > 1e-4:
        unit_vector = (vector / norm_len).tolist()
    else:
        unit_vector = vector.tolist()

    # Finger extension states
    # Key landmark indices:
    # Thumb: 4 (tip), 2 (mcp)
    # Index: 8 (tip), 6 (pip)
    # Middle: 12 (tip), 10 (pip)
    # Ring: 16 (tip), 14 (pip)
    # Pinky: 20 (tip), 18 (pip)
    index_up = bool((np.linalg.norm(pts[8] - wrist) > np.linalg.norm(pts[6] - wrist) * 1.1) or (pts[8][1] < pts[6][1]))
    middle_up = bool((np.linalg.norm(pts[12] - wrist) > np.linalg.norm(pts[10] - wrist) * 1.1) or (pts[12][1] < pts[10][1]))
    ring_up = bool((np.linalg.norm(pts[16] - wrist) > np.linalg.norm(pts[14] - wrist) * 1.1) or (pts[16][1] < pts[14][1]))
    pinky_up = bool((np.linalg.norm(pts[20] - wrist) > np.linalg.norm(pts[18] - wrist) * 1.1) or (pts[20][1] < pts[18][1]))
    thumb_up = bool(pts[4][1] < pts[2][1] - 15)

    # Pinch normalized distances
    d_thumb_index = float(np.linalg.norm(pts[4] - pts[8]) / palm_scale)
    d_thumb_middle = float(np.linalg.norm(pts[4] - pts[12]) / palm_scale)

    return {
        "unit_vector": unit_vector,
        "finger_states": [thumb_up, index_up, middle_up, ring_up, pinky_up],
        "d_thumb_index": d_thumb_index,
        "d_thumb_middle": d_thumb_middle,
        "pinch_thumb_index": bool(d_thumb_index < 0.28),
        "pinch_thumb_middle": bool(d_thumb_middle < 0.28)
    }


def compute_similarity(feat1, feat2):
    """Computes similarity score (0.0 to 1.0) between two feature sets."""
    v1 = np.array(feat1["unit_vector"])
    v2 = np.array(feat2["unit_vector"])
    cosine_sim = float(np.dot(v1, v2))

    # Finger states agreement
    s1 = feat1["finger_states"]
    s2 = feat2["finger_states"]
    state_match = sum(1 for a, b in zip(s1, s2) if a == b) / 5.0

    # Combined score
    score = 0.7 * max(0.0, cosine_sim) + 0.3 * state_match
    return max(0.0, min(1.0, score))


def main():
    print("=" * 65)
    print("     CUSTOM HAND GESTURE RECORDING WIZARD")
    print("=" * 65)
    print("This tool lets you record custom gestures one-by-one.")
    print("Keys:")
    print("  [SPACE] : Capture and save the current hand gesture")
    print("  [N]     : Next action (Skip current)")
    print("  [P]     : Previous action")
    print("  [R]     : Re-record current action")
    print("  [Q]     : Finish & Save configuration")
    print("=" * 65)

    cap = cv.VideoCapture(0)
    cap.set(cv.CAP_PROP_FRAME_WIDTH, 640)
    cap.set(cv.CAP_PROP_FRAME_HEIGHT, 480)

    if not cap.isOpened():
        print("ERROR: Cannot open camera. Please grant camera permissions.")
        return

    mp_hands = mp.solutions.hands
    mp_draw = mp.solutions.drawing_utils
    hands = mp_hands.Hands(max_num_hands=1, min_detection_confidence=0.7, min_tracking_confidence=0.7)

    dot_style = mp_draw.DrawingSpec(color=(0, 255, 255), thickness=2, circle_radius=3)
    line_style = mp_draw.DrawingSpec(color=(0, 255, 0), thickness=2)

    # Load existing config if available
    saved_gestures = {}
    if os.path.exists(CONFIG_FILE):
        try:
            with open(CONFIG_FILE, "r") as f:
                saved_gestures = json.load(f)
            print(f"Loaded existing configuration from {CONFIG_FILE} ({len(saved_gestures)} gestures)")
        except Exception as e:
            print(f"Warning: could not read {CONFIG_FILE}: {e}")

    current_idx = 0
    total_actions = len(ACTIONS_TO_CALIBRATE)
    recording_countdown = 0
    collected_samples = []

    last_feedback_text = ""
    last_feedback_color = (255, 255, 255)

    while True:
        success, frame = cap.read()
        if not success:
            print("Failed to grab camera frame.")
            break

        frame = cv.flip(frame, 1)
        h, w, _ = frame.shape
        action = ACTIONS_TO_CALIBRATE[current_idx]
        action_id = action["id"]
        is_already_set = action_id in saved_gestures

        rgb = cv.cvtColor(frame, cv.COLOR_BGR2RGB)
        result = hands.process(rgb)

        current_features = None

        if result.multi_hand_landmarks:
            hand_landmarks = result.multi_hand_landmarks[0]
            mp_draw.draw_landmarks(frame, hand_landmarks, mp_hands.HAND_CONNECTIONS, dot_style, line_style)
            current_features = extract_features(hand_landmarks.landmark, w, h)

            # If actively capturing samples
            if recording_countdown > 0:
                collected_samples.append(current_features)
                recording_countdown -= 1
                if recording_countdown == 0:
                    # Average vector computation
                    vecs = np.array([s["unit_vector"] for s in collected_samples])
                    mean_vec = np.mean(vecs, axis=0)
                    mean_vec /= np.linalg.norm(mean_vec)

                    last_sample = collected_samples[-1]
                    saved_gestures[action_id] = {
                        "id": action_id,
                        "name": action["name"],
                        "type": action["type"],
                        "unit_vector": mean_vec.tolist(),
                        "finger_states": last_sample["finger_states"],
                        "pinch_thumb_index": last_sample["pinch_thumb_index"],
                        "pinch_thumb_middle": last_sample["pinch_thumb_middle"],
                        "recorded_at": time.strftime("%Y-%m-%d %H:%M:%S")
                    }

                    # Auto-save immediately to JSON
                    with open(CONFIG_FILE, "w") as f:
                        json.dump(saved_gestures, f, indent=2)

                    last_feedback_text = f"SAVED: {action['name']}! Press [N] for next."
                    last_feedback_color = (0, 255, 0)
                    collected_samples.clear()

            # Real-time confidence testing against saved template
            elif is_already_set and current_features:
                sim = compute_similarity(current_features, saved_gestures[action_id])
                match_pct = int(sim * 100)
                if match_pct >= 80:
                    cv.putText(frame, f"TEST MATCH: {match_pct}% (EXCELLENT)", (20, h - 50),
                               cv.FONT_HERSHEY_DUPLEX, 0.6, (0, 255, 0), 1, cv.LINE_AA)
                else:
                    cv.putText(frame, f"TEST MATCH: {match_pct}%", (20, h - 50),
                               cv.FONT_HERSHEY_DUPLEX, 0.55, (150, 150, 150), 1, cv.LINE_AA)

        # UI Overlay Header
        cv.rectangle(frame, (0, 0), (w, 80), (25, 25, 25), cv.FILLED)
        step_title = f"Step {current_idx + 1}/{total_actions}: {action['name'].upper()}"
        cv.putText(frame, step_title, (15, 28), cv.FONT_HERSHEY_DUPLEX, 0.7, (0, 255, 255), 1, cv.LINE_AA)
        cv.putText(frame, action["desc"], (15, 52), cv.FONT_HERSHEY_SIMPLEX, 0.45, (220, 220, 220), 1, cv.LINE_AA)

        status_tag = "[CONFIGURED]" if is_already_set else "[NOT SET]"
        tag_color = (0, 255, 120) if is_already_set else (100, 100, 255)
        cv.putText(frame, status_tag, (w - 145, 28), cv.FONT_HERSHEY_DUPLEX, 0.5, tag_color, 1, cv.LINE_AA)

        # Capture countdown in progress
        if recording_countdown > 0:
            cv.rectangle(frame, (0, 80), (w, 120), (0, 100, 255), cv.FILLED)
            cv.putText(frame, f"HOLD STILL... Capturing {recording_countdown} frames", (20, 108),
                       cv.FONT_HERSHEY_DUPLEX, 0.65, (255, 255, 255), 1, cv.LINE_AA)

        # Bottom help toolbar
        cv.rectangle(frame, (0, h - 35), (w, h), (20, 20, 20), cv.FILLED)
        cv.putText(frame, "[SPACE]: Capture  |  [N]: Next  |  [P]: Prev  |  [Q]: Finish & Save",
                   (12, h - 12), cv.FONT_HERSHEY_SIMPLEX, 0.43, (220, 220, 220), 1, cv.LINE_AA)

        if last_feedback_text:
            cv.putText(frame, last_feedback_text, (20, 72), cv.FONT_HERSHEY_SIMPLEX, 0.45, last_feedback_color, 1, cv.LINE_AA)

        cv.imshow("Custom Gesture Recorder", frame)
        key = cv.waitKey(1) & 0xFF

        if key == 32:  # SPACE bar
            if result.multi_hand_landmarks:
                recording_countdown = 15  # Capture 15 frames for stability
                collected_samples.clear()
                last_feedback_text = "Recording in progress..."
                last_feedback_color = (0, 255, 255)
            else:
                last_feedback_text = "No hand detected! Put hand in camera view first."
                last_feedback_color = (0, 0, 255)

        elif key == ord('n') or key == ord('N') or key == 13:  # N or Enter -> Next
            if current_idx < total_actions - 1:
                current_idx += 1
                last_feedback_text = ""
            else:
                last_feedback_text = "All gestures completed! Press [Q] to exit."

        elif key == ord('p') or key == ord('P'):  # P -> Previous
            if current_idx > 0:
                current_idx -= 1
                last_feedback_text = ""

        elif key == ord('r') or key == ord('R'):  # R -> Reset/Re-record
            if action_id in saved_gestures:
                del saved_gestures[action_id]
                with open(CONFIG_FILE, "w") as f:
                    json.dump(saved_gestures, f, indent=2)
                last_feedback_text = f"Cleared {action['name']}. Ready to record again."
                last_feedback_color = (0, 180, 255)

        elif key == ord('q') or key == ord('Q'):  # Q -> Quit
            break

    cap.release()
    cv.destroyAllWindows()

    print("\n" + "=" * 65)
    print(f"Finished! Saved {len(saved_gestures)} gestures to {CONFIG_FILE}.")
    for k, v in saved_gestures.items():
        print(f"  - {v['name']} ({k}): Configured")
    print("=" * 65)
    print("You can now run 'python mac_gesture_control.py' to use your custom movements!")


if __name__ == "__main__":
    main()
