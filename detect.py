"""Existing OpenCV viewer, with the same detection settings as the web dashboard."""

import os

DEFAULT_SOURCE = "rtsp://192.168.8.151:8554/live/dji"


def track(model, frame):
    return model.track(
        frame, persist=True, conf=0.3, tracker="bytetrack.yaml", verbose=False
    )[0]


def main():
    import cv2
    from ultralytics import YOLO

    model = YOLO(os.getenv("UAV_MODEL", "yolo11n.pt"))
    cap = cv2.VideoCapture(os.getenv("UAV_SOURCE", DEFAULT_SOURCE))
    try:
        while cap.isOpened():
            ok, frame = cap.read()
            if not ok:
                break
            cv2.imshow("UAV Traffic Detection", track(model, frame).plot())
            if cv2.waitKey(1) & 0xFF == ord("q"):
                break
    finally:
        cap.release()
        cv2.destroyAllWindows()


if __name__ == "__main__":
    main()
