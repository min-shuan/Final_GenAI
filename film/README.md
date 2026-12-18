# 過場原始碼

遊戲已附完整影片，無需執行此步驟。重製影片可於 Linux 專案根目錄安裝 Node.js、@napi-rs/canvas、Noto Serif CJK TC、Python、NumPy、SciPy 和 FFmpeg，再執行以下指令。暫存音檔使用 /tmp/tide.wav，輸出另存為新版影片。

```sh
# 合成海浪與玻璃鐘
python film/sound.py
# 依照 24 fps 將連續影格與音軌合併
node film/render.cjs | ffmpeg -f rawvideo -pixel_format rgba -video_size 1600x900 -framerate 24 -i - -i /tmp/tide.wav -c:v libx264 -crf 17 -preset veryfast -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart SilverTide_Night.mp4
```
