// STORMBREAK GP — keyboard input.
// Arrow keys or WASD drive, Enter starts, R restarts, 1-3 pick a car,
// T swaps the circuit on the menu screen. Keys are tracked as a held set so
// throttle, brake and steering can combine in one frame.

export function makeInput() {
  return {
    held: new Set(),
    pressed: new Set(),
    throttle: false,
    brake: false,
    steer: 0,
  };
}

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Enter: 'enter', KeyR: 'restart',
  Digit1: 'car1', Digit2: 'car2', Digit3: 'car3',
  KeyT: 'track',
};

export function attachInput(input) {
  window.addEventListener('keydown', (e) => {
    const k = KEYMAP[e.code];
    if (!k) return;
    if (['up', 'down', 'left', 'right'].includes(k)) e.preventDefault();
    if (!input.held.has(k)) input.pressed.add(k);
    input.held.add(k);
  });
  window.addEventListener('keyup', (e) => {
    const k = KEYMAP[e.code];
    if (k) input.held.delete(k);
  });
  window.addEventListener('blur', () => input.held.clear());
  return input;
}

export function pollInput(input) {
  input.throttle = input.held.has('up');
  input.brake = input.held.has('down');
  input.steer = (input.held.has('right') ? 1 : 0) - (input.held.has('left') ? 1 : 0);
  return input;
}

export function consumePress(input, key) {
  if (input.pressed.has(key)) {
    input.pressed.delete(key);
    return true;
  }
  return false;
}

export function endFrame(input) {
  input.pressed.clear();
}
