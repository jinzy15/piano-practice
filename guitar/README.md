# 一个人的乐队（吉他页）

网址：`/guitar/`。`index.html` 由 `src/` 合成，改完运行 `python3 src/build.py ../index.html --site`。

- `src/music.js`：原创的鼓、贝斯、和弦、旋律，各层分开。
- `src/dsp.js`、`src/ear.js`：听吉他，认单音和和弦，只在浏览器里计算，不上传。
- `src/sounds.json`：乐器采样，取自 MuseScore MS Basic（MIT，见 `LICENSE-MS-Basic.txt`），由 `src/render.py` 生成。

不要把有版权的歌的谱、旋律或录音放进来。
