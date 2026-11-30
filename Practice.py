# import cv2 as cv, time

# cap = cv.VideoCapture(0)

# cap.set(cv.CAP_PROP_FRAME_WIDTH, 640)
# cap.set(cv.CAP_PROP_FRAME_HEIGHT, 480)

# print("size:", cap.get(cv.CAP_PROP_FRAME_WIDTH), "x", cap.get(cv.CAP_PROP_FRAME_HEIGHT))
# print("reported fps:", cap.get(cv.CAP_PROP_FPS))

# start = time.time()
# for _ in range(100):
#     cap.read()
# print("real fps:", 100 / (time.time() - start))
# cap.release()

import cv2 as cv
import mediapipe as mp
import time
ptime = 0
ctime = 0
cap = cv.VideoCapture(0)
cap.set(cv.CAP_PROP_FRAME_WIDTH, 640)
cap.set(cv.CAP_PROP_FRAME_HEIGHT, 480)
mpDraw = mp.solutions.drawing_utils
mpHands = mp.solutions.hands
hands = mpHands.Hands(max_num_hands=1, model_complexity=0)
dot_style  = mpDraw.DrawingSpec(color=(0, 0, 255), thickness=2, circle_radius=4)   # RED dots
line_style = mpDraw.DrawingSpec(color=(0, 255, 0), thickness=2)                    # green lines

while True:
    t0 = time.time()
    success, img = cap.read()
    t1 = time.time()

    imgRGB = cv.cvtColor(img, cv.COLOR_BGR2RGB)
    result = hands.process(imgRGB)
    t2 = time.time()

    if result.multi_hand_landmarks:
        for no_hand in result.multi_hand_landmarks:
            mpDraw.draw_landmarks(img, no_hand, mpHands.HAND_CONNECTIONS, dot_style, line_style)

    ctime = time.time()
    fps = 1 / (ctime - ptime) if ctime > ptime else 0
    ptime = ctime

    cv.putText(img, str(int(fps)), (20, 90), cv.FONT_HERSHEY_TRIPLEX, 3, (255, 0, 255), 3)
    cv.imshow("VIDEO", img)
    cv.waitKey(1)
    t3 = time.time()

    print(f"camera {(t1-t0)*1000:.0f} ms | mediapipe {(t2-t1)*1000:.0f} ms | draw+show {(t3-t2)*1000:.0f} ms")
# import cv2 as cv
# import mediapipe as mp

# cap = cv.VideoCapture(0)

# mphands = mp.solutions.hands.Hands()
# while True:
#     s , img = cap.read()
#     imgRGB = cv.cvtColor(img,cv.COLOR_BGR2RGB)
#     result = mphands.process(imgRGB)

#     if result.multi_hand_landmarks:
#         for handLMs in result.multi_hand_landmarks:
#             mp.solutions.drawing_utils.draw_landmarks(img,handLMs,mp.solutions.hands.HAND_CONNECTIONS)


#     cv.imshow("Video",img)
#     cv.waitKey(1)

