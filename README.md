# 钢琴练曲

给学琴一年左右、弹着玩的人。每天先玩一分钟合奏，然后四步随便挑：边弹边懂、练手、音块、延伸（改写、流行、吉他、爵士）。不打卡，分数想看再看。

用 Chrome 打开网页，用 USB 接上电钢琴，第一次点“允许”，以后会自动连接。Safari 不支持 Web MIDI，读不到琴键。练习记录只存在各台电脑自己的浏览器里。

网页是 `index.html`，钢琴采样在 `piano.js`（中等力度）和 `piano2.js`（轻、重），讲解录音在 `voice/`（文件名是讲稿文字的哈希，改了讲稿要重新生成，没有录音的句子只显示文字），没有别的依赖，改完推送到 `main` 就会上线。

谱面符号的轮廓取自 [Bravura](https://github.com/steinbergmedia/bravura) 字体（SIL Open Font License 1.1）。

钢琴采样取自 [Salamander Grand Piano V3](https://archive.org/details/SalamanderGrandPianoV3)，作者 Alexander Holm，[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)，有截短和重新压缩。

讲解人声由 [Kokoro-82M v1.1-zh](https://huggingface.co/hexgrad/Kokoro-82M-v1.1-zh)（Apache 2.0）预先生成。

《小步舞曲》的指法是自己排的，和几份公开乐谱的指法对照过，没有请钢琴老师审过。

“问老师”从浏览器直接调用 DeepSeek 官方接口，密钥由使用者自己填，只存在自己的浏览器里。不要把密钥写进这个仓库。

合奏页在 `duet/`：钢琴、吉他分轨录音，扒谱，导出，说明见 `duet/README.md`。
