import { SnowHost, type FromSnow, type ToSnow } from "./snow-host";

/* a worker's global, without pulling the webworker lib over the page's types */
const scope = self as unknown as { onmessage: ((e: MessageEvent<ToSnow>) => void) | null; postMessage(m: FromSnow): void };

const host = new SnowHost(
  (m) => scope.postMessage(m),
  (w, h) => new OffscreenCanvas(Math.max(1, w), Math.max(1, h)),
);
scope.onmessage = (e) => host.receive(e.data);
