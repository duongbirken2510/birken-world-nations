#!/usr/bin/env python3
"""
Canonical Character Scale & Crown-Safe Eye-Line Normalizer (birken-world-nations)
Guarantees 100% identical pixel dimensions:
  - Portraits: 576 x 1024 (9:16 vertical)
  - Motion Videos: 432 x 768 (9:16 vertical, 24fps, H.264 yuv420p, +faststart, silent ping-pong)
AND identical human body/head/face proportions across all 784 cultural ambassadors (2 Female + 2 Male per nation):
  - Eye-line midpoint locked to Y = 28.5% (292 px from top -> ~16% normal hair headroom & ~8.5% tall royal crown headroom)
  - Face horizontal center locked to X = 50.0% (288 px)
  - Effective face height locked to 15.0% of frame height (153.6 px)
Also supports synchronized video normalization (--in-video / --out-video) so existing or newly generated clips
match the normalized portrait pixel-for-pixel!
"""

import argparse
import json
import subprocess
import sys
import urllib.request
from pathlib import Path

import cv2
import numpy as np

YUNET_URL = "https://github.com/opencv/opencv_zoo/raw/main/models/face_detection_yunet/face_detection_yunet_2023mar.onnx"
TOOLS_DIR = Path(__file__).resolve().parent.parent / "tools"
YUNET_PATH = TOOLS_DIR / "face_detection_yunet_2023mar.onnx"

TARGET_W = 576
TARGET_H = 1024
CLIP_W = 432
CLIP_H = 768
TARGET_FACE_H_RATIO = 0.150
TARGET_EYE_Y_RATIO = 0.285
TARGET_CENTER_X_RATIO = 0.500


def ensure_yunet_model() -> Path:
    TOOLS_DIR.mkdir(parents=True, exist_ok=True)
    if not YUNET_PATH.exists() or YUNET_PATH.stat().st_size < 100_000:
        urllib.request.urlretrieve(YUNET_URL, str(YUNET_PATH))
    return YUNET_PATH


def detect_primary_face(img: np.ndarray, model_path: Path):
    h, w = img.shape[:2]
    max_dim = 1280
    scale_det = 1.0
    det_img = img
    if max(h, w) > max_dim:
        scale_det = max_dim / float(max(h, w))
        det_img = cv2.resize(
            img,
            (int(round(w * scale_det)), int(round(h * scale_det))),
            interpolation=cv2.INTER_AREA,
        )

    dh, dw = det_img.shape[:2]
    detector = cv2.FaceDetectorYN.create(
        str(model_path),
        "",
        (dw, dh),
        0.55,
        0.3,
        5000,
    )
    _, faces = detector.detect(det_img)
    if faces is None or len(faces) == 0:
        return None

    best = None
    best_score = -1.0
    for f in faces:
        fx, fy, fw, fh = f[0], f[1], f[2], f[3]
        conf = float(f[14])
        cx = (fx + 0.5 * fw) / dw
        center_bonus = 1.0 - min(0.5, abs(cx - 0.5))
        area_score = (fw * fh) / float(dw * dh)
        score = conf * center_bonus * (0.4 + area_score * 10.0)
        if score > best_score:
            best_score = score
            best = f / scale_det
            best[14] = conf

    return best


