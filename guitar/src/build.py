# 合成单文件页面。用法：python3 build.py 输出路径 [--site]（--site 会加上回主页的链接）
import sys,os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
R=lambda f:open(f,encoding='utf-8').read()
out=sys.argv[1] if len(sys.argv)>1 else '一个人的乐队.html'
s=R('page.html')
for k,f in [('/*SOUNDS*/','sounds.json'),('/*MUSIC*/','music.js'),('/*DSP*/','dsp.js'),('/*EAR*/','ear.js')]:
    assert s.count(k)==1,k; s=s.replace(k,R(f))
if '--site' in sys.argv: s=s.replace('<h1>','<p style="margin:0 0 8px"><a href="../">← 回到练琴</a>　<a href="../duet/">和钢琴合奏、录音</a></p><h1>',1)
open(out,'w',encoding='utf-8').write(s);print(len(s))
