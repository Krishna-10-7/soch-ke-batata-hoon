import assert from "node:assert/strict";
import test from "node:test";
import { startCall } from "../public/js/call.js";

test("closing a callback during microphone permission releases the stream without requesting a call", async (t) => {
  const controller = new AbortController();
  const stop = t.mock.fn();
  const request = t.mock.method(globalThis, "fetch", async () => {
    throw new Error("Unexpected call request");
  });
  const previous = Object.getOwnPropertyDescriptor(navigator, "mediaDevices");
  t.after(() => {
    if (previous) Object.defineProperty(navigator, "mediaDevices", previous);
    else delete navigator.mediaDevices;
  });
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: {
      async getUserMedia() {
        controller.abort();
        return { getTracks: () => [{ stop }] };
      },
    },
  });

  await assert.rejects(startCall({ lang: "hi-IN", signal: controller.signal }), { name: "AbortError" });
  assert.equal(stop.mock.callCount(), 1);
  assert.equal(request.mock.callCount(), 0);
});