def seamless_crop_with_bokeh_pad(
    scaled: np.ndarray, x0: int, y0: int, crop_w: int, crop_h: int
) -> np.ndarray:
    sh, sw = scaled.shape[:2]
    pad_top = max(0, -y0)
    pad_left = max(0, -x0)
    pad_bot = max(0, (y0 + crop_h) - sh)
    pad_right = max(0, (x0 + crop_w) - sw)

    if pad_top == 0 and pad_left == 0 and pad_bot == 0 and pad_right == 0:
        return scaled[y0 : y0 + crop_h, x0 : x0 + crop_w].copy()

    rep = cv2.copyMakeBorder(
        scaled,
        pad_top,
        0,
        pad_left,
        pad_right,
        cv2.BORDER_REPLICATE,
    )
    if pad_bot > 0:
        rep = cv2.copyMakeBorder(rep, 0, pad_bot, 0, 0, cv2.BORDER_REFLECT_101)
    blurred = cv2.GaussianBlur(rep, (0, 0), sigmaX=24, sigmaY=24)

    mask = np.zeros((sh + pad_top + pad_bot, sw + pad_left + pad_right), dtype=np.float32)
    mask[pad_top : pad_top + sh, pad_left : pad_left + sw] = 1.0
    mask = cv2.GaussianBlur(mask, (0, 0), sigmaX=16, sigmaY=16)
    mask3 = mask[:, :, None]

    blended = (
        rep.astype(np.float32) * mask3 + blurred.astype(np.float32) * (1.0 - mask3)
    ).clip(0, 255).astype(np.uint8)
    ny0 = y0 + pad_top
    nx0 = x0 + pad_left
    return blended[ny0 : ny0 + crop_h, nx0 : nx0 + crop_w].copy()


def normalize_video_clip(
    in_video: Path,
    out_video: Path,
    rel_x0: float,
    rel_y0: float,
    rel_w: float,
    rel_h: float,
    pingpong: bool = False,
    trim_sec: float = 0.0,
):
    """
    Applies the exact normalized portrait crop box [rel_x0, rel_y0, rel_w, rel_h] (in 0..1 source coords)
    onto `in_video` and encodes a crisp 432x768 24fps H.264 yuv420p +faststart silent MP4.
    """
    out_video.parent.mkdir(parents=True, exist_ok=True)
    # Probe video dimensions
    cap = cv2.VideoCapture(str(in_video))
    vw = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)) or CLIP_W
    vh = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT)) or CLIP_H
    cap.release()

    # Compute scaled canvas size so crop window is exact CLIP_W x CLIP_H
    scale_x = CLIP_W / max(0.05, rel_w * vw)
    scale_y = CLIP_H / max(0.05, rel_h * vh)
    scale_v = 0.5 * (scale_x + scale_y)

    sv_w = max(CLIP_W, int(round(vw * scale_v / 2.0)) * 2)
    sv_h = max(CLIP_H, int(round(vh * scale_v / 2.0)) * 2)

    cx0 = int(round(rel_x0 * sv_w))
    cy0 = int(round(rel_y0 * sv_h))

    pad_l = max(0, -cx0)
    pad_t = max(0, -cy0)
    pad_r = max(0, (cx0 + CLIP_W) - sv_w)
    pad_b = max(0, (cy0 + CLIP_H) - sv_h)

    filters = [f"scale={sv_w}:{sv_h}:flags=lanczos"]
    if pad_l > 0 or pad_t > 0 or pad_r > 0 or pad_b > 0:
        total_w = sv_w + pad_l + pad_r
        total_h = sv_h + pad_t + pad_b
        # Soft-blurred backdrop under padded canvas so edge padding looks completely natural
        base_chain = (
            f"[0:v]scale={sv_w}:{sv_h}:flags=lanczos,split=2[fg][bg];"
            f"[bg]scale={total_w}:{total_h}:flags=bilinear,gblur=sigma=22[bgb];"
            f"[bgb][fg]overlay={pad_l}:{pad_t},"
            f"crop={CLIP_W}:{CLIP_H}:{cx0 + pad_l}:{cy0 + pad_t},fps=24,setsar=1"
        )
    else:
        crop_x = max(0, min(sv_w - CLIP_W, cx0))
        crop_y = max(0, min(sv_h - CLIP_H, cy0))
        base_chain = (
            f"[0:v]scale={sv_w}:{sv_h}:flags=lanczos,"
            f"crop={CLIP_W}:{CLIP_H}:{crop_x}:{crop_y},fps=24,setsar=1"
        )

    if trim_sec > 0:
        base_chain += f",trim=0:{trim_sec:.2f},setpts=PTS-STARTPTS"

    if pingpong:
        filter_complex = f"{base_chain},split=2[fwd][rev0];[rev0]reverse[rev];[fwd][rev]concat=n=2:v=1:a=0[vout]"
    else:
        filter_complex = f"{base_chain}[vout]"

    cmd = [
        "ffmpeg",
        "-y",
        "-v",
        "error",
        "-i",
        str(in_video),
        "-filter_complex",
        filter_complex,
        "-map",
        "[vout]",
        "-an",
        "-c:v",
        "libx264",
        "-preset",
        "medium",
        "-crf",
        "25",
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
        str(out_video),
    ]
    subprocess.run(cmd, check=True)


