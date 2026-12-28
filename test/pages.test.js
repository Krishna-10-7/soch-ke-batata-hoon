import assert from "node:assert/strict";
import test from "node:test";
import { onRequest } from "../front/functions/api/[[path]].js";

for (const [route, options] of [
  ["health", {}],
  ["drafts", { method: "POST", body: "offer" }],
  ["practice", { method: "POST", body: "practice" }],
  ["hear", { method: "POST", body: "spoken reply" }],
  ["say/sample", {}],
  ["live", { headers: { Upgrade: "websocket", Connection: "Upgrade" } }],
]) {
  test("Pages keeps request and response intact for /api/" + route, async () => {
    const request = new Request("https://game.example/api/" + route + "?lang=hi-IN", options);
    const response = new Response("sample");
    const env = { GAME: { fetch: (req) => {
      assert.equal(req, request);
      assert.equal(req.bodyUsed, false);
      return response;
    } } };
    assert.equal(await onRequest({ request, env }), response);
    assert.equal(response.bodyUsed, false);
  });
}
