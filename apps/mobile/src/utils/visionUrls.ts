/** Vision MJPEG paths — must match mar-vision-service/server/mjpeg_server.py */

export function buildVisionStreamUrl(visionBaseUrl: string, side: "left" | "right"): string {
  const base = visionBaseUrl.replace(/\/$/, "");
  return `${base}/stream_${side}.mjpg`;
}

export function buildVisionSnapshotUrl(visionBaseUrl: string, side: "left" | "right"): string {
  const base = visionBaseUrl.replace(/\/$/, "");
  return `${base}/snapshot_${side}.jpg`;
}

/** Derive snapshot URL from either legacy `/stream/left` or real `/stream_left.mjpg`. */
export function snapshotUrlFromStreamUrl(streamUrl: string): string {
  return streamUrl
    .replace(/\/stream\/(left|right)$/i, "/snapshot_$1.jpg")
    .replace(/\/stream_(left|right)\.mjpg$/i, "/snapshot_$1.jpg");
}