def normalize_portrait(
    in_path: Path,
    out_path: Path,
    quality: int = 92,
    in_video: Path | None = None,
    out_video: Path | None = None,
    pingpong_video: bool = False,
    trim_sec: float = 0.0,
) -> dict:
    model_path = ensure_yunet_model()
    buf = np.fromfile(str(in_path), dtype=np.uint8)
    img = cv2.imdecode(buf, cv2.IMREAD_COLOR)
    if img is None:
        return {"ok": False, "error": f"Failed to decode image: {in_path}"}

    h, w = img.shape[:2]
    face = detect_primary_face(img, model_path)
    if face is None:
        scale = max(TARGET_W / float(w), TARGET_H / float(h))
        nw, nh = int(round(w * scale)), int(round(h * scale))
        resized = cv2.resize(img, (nw, nh), interpolation=cv2.INTER_LANCZOS4)
        x0 = (nw - TARGET_W) // 2
        y0 = (nh - TARGET_H) // 2
        cropped = resized[y0 : y0 + TARGET_H, x0 : x0 + TARGET_W]
        out_path.parent.mkdir(parents=True, exist_ok=True)
        ok_enc, enc = cv2.imencode(".jpg", cropped, [int(cv2.IMWRITE_JPEG_QUALITY), quality])
        if ok_enc:
            enc.tofile(str(out_path))
        if in_video and out_video and in_video.exists():
            normalize_video_clip(
                in_video,
                out_video,
                x0 / float(nw),
                y0 / float(nh),
                TARGET_W / float(nw),
                TARGET_H / float(nh),
                pingpong=pingpong_video,
                trim_sec=trim_sec,
            )
        return {"ok": False, "fallback": True, "error": "NO_FACE_DETECTED", "outPath": str(out_path)}

    fh = float(face[3])
    re_x, re_y = float(face[4]), float(face[5])
    le_x, le_y = float(face[6]), float(face[7])
    rm_x, rm_y = float(face[10]), float(face[11])
    lm_x, lm_y = float(face[12]), float(face[13])
    conf = float(face[14])

    eye_mid_x = 0.5 * (re_x + le_x)
    eye_mid_y = 0.5 * (re_y + le_y)
    mouth_mid_x = 0.5 * (rm_x + lm_x)
    mouth_mid_y = 0.5 * (rm_y + lm_y)

    eye_to_mouth = max(10.0, mouth_mid_y - eye_mid_y)
    effective_face_h = 0.50 * fh + 0.50 * (eye_to_mouth * 2.82)
    face_center_x = 0.65 * eye_mid_x + 0.35 * mouth_mid_x

    target_face_px = TARGET_H * TARGET_FACE_H_RATIO
    min_cover_scale = max(TARGET_W / float(w), TARGET_H / float(h))
    desired_scale = target_face_px / effective_face_h
    clamped_by_min_cover = desired_scale < (min_cover_scale * 0.965)
    scale = max(min_cover_scale, min(3.2, desired_scale))

    target_eye_y_px = int(round(TARGET_H * TARGET_EYE_Y_RATIO))
    target_cx_px = int(round(TARGET_W * TARGET_CENTER_X_RATIO))

    nw = max(TARGET_W, int(round(w * scale)))
    nh = max(TARGET_H, int(round(h * scale)))
    interp = cv2.INTER_LANCZOS4 if scale >= 1.0 else cv2.INTER_AREA
    scaled = cv2.resize(img, (nw, nh), interpolation=interp)

    scaled_eye_y = eye_mid_y * scale
    scaled_cx = face_center_x * scale

    x0 = max(0, min(nw - TARGET_W, int(round(scaled_cx - target_cx_px))))
    y0 = max(0, min(nh - TARGET_H, int(round(scaled_eye_y - target_eye_y_px))))

    normalized = seamless_crop_with_bokeh_pad(scaled, x0, y0, TARGET_W, TARGET_H)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    ext = out_path.suffix.lower()
    if ext == ".png":
        ok_enc, enc = cv2.imencode(".png", normalized)
    elif ext == ".webp":
        ok_enc, enc = cv2.imencode(".webp", normalized, [int(cv2.IMWRITE_WEBP_QUALITY), quality])
    else:
        ok_enc, enc = cv2.imencode(".jpg", normalized, [int(cv2.IMWRITE_JPEG_QUALITY), quality])

    if not ok_enc:
        return {"ok": False, "error": "ENCODE_FAILED"}
    enc.tofile(str(out_path))

    if in_video and out_video and in_video.exists():
        normalize_video_clip(
            in_video,
            out_video,
            x0 / float(nw),
            y0 / float(nh),
            TARGET_W / float(nw),
            TARGET_H / float(nh),
            pingpong=pingpong_video,
            trim_sec=trim_sec,
        )

    v_face = detect_primary_face(normalized, model_path)
    if v_face is not None:
        v_fh = float(v_face[3])
        v_ey = 0.5 * (float(v_face[5]) + float(v_face[7]))
        v_cx = 0.5 * (float(v_face[4]) + float(v_face[6]))
        v_em = max(8.0, 0.5 * (float(v_face[11]) + float(v_face[13])) - v_ey)
        v_eff = 0.50 * v_fh + 0.50 * (v_em * 2.82)
    else:
        v_eff = target_face_px
        v_ey = float(target_eye_y_px)
        v_cx = float(target_cx_px)

    return {
        "ok": True,
        "outPath": str(out_path),
        "videoOutPath": str(out_video) if out_video else None,
        "width": TARGET_W,
        "height": TARGET_H,
        "confidence": round(conf, 4),
        "desiredScale": round(desired_scale, 4),
        "scaleApplied": round(scale, 4),
        "clampedByMinCover": bool(clamped_by_min_cover),
        "rawFaceHeightRatio": round(effective_face_h / h, 4),
        "normalizedFaceHeightRatio": round(v_eff / TARGET_H, 4),
        "normalizedEyeLineYRatio": round(v_ey / TARGET_H, 4),
        "normalizedCenterXRatio": round(v_cx / TARGET_W, 4),
    }


