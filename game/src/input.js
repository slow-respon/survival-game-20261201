// Emberfall Vale — keyboard and mouse. One job: turn raw browser events
// into one tidy input state the game loop reads each frame.
export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouse: { x: 0, y: 0, worldX: 0, worldY: 0, down: false, clicked: false, rightClicked: false },
    anyKey: false,
  };

  function keyName(e) {
    return e.key.length === 1 ? e.key.toLowerCase() : e.key;
  }

  window.addEventListener('keydown', (e) => {
    const k = keyName(e);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (!e.repeat) input.anyKey = true;
    input.keys.add(k);
    input.keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(keyName(e));
    input.keys.delete(e.code);
  });
  window.addEventListener('blur', () => input.keys.clear());

  function track(e) {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = (e.clientX - rect.left) * (canvas.width / rect.width);
    input.mouse.y = (e.clientY - rect.top) * (canvas.height / rect.height);
  }
  canvas.addEventListener('mousemove', track);
  canvas.addEventListener('mousedown', (e) => {
    track(e);
    input.mouse.down = true;
    if (e.button === 0) input.mouse.clicked = true;
    if (e.button === 2) input.mouse.rightClicked = true;
  });
  window.addEventListener('mouseup', () => { input.mouse.down = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  input.down = (...names) => names.some((n) => input.keys.has(n));
  // A one-frame click: read it, then the loop clears it.
  input.consumeClick = () => {
    const c = input.mouse.clicked;
    input.mouse.clicked = false;
    return c;
  };
  input.consumeAnyKey = () => {
    const k = input.anyKey;
    input.anyKey = false;
    return k;
  };
  return input;
}
