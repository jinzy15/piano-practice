# 合奏页

网址：`/duet/`。没有构建步骤，改完推送就上线。

- `core.js`：纯计算（和弦、按法、扒谱草稿、听速度、录音取舍、MIDI 和 WAV）。
- `sound.js`：钢琴和吉他音色、混音、排程。播放和导出共用，导出的就是听到的。
- `sheet.js`：谱面和和弦图。`app.js`：界面、录音、本机存储、改谱、导出。
- `worker.js`：后台线程，跑识谱模型、放慢和 MP3。`rec-worklet.js`：收输入声音。
- 钢琴采样用上一级的 `piano.js`、`piano2.js`；示范吉他用 `../guitar/src/sounds.json`，载入不了就改用钢琴音色。

时间对齐：扣掉浏览器报告的输出和输入延迟，剩下的用每遍的“早一点、晚一点”补，改过的数值会用在同一输入的下一遍。

歌、谱、录音都在浏览器的 IndexedDB 里，不上传。不要把有版权的歌、谱或任何人的录音放进仓库。

第三方：`vendor/pitch.js` 和 `vendor/model/` 来自 [Basic Pitch](https://github.com/spotify/basic-pitch-ts)（Apache 2.0，许可见 `vendor/LICENSE-basic-pitch.txt`）和 [TensorFlow.js](https://github.com/tensorflow/tfjs)（Apache 2.0），用 esbuild 合成；推理循环是自己写的，取音符用原库。`vendor/lame.js` 是未改动的 [@breezystack/lamejs](https://www.npmjs.com/package/@breezystack/lamejs)（LGPL，[LAME](https://lame.sourceforge.io)）。谱面符号取自 Bravura（OFL 1.1）。
