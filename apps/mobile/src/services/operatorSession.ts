// React Native's built-in URL does not implement all WHATWG getters.
export function operatorEndpoints(api: string, ws: string) {
  const https = /^(https:\/\/([a-z0-9.-]+)(?::[0-9]{1,5})?)\/?$/i.exec(api);
  const wss = /^(wss:\/\/([a-z0-9.-]+)(?::[0-9]{1,5})?)\/?$/i.exec(ws);
  if (!https || !wss || https[2].toLowerCase() !== wss[2].toLowerCase()) {
    throw new Error("HTTPS e WSS devono puntare alla stessa Ground Station.");
  }
  return { origin: https[1], socket: wss[1] };
}

export class InvalidOperatorKeyError extends Error {
  constructor() { super("Chiave operatore non valida."); }
}

export async function verifyOperatorSession(origin: string, authorization: string, signal: AbortSignal) {
  const controller = new AbortController();
  if (signal.aborted) return;
  const abort = () => controller.abort();
  signal.addEventListener("abort", abort, { once: true });
  const timeout = setTimeout(abort, 4000);
  try {
    const response = await fetch(`${origin}/api/operator/session`, {
      method: "POST", headers: { Authorization: authorization }, signal: controller.signal, redirect: "error",
    });
    if (response.status === 401) throw new InvalidOperatorKeyError();
    if (response.redirected || !response.ok || (await response.json()).authenticated !== true) {
      throw new Error("Accesso operatore non disponibile sulla Ground Station.");
    }
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener("abort", abort);
  }
}
