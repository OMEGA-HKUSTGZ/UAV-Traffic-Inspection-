import cv2
from ultralytics import YOLO

model = YOLO("yolo11n.pt")

source = "rtsp://192.168.8.151:8554/live/dji"

cap = cv2.VideoCapture(source)

while cap.isOpened():
    ret, frame = cap.read()

    if not ret:
        break

    results = model.track(
        frame,
        persist=True,
        conf=0.3,
        tracker="bytetrack.yaml",
        verbose=False
    )

    annotated_frame = results[0].plot()

    cv2.imshow("UAV Traffic Detection", annotated_frame)

    if cv2.waitKey(1) & 0xFF == ord("q"):
        break

cap.release()
cv2.destroyAllWindows()