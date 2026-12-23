import { DropHost, type ToDrop } from "./drop-host";

/* a worker's global, without pulling the webworker lib over the page's types */
const scope = self as unknown as { onmessage: ((e: MessageEvent<ToDrop>) => void) | null };

const host = new DropHost((w, h) => new OffscreenCanvas(Math.max(1, w), Math.max(1, h)));
scope.onmessage = (e) => host.receive(e.data);
