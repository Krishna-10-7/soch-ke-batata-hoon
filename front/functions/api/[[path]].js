// Pass the original request through, including streamed bodies and WebSocket
// upgrades. The game Worker owns the origin check, spend limits and responses.
export function onRequest({ request, env }) {
  return env.GAME.fetch(request);
}
