# 无人机勘查大屏联调

## 出发前准备

从 GitHub Actions 下载并解压 `UAV-Inspection-Offline`，或从源码运行 `npm ci` 和 `npm run build` 生成 `dist/`。现场包已含前端，不需要 Node.js。在检测电脑上使用原来能运行 `detect.py` 的 Python 3.10+ 环境，联网时先安装依赖。

```sh
python -m pip install -r requirements.txt
```

沿用本机 PyTorch 环境和可信的 YOLO11 权重。把 `yolo11n.pt` 放在 `dashboard.py` 旁边，或用 `--model` 指向已有文件。包内不含 Python、依赖、权重或 MediaMTX。请在断开外网前用一段未画框的视频试跑一次。

```sh
python dashboard.py --video "traffic.mp4"
```

替换成实际文件路径。页面会标明「录像推理」，文件循环时重新开始跟踪。仓库里的 LAB.mp4 已有检测框，适合检查回放，不适合评估模型。按 Ctrl+C 停止。Windows 也可以在已激活检测环境的终端运行 `start-dashboard.cmd`，参数相同。

## 现场接法

1. 启动无人机和 MediaMTX。先在检测电脑验证 RTSP 源可播放。默认沿用 `detect.py` 中的 `rtsp://192.168.8.151:8554/live/dji`，如有变动可用 `--source` 指定。
2. **检测电脑直接投屏**时，运行 `python dashboard.py`，在本机 Chrome 打开 <http://127.0.0.1:5187/>。
3. **另一台电脑看大屏**时，两台电脑连接到同一可信局域网。假设 MediaMTX 在检测电脑上，检测电脑的内网 IPv4 为 `192.168.8.20`，可运行以下命令。请替换为实际地址。

```sh
python dashboard.py --source rtsp://127.0.0.1:8554/live/dji --bind 192.168.8.20
```

展示电脑打开 `http://192.168.8.20:5187/`。如果 MediaMTX 在第三台电脑，`--source` 填那台电脑的 RTSP 地址，`--bind` 仍填检测电脑自己的 IPv4。默认只监听本机。分机模式没有登录验证，能访问此端口的设备都可查看画面，限可信内网使用，不要映射到公网。端口冲突可加 `--port 5190`。

## 验收

- 现场运行一个 `dashboard.py` 即可。它复用 `detect.py` 的 YOLO11、ByteTrack 和置信度阈值。原有 `python detect.py` 仍可独立查看 OpenCV 窗口。
- 确认左上角为「现场检测」。每次发送一张 JPEG 和同一帧的目标数据，前端按原图坐标绘制。切换「原始画面」只隐藏叠框，后台继续推理。多个浏览器共享同一份推理结果。
- 比对画面、类别、置信度和跟踪 ID。机动车统计包含汽车、公交车、卡车和摩托车。ID 是本次跟踪编号，重连后可能重新编号。每帧耗时是检测和跟踪处理时间，显示帧率是浏览器收到并绘制的帧率。传输上限为 1280 像素宽、约 20 帧/秒，实际速度取决于显卡和网络。
- 试一次抓拍、下载和全屏。抓拍保存当前画面（含当时可见的框）。本地图库在当前浏览器站点的 IndexedDB 中，清理站点数据或换机前先下载。
- 停推后确认旧画面和数字消失，恢复推流后确认自动重连。若显示「推理服务异常」，在检测电脑终端检查模型文件、依赖和 Python 环境，修复后重启。
- 分机打不开页面时先确认终端地址、本机网络和端口可达性。如果页面能开但没有画面，检查检测电脑能否读取 RTSP。不要把含密码的地址、权重或内网配置提交到仓库。

## 只看视频

在带 Node.js 22.12+ 的电脑上运行 `node serve.mjs`，打开 <http://127.0.0.1:5186/>。此模式不启动推理。可播放 LAB 录像、打开本地文件，或从「切换视频源」接入 MediaMTX WebRTC 播放页或 WHEP 地址（例如 `http://127.0.0.1:8889/live/dji`）。浏览器不直接播放 RTSP。只有带框流时填主视频流，另有独立检测流时可填第二路。外部视频不会沿用 LAB 的统计。

WebRTC 读取使用 [MediaMTX v1.22.1 官方脚本](https://github.com/bluenviron/mediamtx/blob/v1.22.1/internal/servers/webrtc/reader.js)，授权见 `dist/MediaMTX-LICENSE.txt`。
