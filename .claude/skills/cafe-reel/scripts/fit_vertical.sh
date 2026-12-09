#!/usr/bin/env bash
# 크기·비율이 제각각인 영상과 사진을 전부 같은 세로 화면(기본 1080x1920, 30fps)으로 맞춘다.
# 잘라내지 않고, 남는 자리는 같은 장면을 흐리게 깔아 채운다.
#
# 사용법: fit_vertical.sh <출력폴더> <입력파일...>
#   사진(jpg/png/heic 등)은 PHOTO_SEC초(기본 3초)짜리 영상으로 바꾼다.
#   환경변수: W=1080 H=1920 FPS=30 PHOTO_SEC=3 MODE=blur|crop
#     MODE=crop 이면 흐린 배경 대신 화면을 꽉 채우도록 가운데를 잘라낸다.
set -euo pipefail
[ $# -ge 2 ] || { echo "사용법: $0 <출력폴더> <입력파일...>" >&2; exit 1; }
OUT="$1"; shift
W="${W:-1080}"; H="${H:-1920}"; FPS="${FPS:-30}"; PHOTO_SEC="${PHOTO_SEC:-3}"; MODE="${MODE:-blur}"
mkdir -p "$OUT"

if [ "$MODE" = crop ]; then
  VF="scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},setsar=1,fps=${FPS},format=yuv420p"
  GRAPH=(-vf "$VF" -map 0:v:0)
else
  FC="[0:v]split=2[a][b];[a]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},boxblur=30:5,eq=brightness=-0.08[bg];[b]scale=${W}:${H}:force_original_aspect_ratio=decrease[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2,setsar=1,fps=${FPS},format=yuv420p[v]"
  GRAPH=(-filter_complex "$FC" -map "[v]")
fi

n=0
for f in "$@"; do
  n=$((n+1))
  base="$(basename "${f%.*}")"
  dst="$OUT/$(printf '%02d' "$n")_${base}.mp4"
  kind="$(ffprobe -v error -select_streams v:0 -show_entries stream=codec_name,nb_frames -of csv=p=0 "$f" || true)"
  case "${f,,}" in
    *.jpg|*.jpeg|*.png|*.webp|*.heic|*.bmp)
      ffmpeg -v error -y -loop 1 -t "$PHOTO_SEC" -i "$f" "${GRAPH[@]}" \
        -c:v libx264 -crf 20 -preset medium -an "$dst" ;;
    *)
      ffmpeg -v error -y -i "$f" "${GRAPH[@]}" -map 0:a? \
        -c:v libx264 -crf 20 -preset medium -c:a aac -ar 48000 -ac 2 "$dst" ;;
  esac
  [ -n "$kind" ] || echo "경고: $f 의 영상 정보를 읽지 못했습니다" >&2
  echo "$dst"
done

echo "--- 확인 (모두 ${W}x${H} 이어야 함) ---"
for f in "$OUT"/*.mp4; do
  printf '%s  %s\n' "$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height,r_frame_rate -of csv=p=0 "$f")" "$(basename "$f")"
done
