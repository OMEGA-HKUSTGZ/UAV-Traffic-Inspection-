"""Read-only, same-origin dashboard for a single YOLO/ByteTrack worker."""

import argparse
import asyncio
import ipaddress
import json
import os
import struct
import threading
import time
from pathlib import Path

from detect import DEFAULT_SOURCE, track

ROOT = Path(__file__).resolve().parent
MAX_AGE = 3.0


def detections(result):
    boxes = result.boxes.cpu()
    ids = boxes.id.tolist() if boxes.id is not None else [None] * len(boxes)
    return [
        {
            "label": result.names[int(cls)],
            "confidence": round(score * 100),
            "id": int(identity) if identity is not None else None,
            "box": [round(v, 5) for v in coords],
        }
        for cls, score, identity, coords in zip(
            boxes.cls.tolist(), boxes.conf.tolist(), ids, boxes.xyxyn.tolist()
        )
    ]


def packet(metadata, jpeg):
    # One length-prefixed UTF-8 JSON header and its own image. Never mix frames.
    head = json.dumps(metadata, allow_nan=False, separators=(",", ":")).encode()
    return struct.pack(">I", len(head)) + head + jpeg


class Feed:
    """One latest frame for all viewers. A slow viewer cannot queue old pictures."""

    def __init__(self):
        self.changed = asyncio.Event()
        self.seq = 0
        self.state = "starting"
        self.body = None
        self.timestamp = 0.0

    def publish(self, state, body=None, timestamp=0.0):
        self.state, self.body, self.timestamp = state, body, timestamp
        self.seq += 1
        self.changed.set()
        self.changed = asyncio.Event()

    async def read(self, after):
        if after == str(self.seq):
            try:
                await asyncio.wait_for(self.changed.wait(), 1.0)
            except asyncio.TimeoutError:
                pass
        if self.body is None:
            return self.seq, self.state, None
        if time.monotonic() - self.timestamp > MAX_AGE:
            return self.seq, "stalled", None
        if after == str(self.seq):
            return self.seq, "waiting", None
        return self.seq, "ok", self.body


class Camera:
    """Drain RTSP even when inference is slower. Pace local files at their source FPS."""

    def __init__(self, source, is_file):
        self.source, self.is_file = source, is_file
        self.lock = threading.Condition()
        self.stop = threading.Event()
        self.latest = None
        self.session = 0

    def run(self):
        import cv2

        while not self.stop.is_set():
            cap = None
            try:
                if self.is_file:
                    cap = cv2.VideoCapture(self.source)
                else:
                    cap = cv2.VideoCapture(
                        self.source,
                        cv2.CAP_FFMPEG,
                        [
                            cv2.CAP_PROP_OPEN_TIMEOUT_MSEC,
                            4000,
                            cv2.CAP_PROP_READ_TIMEOUT_MSEC,
                            3500,
                        ],
                    )
                if not cap.isOpened():
                    raise RuntimeError("capture unavailable")
                self.session += 1
                fps = cap.get(cv2.CAP_PROP_FPS) or 25
                due = time.monotonic()
                while not self.stop.is_set():
                    ok, frame = cap.read()
                    if not ok:
                        break
                    if self.is_file:
                        self.stop.wait(max(0, due - time.monotonic()))
                        due += 1 / max(1, min(fps, 120))
                    with self.lock:
                        self.latest = (self.session, time.monotonic(), frame)
                        self.lock.notify()
            except (RuntimeError, cv2.error, OSError, ValueError) as exc:
                print(f"视频源连接失败，正在重试 ({type(exc).__name__})", flush=True)
            finally:
                if cap is not None:
                    cap.release()
            with self.lock:
                self.latest = None
            self.stop.wait(0.2 if self.is_file else 1.5)

    def take(self):
        with self.lock:
            self.lock.wait_for(lambda: self.latest is not None, timeout=1)
            item, self.latest = self.latest, None
            return item


