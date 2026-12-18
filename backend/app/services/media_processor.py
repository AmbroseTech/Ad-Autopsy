"""Secure media inspection, thumbnail generation, and metadata extraction (Pillow + FFmpeg)."""

from __future__ import annotations

import json
import subprocess
import uuid
from pathlib import Path
from typing import Any

from PIL import Image, ImageStat

from app.core.config import get_settings


def sanitize_extension(filename: str | None, mime_type: str | None) -> str:
    ext_map = {
        "image/jpeg": ".jpg",
        "image/png": ".png",
        "image/webp": ".webp",
        "image/gif": ".gif",
        "video/mp4": ".mp4",
        "video/webm": ".webm",
        "video/quicktime": ".mov",
    }
    if mime_type and mime_type in ext_map:
        return ext_map[mime_type]
    if filename:
        suffix = Path(filename).suffix.lower()
        if suffix in {".jpg", ".jpeg", ".png", ".webp", ".gif", ".mp4", ".webm", ".mov"}:
            return ".jpg" if suffix == ".jpeg" else suffix
    return ".bin"


def save_uploaded_bytes(
    content: bytes,
    original_filename: str | None,
    mime_type: str | None,
) -> tuple[str, str]:
    """Save uploaded bytes to a sanitized UUID filename inside UPLOAD_DIR."""
    settings = get_settings()
    settings.ensure_directories()
    ext = sanitize_extension(original_filename, mime_type)
    safe_name = f"{uuid.uuid4().hex}{ext}"
    target = Path(settings.UPLOAD_DIR) / safe_name
    target.write_bytes(content)
    return str(target), safe_name


def extract_image_metadata(file_path: str) -> tuple[dict[str, Any], str | None]:
    """Analyze image dimensions, aspect ratio, contrast, brightness, and generate thumbnail."""
    settings = get_settings()
    path = Path(file_path)
    if not path.exists():
        return {"error": "File not found"}, None

    with Image.open(path) as img:
        width, height = img.size
        aspect_ratio = round(width / max(height, 1), 3)
        rgb = img.convert("RGB")
        gray = rgb.convert("L")

        stat_rgb = ImageStat.Stat(rgb)
        stat_gray = ImageStat.Stat(gray)

        mean_brightness = round(stat_gray.mean[0], 2)  # 0..255
        contrast_std = round(stat_gray.stddev[0], 2)  # higher = stronger visual contrast
        color_variance = round(sum(stat_rgb.stddev) / 3.0, 2)

        # Estimate upper-third vs center contrast (hook visual focus proxy)
        upper_crop = gray.crop((0, 0, width, max(1, height // 3)))
        center_crop = gray.crop((width // 4, height // 4, max(width // 4 + 1, 3 * width // 4), max(height // 4 + 1, 3 * height // 4)))
        upper_contrast = round(ImageStat.Stat(upper_crop).stddev[0], 2)
        center_contrast = round(ImageStat.Stat(center_crop).stddev[0], 2)

        # Create safe thumbnail
        thumb_name = f"thumb_{path.stem}.jpg"
        thumb_path = Path(settings.UPLOAD_DIR) / thumb_name
        thumb = rgb.copy()
        thumb.thumbnail((480, 480))
        thumb.save(thumb_path, format="JPEG", quality=85)

        orientation = "square"
        if aspect_ratio > 1.15:
            orientation = "landscape"
        elif aspect_ratio < 0.85:
            orientation = "portrait"

        metadata = {
            "width": width,
            "height": height,
            "aspect_ratio": aspect_ratio,
            "orientation": orientation,
            "format": img.format or path.suffix.lstrip(".").upper(),
            "mean_brightness": mean_brightness,
            "contrast_std": contrast_std,
            "color_variance": color_variance,
            "upper_third_contrast": upper_contrast,
            "center_contrast": center_contrast,
            "is_high_res": width >= 1080 or height >= 1080,
        }
        return metadata, str(thumb_path)


def extract_video_metadata(file_path: str) -> tuple[dict[str, Any], str | None]:
    """Extract video duration, fps, resolution, and a first-frame thumbnail via ffprobe/ffmpeg."""
    settings = get_settings()
    path = Path(file_path)
    if not path.exists():
        return {"error": "File not found"}, None

    metadata: dict[str, Any] = {"media_kind": "video"}
    thumb_path_str: str | None = None

    try:
        proc = subprocess.run(
            [
                "ffprobe",
                "-v",
                "quiet",
                "-print_format",
                "json",
                "-show_format",
                "-show_streams",
                str(path),
            ],
            capture_output=True,
            text=True,
            timeout=15,
            check=False,
        )
        if proc.returncode == 0 and proc.stdout:
            probe = json.loads(proc.stdout)
            fmt = probe.get("format", {})
            duration = float(fmt.get("duration", 0.0) or 0.0)
            metadata["duration_seconds"] = round(duration, 2)
            for stream in probe.get("streams", []):
                if stream.get("codec_type") == "video":
                    metadata["width"] = int(stream.get("width", 0) or 0)
                    metadata["height"] = int(stream.get("height", 0) or 0)
                    metadata["codec"] = stream.get("codec_name")
                    if metadata["width"] and metadata["height"]:
                        metadata["aspect_ratio"] = round(metadata["width"] / metadata["height"], 3)
                    break
                if stream.get("codec_type") == "audio":
                    metadata["has_audio"] = True
    except Exception as exc:
        metadata["probe_warning"] = str(exc)

    # Try generating a 1s frame thumbnail
    try:
        thumb_path = Path(settings.UPLOAD_DIR) / f"thumb_{path.stem}.jpg"
        subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-i",
                str(path),
                "-ss",
                "00:00:00.5",
                "-vframes",
                "1",
                str(thumb_path),
            ],
            capture_output=True,
            timeout=15,
            check=False,
        )
        if thumb_path.exists():
            thumb_path_str = str(thumb_path)
    except Exception:
        pass

    return metadata, thumb_path_str
