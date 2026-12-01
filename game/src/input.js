// Keyboard and mouse: WASD or arrows to walk, click or Space to swing the axe,
// 1-4 to build, Q to eat a berry, F to eat meat, P to pause, M to mute.
export function createInput(canvas) {
  const input = {
    up: false, down: false, left: false, right: false,
    attack: false, craft: 0, eat: null, confirm: false, pause: false,
    mx: undefined, my: undefined, mouseDown: false,
  };
  const keys = new Set();

  function key(e, down) {
    const c = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(c)) e.preventDefault();
    if (down) {
      if (c === 'Space' || c === 'KeyJ') input.attack = true;
      if (c === 'Digit1' || c === 'Digit2' || c === 'Digit3' || c === 'Digit4') input.craft = Number(c.slice(5));
      if (c === 'KeyQ') input.eat = 'berry';
      if (c === 'KeyF') input.eat = 'meat';
      if (c === 'Enter') input.confirm = true;
      if (c === 'KeyP' || c === 'Escape') input.pause = true;
      keys.add(c);
    } else {
      keys.delete(c);
    }
    input.up = keys.has('KeyW') || keys.has('ArrowUp');
    input.down = keys.has('KeyS') || keys.has('ArrowDown');
    input.left = keys.has('KeyA') || keys.has('ArrowLeft');
    input.right = keys.has('KeyD') || keys.has('ArrowRight');
  }

  window.addEventListener('keydown', (e) => key(e, true));
  window.addEventListener('keyup', (e) => key(e, false));
  canvas.addEventListener('mousedown', (e) => {
    input.attack = true;
    input.mouseDown = true;
  });
  window.addEventListener('mouseup', () => { input.mouseDown = false; });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mx = (e.clientX - r.left) * (canvas.width / r.width);
    input.my = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  return input;
}
