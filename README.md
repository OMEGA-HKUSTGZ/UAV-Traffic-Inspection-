# 无人机智能勘查系统

在大屏查看无人机画面、车辆和行人统计、跟踪 ID 与置信度。可以切换原始画面和带框画面，抓拍后可在图库查看、下载。

## 现场 AI 检测

1. 在 PR 的 **Checks → UAV dashboard → Summary → Artifacts** 下载 `UAV-Inspection-Offline` 并解压，或在源码目录用 Node.js 22.12+ 执行 `npm ci` 和 `npm run build`。
2. 在运行 `detect.py` 的 Python 环境中，提前联网执行 `python -m pip install -r requirements.txt`，将已有的 `yolo11n.pt` 放在解压目录。安装时保留原有的 PyTorch 环境。
3. 确认 MediaMTX 有 RTSP 输入。在解压目录执行 `python dashboard.py`，用 Chrome 打开 <http://127.0.0.1:5187/>。无需另开 `detect.py` 或启动 Node.js 服务。

检测电脑和大屏分开时，在检测电脑运行 `python dashboard.py --bind 检测电脑的内网IPv4`，在大屏浏览器打开终端打印的地址。详见[同机、分机和离线排练说明](docs/dashboard.md)。

## 开发与评审

- `npm run dev` 启动纯前端。默认播放 `LAB.mp4`，右侧为录像标签摘录，独立的 WebRTC 播放入口可用于查看现有流。
- `npm run check` 检查类型、帧协议和预览产物。需要 Python 3.10+、FFmpeg（libx264）和 ffprobe。CI 对同仓库 PR 自动构建预览和现场包，合并或关闭后清理预览。
- 线上预览只展示公开录像，刷新会清空抓拍。它不会连接现场的检测服务。

[视频传输架构](https://github.com/OMEGA-HKUSTGZ/UAV-Traffic-Inspection-/issues/2) · [前端需求](UI.md)
