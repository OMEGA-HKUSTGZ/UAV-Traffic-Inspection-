# 无人机智能勘查系统

大屏展示无人机视频与检测结果，支持关键帧跳转、抓拍和全屏投放。默认播放仓库中的 `LAB.mp4`。画面内已有检测框，右侧统计来自每秒一帧的标签摘录。

## 快速开始

安装 Node.js 22.12 或更新版本，在仓库根目录运行以下命令，然后用 Chrome 打开终端给出的地址。

```sh
npm ci
npm run dev
```

用 `npm run build` 生成离线版，再用 `npm start` 启动。详见[离线部署和现场联调](docs/dashboard.md)。

## 视频接入

[图传架构](https://github.com/OMEGA-HKUSTGZ/UAV-Traffic-Inspection-/issues/2)中，无人机视频由遥控器推到 MediaMTX。两种接入方式分别用于算法和大屏。

- `detect.py` 从 RTSP 读取视频，使用 YOLO 和 ByteTrack，在 OpenCV 窗口显示检测画面。局域网测试源为 `rtsp://192.168.8.151:8554/live/dji`。
- 大屏从「切换视频源」接入 WebRTC。若需在浏览器内查看检测画面，须先将算法输出发布为可播放的流。仅运行 `detect.py` 不会生成该流。

## PR 评审

安装带 libx264 的 FFmpeg 和 ffprobe 后执行 `npm run check`。同仓库 PR 通过检查后，机器人会在评论中给出独立的在线预览地址。预览使用公开样例的静音压缩版，抓拍仅在本次页面会话中保留。合并或关闭 PR 时自动清理。
