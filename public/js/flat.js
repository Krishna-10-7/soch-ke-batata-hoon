// A renderer for browsers without WebGL2. The real game still owns the turns,
// speech, money and receipts. Redraw only when the door or viewport changes.
export function flatRoom(canvas) {
  const context = canvas.getContext("2d");
  let aside = true;
  let open = 0;
  const noop = () => {};
  function draw() {
    const w = canvas.width, h = canvas.height;
    const compact = w <= 860 || w / h <= 0.85;
    const size = Math.min(w * (compact ? 0.42 : 0.27), h * (compact ? 0.19 : 0.37));
    const x = w * (compact ? 0.5 : aside ? 0.7 : 0.42);
    const y = h * (compact && aside ? 0.28 : 0.47);
    const c = context;
    c.fillStyle = "#0b3734";
    c.fillRect(0, 0, w, h);
    c.save();
    c.translate(x, y);
    c.scale(size, size);
    c.fillStyle = "#583224";
    c.fillRect(-0.55, -1.06, 1.1, 2.12);
    c.fillStyle = "#ffe7ab";
    c.fillRect(-0.5, -1, 1, 2);
    c.scale(1 - open * 0.94, 1);
    c.translate(-0.47 * open / (1 - open * 0.94), 0);
    c.fillStyle = "#12608e";
    c.fillRect(-0.5, -1, 1, 2);
    c.strokeStyle = "#0a4167";
    c.lineWidth = 0.023;
    for (const dx of [-0.42, 0.04]) for (const dy of [-0.9, 0.1]) c.strokeRect(dx, dy, 0.38, 0.8);
    c.fillStyle = "#ffc13b";
    c.fillRect(0.25, 0, 0.18, 0.055);
    c.beginPath();
    c.arc(0, -0.39, 0.24, 0, 2 * Math.PI);
    c.fill();
    c.fillStyle = "#072525";
    c.font = "bold 0.32px sans-serif";
    c.textAlign = "center";
    c.fillText("₹", 0, -0.28);
    c.restore();
  }
  return {
    flat: true, there: true, person: { talk: noop, mood: noop, stance: noop, act: noop },
    resize(w, h, options) {
      canvas.width = w;
      canvas.height = h;
      aside = options.aside;
      draw();
    },
    get openness() { return open; },
    setDoor(value) { open = value; draw(); },
    renderOnce: draw, start: draw, stop: noop, calm: noop, pointer: noop, signs: noop,
    arrive: noop, leave: noop, place: noop, wait: noop, paper: noop, peephole: noop,
    punch: noop, nudge: noop, bell: noop, money: noop, celebrate: noop, shot: noop,
  };
}