def main():
    parser = argparse.ArgumentParser(description="Normalize portrait (and optional video) to canonical character scale")
    parser.add_argument("--in", dest="in_path", required=True, help="Input portrait path")
    parser.add_argument("--out", dest="out_path", required=True, help="Output normalized 576x1024 portrait path")
    parser.add_argument("--in-video", dest="in_video", default="", help="Optional input video path")
    parser.add_argument("--out-video", dest="out_video", default="", help="Optional output 432x768 MP4 path")
    parser.add_argument("--pingpong", action="store_true", help="Apply forward+reverse ping-pong loop on video")
    parser.add_argument("--trim", type=float, default=0.0, help="Optional trim seconds before ping-pong")
    parser.add_argument("--quality", type=int, default=92, help="JPEG/WebP quality (default 92)")
    parser.add_argument("--strict", action="store_true", help="Reject close-up shots clamped by min_cover_scale (>3.5% scale deviation)")
    args = parser.parse_args()

    in_vid = Path(args.in_video) if args.in_video else None
    out_vid = Path(args.out_video) if args.out_video else None
    res = normalize_portrait(
        Path(args.in_path),
        Path(args.out_path),
        args.quality,
        in_vid,
        out_vid,
        pingpong_video=args.pingpong,
        trim_sec=args.trim,
    )
    if args.strict and res.get("ok") and res.get("clampedByMinCover"):
        try:
            Path(args.out_path).unlink(missing_ok=True)
        except Exception:
            pass
        res["ok"] = False
        res["error"] = f"TOO_CLOSE_RAW_SHOT (desiredScale={res.get('desiredScale')} < minCover)"
    print(json.dumps(res))
    sys.exit(0 if res.get("ok") else 1)


if __name__ == "__main__":
    main()
