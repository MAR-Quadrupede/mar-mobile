export function pollStationCamera(origin: string, side: 'left' | 'right', authorization: string,
  onFrame: (frame: string | null) => void) {
  let stopped = false;
  let timer: ReturnType<typeof setTimeout>;
  let pending: AbortController;
  async function poll() {
    pending = new AbortController();
    const timeout = setTimeout(() => pending.abort(), 3000);
    try {
      const response = await fetch(`${origin}/api/camera/${side}`, {
        headers: { Authorization: authorization }, signal: pending.signal, redirect: 'error',
      });
      if (!response.ok || response.redirected || !response.headers.get('content-type')?.startsWith('image/jpeg')) throw new Error('Camera unavailable');
      const blob = await response.blob();
      try { if (!stopped) await decode(blob); }
      finally { (blob as Blob & { close?: () => void }).close?.(); }
    } catch { if (!stopped) onFrame(null); }
    finally { clearTimeout(timeout); if (!stopped) timer = setTimeout(poll, 350); }
  }
  function decode(blob: Blob) {
    return new Promise<void>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== 'string') { reject(new Error('Invalid camera frame')); return; }
        if (!stopped) onFrame(reader.result);
        resolve();
      };
      reader.onerror = () => reject(new Error('Cannot decode camera frame'));
      reader.readAsDataURL(blob);
    });
  }
  void poll();
  return () => { stopped = true; pending?.abort(); clearTimeout(timer); };
}
