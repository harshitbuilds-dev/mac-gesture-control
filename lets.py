import cv2 as cv
import time
import threading
import mediapipe as mp

mpHands = mp.solutions.hands
mpDraw = mp.solutions.drawing_utils
hands = mpHands.Hands(max_num_hands=2, model_complexity=1)

dot_style = mpDraw.DrawingSpec(color=(0, 0, 255), thickness=-1, circle_radius=7)
line_style = mpDraw.DrawingSpec(color=(0, 255, 0), thickness=2)

cap = cv.VideoCapture(0)
# cap.set(cv.CAP_PROP_FRAME_WIDTH, 640)
# cap.set(cv.CAP_PROP_FRAME_HEIGHT, 480)

latest_frame = None
latest_result = None
running = True
lock = threading.Lock()

def detect_loop():
    global latest_result
    last = None
    while running:
        with lock:
            frame = latest_frame
        if frame is None or frame is last:
            time.sleep(0.001)          # no new frame yet
            continue
        last = frame
        rgb = cv.cvtColor(frame, cv.COLOR_BGR2RGB)
        latest_result = hands.process(rgb)

threading.Thread(target=detect_loop, daemon=True).start()

ptime = time.time()
fps = 0
while True:
    success, img = cap.read()
    if not success:
        break

    with lock:
        latest_frame = img.copy()      # give the detector its own copy

    result = latest_result
    if result and result.multi_hand_landmarks:
        for hand in result.multi_hand_landmarks:
            mpDraw.draw_landmarks(img, hand, mpHands.HAND_CONNECTIONS, dot_style, line_style)

    ctime = time.time()
    fps = 0.9 * fps + 0.1 * (1 / (ctime - ptime))   # smoothed
    ptime = ctime

    cv.putText(img, str(int(fps)), (20, 60), cv.FONT_HERSHEY_TRIPLEX, 2, (255, 0, 255), 2)
    cv.imshow("VIDEO", img)
    if cv.waitKey(1) & 0xFF == ord("q"):
        break

running = False
cap.release()
cv.destroyAllWindows()