// input.js — keyboard and mouse state, translated into named game actions.
export class InputState {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();
    this.mouse = { x: 900, y: 360, down: false, downAt: 0, rightDown: false };
    this.released = new Set();
    this.bindEvents();
  }

  bindEvents() {
    window.addEventListener('keydown', (event) => {
      const key = event.key.toLowerCase();
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'tab'].includes(key)) {
        event.preventDefault();
      }
      if (!event.repeat) this.pressed.add(key);
      this.keys.add(key);
    });
    window.addEventListener('keyup', (event) => {
      const key = event.key.toLowerCase();
      this.keys.delete(key);
      this.released.add(key);
    });
    this.canvas.addEventListener('mousemove', (event) => this.trackMouse(event));
    this.canvas.addEventListener('mousedown', (event) => {
      this.trackMouse(event);
      if (event.button === 0) {
        this.mouse.down = true;
        this.mouse.downAt = performance.now();
        this.pressed.add('mouse-left');
      }
      if (event.button === 2) {
        this.mouse.rightDown = true;
        this.pressed.add('mouse-right');
      }
    });
    window.addEventListener('mouseup', (event) => {
      if (event.button === 0 && this.mouse.down) {
        this.mouse.down = false;
        this.released.add('mouse-left');
      }
      if (event.button === 2) this.mouse.rightDown = false;
    });
    this.canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  trackMouse(event) {
    const rect = this.canvas.getBoundingClientRect();
    this.mouse.x = (event.clientX - rect.left) * (this.canvas.width / rect.width);
    this.mouse.y = (event.clientY - rect.top) * (this.canvas.height / rect.height);
  }

  moveVector() {
    let x = 0;
    let y = 0;
    if (this.keys.has('a') || this.keys.has('arrowleft')) x -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) x += 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) y -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) y += 1;
    const length = Math.hypot(x, y);
    return length ? { x: x / length, y: y / length } : { x: 0, y: 0 };
  }

  get sprinting() {
    return this.keys.has('shift');
  }

  wasPressed(...names) {
    return names.some((name) => this.pressed.has(name));
  }

  wasReleased(...names) {
    return names.some((name) => this.released.has(name));
  }

  isHeld(...names) {
    return names.some((name) => this.keys.has(name));
  }

  endFrame() {
    this.pressed.clear();
    this.released.clear();
  }
}
