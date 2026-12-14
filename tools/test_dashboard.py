"""Protocol checks that do not import OpenCV, Torch or any model weights."""

import json
import struct
import time
import unittest
from types import SimpleNamespace

from dashboard import MAX_AGE, Feed, detections, packet


class Values(list):
    def tolist(self):
        return list(self)


class Boxes:
    cls = Values([0, 1])
    conf = Values([0.874, 0.912])
    id = Values([0, 4])
    xyxyn = Values([[0, 0, 1, 1], [0.2, 0.3, 0.44, 0.61]])

    def cpu(self):
        return self

    def __len__(self):
        return len(self.cls)


class TestFeed(unittest.IsolatedAsyncioTestCase):
    def test_packet(self):
        boxes = Boxes()
        result = SimpleNamespace(boxes=boxes, names={0: "person", 1: "car"})
        body = packet({"targets": detections(result)}, b"jpeg")
        size = struct.unpack(">I", body[:4])[0]
        self.assertEqual(body[4 + size :], b"jpeg")
        targets = json.loads(body[4 : 4 + size])["targets"]
        self.assertEqual(targets[0]["id"], 0)
        self.assertEqual(
            targets[1],
            {"label": "car", "id": 4, "confidence": 91, "box": boxes.xyxyn[1]},
        )
        boxes.id = None
        self.assertIsNone(detections(result)[0]["id"])

    async def test_fanout_reconnect_and_expiry(self):
        feed = Feed()
        self.assertEqual(await feed.read(None), (0, "starting", None))
        feed.publish("ok", b"a", time.monotonic())
        feed.publish("ok", b"b", time.monotonic())
        for viewer in (None, "1"):
            self.assertEqual(await feed.read(viewer), (2, "ok", b"b"))
        feed.publish("disconnected")
        self.assertEqual(await feed.read("2"), (3, "disconnected", None))
        feed.publish("ok", b"c", time.monotonic() - MAX_AGE - 1)
        self.assertEqual(await feed.read("3"), (4, "stalled", None))
        feed.publish("ok", b"d", time.monotonic())
        self.assertEqual(await feed.read("4"), (5, "ok", b"d"))
