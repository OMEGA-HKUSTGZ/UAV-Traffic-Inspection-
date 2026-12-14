# 无人机智能勘查大屏

## 这是什么

- React + TypeScript 勘查工作台。开发与评审使用仓库公开的 LAB.mp4，现场通过 MediaMTX 接收视频。
- 参见 [OMEGA 基建规范](https://github.com/OMEGA-HKUSTGZ/.github-private/blob/main/STANDARD.md)。

## 写在哪里

- `src/main.tsx`、`src/Panels.tsx` 和 `src/style.css` 管界面，`src/video.ts` 管播放器，`src/data.ts` 管样例和图库。
- `detect.py` 是独立的算法演示，dashboard.py 复用其 track 函数，src/feed.ts 负责逐帧渲染。保留 `vendor/reader.js` 上游代码和授权。
- 部署说明在 `docs/dashboard.md`。PR 检查与发布入口为 `.github/workflows/dashboard.yml`。

## 怎么检查

- 使用 Python 3.10+、Node.js 22.12+ 和带 libx264 的 FFmpeg（含 ffprobe），先执行 `npm ci`。
- 提交前执行 `npm run check`。它会检查帧协议、类型、构建预览并核对入口、媒体大小和时间轴。
- 改播放行为时再检查回放跳转、抓拍和断流恢复。现场构建用 `npm run build`。

## 坑

- LAB 检测框已写入画面，摘录标签只对应这份录像。实时流与其他本地视频不使用这些统计。检测服务的画面和标注必须来自同一帧。
- PR 预览为公开子目录。保持相对资源路径，不提交内部素材、现场配置、凭据或构建产物。
- 由共享 Action 发布和删除预览。不要手工更改发布仓库。
