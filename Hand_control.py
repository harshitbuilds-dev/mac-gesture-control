import cv2 as cv
import time
import mediapipe as mp
import math as M

cap = cv.VideoCapture(0)
cap.set(cv.CAP_PROP_FRAME_WIDTH, 640)
cap.set(cv.CAP_PROP_FRAME_HEIGHT, 480)

mpHands = mp.solutions.hands
mpDraw = mp.solutions.drawing_utils
hands = mpHands.Hands(max_num_hands=2, model_complexity=1)

ptime = 0

count = 0

dot_style  = mpDraw.DrawingSpec(color=(0, 0, 255), thickness=-1, circle_radius=2)   # RED dots
line_style = mpDraw.DrawingSpec(color=(255, 255, 65), thickness=2)                    # green lines

result = None

while True:
    R_List = []
    success, img = cap.read()
    count += 1

    if count % 2 == 0:
        imgRGB = cv.cvtColor(img, cv.COLOR_BGR2RGB)
        result = hands.process(imgRGB)

    ctime = time.time()
    fps = 1 / (ctime - ptime) if ctime > ptime else 0
    ptime = ctime

    if result and result.multi_hand_landmarks: 
        for no_hand in result.multi_hand_landmarks:
            mpDraw.draw_landmarks(img,no_hand,mpHands.HAND_CONNECTIONS,dot_style,line_style)
            for id,lm in enumerate(no_hand.landmark):
                h,w,c = img.shape
                cx , cy = int(lm.x * w) , int(lm.y * h)
                R_List.append([id,cx,cy])
                if id == 13:
                    cv.circle(img,(cx,cy),5,(0,0,255),-1)

            x1 , y1 = R_List[4][1] , R_List[4][2] #THUMB
            x2 , y2 = R_List[8][1] , R_List[8][2] #INDEX_F
            x3 , y3 = R_List[12][1] , R_List[12][2] #MIDDLE_F
            x4 , y4 = R_List[16][1] , R_List[16][2] #RING_F
            x5 , y5 = R_List[20][1] , R_List[20][2] #PINKY_F
            x6 , y6 = R_List[0][1] , R_List[0][2] #PALM
            x7 , y7 = R_List[13][1] , R_List[13][2] #Lower of Middle 

            dist_I2T = M.sqrt((x1 - x2)**2 + (y1 - y2)**2)
            end_dist = M.sqrt((x2-x5)**2+(y2-y5)**2)
            dist_FULL = M.sqrt((x3 - x6)**2 + (y3 - y6)**2)
            Start_dis = M.sqrt((x1 - x7)**2 + (y1 - y7)**2)

            print((Start_dis/dist_FULL)*100)

        if (Start_dis/dist_FULL)*100 <=2:
            while True:
                tempx , tempy = x3,y3
                DIff = M.sqrt((tempx - x7)**2 + (tempy - y7)**2)
                print((DIff/dist_FULL),"YEs")
                # cv.putText(img , str(int(fps)) , (20,90) , cv.FONT_HERSHEY_TRIPLEX,2,(255,0,150))
                cv.imshow ("VIDEO",img)
                if cv.waitKey(1) & 0xFF == ord("q"):
                    break
                if (end_dist/dist_FULL)*100 < 5:
                    break

                
    cv.putText(img , str(int(fps)) , (20,90) , cv.FONT_HERSHEY_TRIPLEX,2,(255,0,150))
    cv.imshow ("VIDEO",img)
    if cv.waitKey(1) & 0xFF == ord("q"):
        break


