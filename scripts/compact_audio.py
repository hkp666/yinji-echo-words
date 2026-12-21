#!/usr/bin/env python3
"""把 SAPI 生成的原始 WAV 压缩成《音记》用的小体积发音文件。

处理步骤：
1. 去掉首尾静音（SAPI 默认在词尾留 0.8 秒以上静音，占掉一半体积）；
2. 重采样到 16 kHz / 16-bit / 单声道（英文朗读清晰度足够，体积再降约 27%）。

用法：python scripts/compact_audio.py <raw_dir> <out_dir>
"""

import os
import shutil
import sys
import wave

import audioop

BLOCK = 256
TARGET_RATE = 16000
THRESH_RATIO = 0.02
MARGIN_SEC = 0.06


def compact(src, dst):
    """压缩单个 WAV。返回 (是否成功, 原始字节, 压缩后字节)。"""
    with wave.open(src, 'rb') as wav:
        channels = wav.getnchannels()
        width = wav.getsampwidth()
        rate = wav.getframerate()
        frames = wav.readframes(wav.getnframes())

    src_size = os.path.getsize(src)

    # 非 16-bit 单声道就原样复制，避免破坏音频。
    if channels != 1 or width != 2:
        shutil.copyfile(src, dst)
        return True, src_size, os.path.getsize(dst)

    peak = audioop.max(frames, 2)
    if peak <= 0:
        shutil.copyfile(src, dst)
        return True, src_size, os.path.getsize(dst)

    threshold = max(1, int(peak * THRESH_RATIO))
    total = len(frames) // 2
    first = None
    last = None
    for start in range(0, total, BLOCK):
        end = min(start + BLOCK, total)
        if audioop.max(frames[start * 2 : end * 2], 2) >= threshold:
            if first is None:
                first = start
            last = end

    if first is None:
        shutil.copyfile(src, dst)
        return True, src_size, os.path.getsize(dst)

    margin = int(MARGIN_SEC * rate)
    begin = max(0, first - margin)
    finish = min(total, last + margin)
    trimmed = frames[begin * 2 : finish * 2]

    converted, _ = audioop.ratecv(trimmed, 2, 1, rate, TARGET_RATE, None, 1, 0)

    with wave.open(dst, 'wb') as out:
        out.setnchannels(1)
        out.setsampwidth(2)
        out.setframerate(TARGET_RATE)
        out.writeframes(converted)

    return True, src_size, os.path.getsize(dst)


def main():
    if len(sys.argv) != 3:
        raise SystemExit('用法: python compact_audio.py <raw_dir> <out_dir>')

    raw_dir, out_dir = sys.argv[1], sys.argv[2]
    os.makedirs(out_dir, exist_ok=True)

    files = sorted(name for name in os.listdir(raw_dir) if name.lower().endswith('.wav'))
    if not files:
        raise SystemExit('原始目录里没有 WAV 文件：' + raw_dir)

    before = 0
    after = 0
    failed = []
    for index, name in enumerate(files, 1):
        src = os.path.join(raw_dir, name)
        dst = os.path.join(out_dir, name)
        try:
            ok, src_size, dst_size = compact(src, dst)
            if not ok:
                failed.append(name)
            before += src_size
            after += dst_size
        except Exception as exc:  # noqa: BLE001 - 单个文件失败不影响整批
            failed.append(name)
            print('失败 %s: %s' % (name, exc))
        if index % 500 == 0:
            print('已压缩 %d/%d' % (index, len(files)), flush=True)

    print('完成：%d 个文件，%.1f MB -> %.1f MB（节省 %.0f%%）' % (
        len(files) - len(failed),
        before / 1024 / 1024,
        after / 1024 / 1024,
        (1 - after / before) * 100 if before else 0,
    ))
    if failed:
        print('失败文件：%s' % ', '.join(failed[:20]))
        raise SystemExit(1)


if __name__ == '__main__':
    main()