def infer(camera, model_path, publish):
    import cv2
    import lap  # noqa: F401 - ByteTrack must be available before going offline
    from ultralytics import YOLO

    model = YOLO(model_path)
    previous = None
    last_sent = 0
    while not camera.stop.is_set():
        item = camera.take()
        if not item:
            publish("disconnected")
            continue
        session, captured, frame = item
        if session != previous:
            for tracker in getattr(model.predictor, "trackers", []):
                tracker.reset()
            previous = session
        # Limit LAN bandwidth; discard intermediate frames rather than accumulate lag.
        if captured - last_sent < 0.049:
            continue
        last_sent = captured
        height, width = frame.shape[:2]
        if width > 1280:
            frame = cv2.resize(frame, (1280, round(height * 1280 / width)))
        started = time.monotonic()
        result = track(model, frame)
        targets = detections(result)
        elapsed = round((time.monotonic() - started) * 1000, 1)
        ok, jpg = cv2.imencode(".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, 82])
        if ok and time.monotonic() - captured < MAX_AGE:
            payload = packet(
                {"targets": targets, "processingMs": elapsed}, jpg.tobytes()
            )
            publish("ok", payload, captured)


def application(args):
    from aiohttp import web

    dist = ROOT / "dist"
    html = (dist / "index.html").read_text(encoding="utf-8")
    kind = "file" if args.video else "rtsp"
    html = html.replace("<head>", f'<head><meta name="uav-feed" content="{kind}">', 1)
    app = web.Application()
    feed = Feed()
    camera = Camera(args.video or args.source, bool(args.video))

    async def start(_):
        loop = asyncio.get_running_loop()

        def publish(*values):
            if not camera.stop.is_set():
                loop.call_soon_threadsafe(feed.publish, *values)

        def worker():
            try:
                infer(camera, args.model, publish)
            except Exception as exc:  # noqa: BLE001 - report any model failure to every viewer
                print(
                    f"检测失败，请检查权重和运行环境 ({type(exc).__name__})", flush=True
                )
                publish("failed")
                camera.stop.set()

        threads = [
            threading.Thread(target=task, daemon=True) for task in (camera.run, worker)
        ]
        for thread in threads:
            thread.start()
        yield
        camera.stop.set()
        for thread in threads:
            await asyncio.to_thread(thread.join, 6)

    async def index(_):
        return web.Response(
            text=html, content_type="text/html", headers={"Cache-Control": "no-store"}
        )

    async def frame(request):
        # No cross-origin clients, remote source control, or credentials in browser data.
        if request.headers.get("Sec-Fetch-Site", "same-origin") != "same-origin":
            raise web.HTTPForbidden()
        seq, status, body = await feed.read(request.query.get("after"))
        headers = {
            "X-Frame-Id": str(seq),
            "X-Feed-State": status,
            "Cache-Control": "no-store",
            "Cross-Origin-Resource-Policy": "same-origin",
        }
        return web.Response(status=200 if body else 204, body=body, headers=headers)

    app.cleanup_ctx.append(start)
    app.router.add_get("/", index)
    app.router.add_get("/index.html", index)
    app.router.add_get("/api/frame", frame)
    app.router.add_static("/assets/", dist / "assets")
    return app


def main():
    parser = argparse.ArgumentParser(
        description="在检测电脑本机或指定局域网 IP 启动无人机勘查大屏"
    )
    inputs = parser.add_mutually_exclusive_group()
    inputs.add_argument(
        "--source",
        default=os.getenv("UAV_SOURCE", DEFAULT_SOURCE),
        help="MediaMTX RTSP 地址",
    )
    inputs.add_argument("--video", help="循环读取本地视频，供离线推理测试")
    parser.add_argument("--model", default=os.getenv("UAV_MODEL", "yolo11n.pt"))
    parser.add_argument(
        "--bind", default="127.0.0.1", help="本机 IPv4 地址，默认只允许本机访问"
    )
    parser.add_argument("--port", type=int, default=5187)
    args = parser.parse_args()
    try:
        addr = ipaddress.IPv4Address(args.bind)
    except ValueError:
        parser.error("--bind 请填检测电脑的 IPv4 地址")
    if not (
        addr.is_loopback
        or any(
            addr in ipaddress.ip_network(n)
            for n in ("10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16")
        )
    ):
        parser.error("只支持本机或指定的私有局域网地址")
    if not (ROOT / "dist/index.html").is_file():
        parser.error("缺少 dist，请先运行 npm run build 或使用离线包")
    if not Path(args.model).is_file():
        parser.error(
            "缺少本地模型，请把已有的 yolo11n.pt 放在运行目录或用 --model 指定"
        )
    if args.video and not Path(args.video).is_file():
        parser.error("找不到 --video 指定的本地视频")
    if not args.video and not args.source.startswith(("rtsp://", "rtsps://")):
        parser.error("请提供 RTSP 源，测试本地文件请使用 --video")
    if not 1 <= args.port <= 65535:
        parser.error("端口必须在 1 至 65535 之间")
    os.environ["YOLO_OFFLINE"] = "true"
    os.environ["YOLO_AUTOINSTALL"] = "false"
    try:
        import cv2  # noqa: F401
        from aiohttp import web
    except ImportError:
        parser.error(
            "请检查 OpenCV 和 aiohttp，请在当前 Python 环境执行 python -m pip install -r requirements.txt"
        )
    print("在展示电脑用 Chrome 打开 http://" + args.bind + ":" + str(args.port) + "/")
    web.run_app(application(args), host=args.bind, port=args.port)


if __name__ == "__main__":
    main()
