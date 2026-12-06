/**
 * InputHandler — Responsive keyboard and mouse input state for Luthier Chronograph (G1047).
 * Provides edge-triggered key presses (`justPressed`) to prevent accidental repeated activations,
 * plus continuous held state for smooth movement and canvas-space mouse coordinates.
 */
(function (global) {
  'use strict';

  const PREVENT_DEFAULT_CODES = new Set([
    'Space',
    'ArrowLeft',
    'ArrowRight',
    'ArrowUp',
    'ArrowDown',
    'ShiftLeft',
    'ShiftRight'
  ]);

  class InputHandler {
    constructor(canvas) {
      this.canvas = canvas;
      this.held = new Set();
      this.pressedQueue = new Set();
      this.mouseX = 0;
      this.mouseY = 0;
      this.mouseDown = false;
      this.clickQueue = [];
      this.enabled = true;

      this._onKeyDown = this._handleKeyDown.bind(this);
      this._onKeyUp = this._handleKeyUp.bind(this);
      this._onMouseMove = this._handleMouseMove.bind(this);
      this._onMouseDown = this._handleMouseDown.bind(this);
      this._onMouseUp = this._handleMouseUp.bind(this);
      this._onBlur = this._handleBlur.bind(this);

      global.addEventListener('keydown', this._onKeyDown);
      global.addEventListener('keyup', this._onKeyUp);
      global.addEventListener('blur', this._onBlur);

      if (this.canvas) {
        this.canvas.addEventListener('mousemove', this._onMouseMove);
        this.canvas.addEventListener('mousedown', this._onMouseDown);
        global.addEventListener('mouseup', this._onMouseUp);
      }
    }

    _handleKeyDown(e) {
      const tag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        if (e.code === 'Escape') {
          this.pressedQueue.add(e.code);
        }
        return;
      }
      if (PREVENT_DEFAULT_CODES.has(e.code)) {
        e.preventDefault();
      }
      if (e.repeat) return; // Prevents accidental repeated relay activations
      this.held.add(e.code);
      this.pressedQueue.add(e.code);
    }

    _handleKeyUp(e) {
      this.held.delete(e.code);
    }

    _handleBlur() {
      this.held.clear();
      this.pressedQueue.clear();
      this.mouseDown = false;
    }

    _toCanvasCoords(clientX, clientY) {
      if (!this.canvas) return { x: 0, y: 0 };
      const rect = this.canvas.getBoundingClientRect();
      const logicalW = 1280;
      const logicalH = 720;
      const scaleX = logicalW / Math.max(1, rect.width);
      const scaleY = logicalH / Math.max(1, rect.height);
      return {
        x: (clientX - rect.left) * scaleX,
        y: (clientY - rect.top) * scaleY
      };
    }

    _handleMouseMove(e) {
      const pos = this._toCanvasCoords(e.clientX, e.clientY);
      this.mouseX = pos.x;
      this.mouseY = pos.y;
    }

    _handleMouseDown(e) {
      if (e.button !== 0) return;
      const pos = this._toCanvasCoords(e.clientX, e.clientY);
      this.mouseX = pos.x;
      this.mouseY = pos.y;
      this.mouseDown = true;
      this.clickQueue.push({ x: pos.x, y: pos.y });
    }

    _handleMouseUp() {
      this.mouseDown = false;
    }

    isHeld(code) {
      return this.held.has(code);
    }

    isAnyHeld(codes) {
      for (let i = 0; i < codes.length; i++) {
        if (this.held.has(codes[i])) return true;
      }
      return false;
    }

    consumePress(code) {
      if (this.pressedQueue.has(code)) {
        this.pressedQueue.delete(code);
        return true;
      }
      return false;
    }

    consumeAnyPress(codes) {
      for (let i = 0; i < codes.length; i++) {
        if (this.pressedQueue.has(codes[i])) {
          this.pressedQueue.delete(codes[i]);
          return true;
        }
      }
      return false;
    }

    consumeClick() {
      if (this.clickQueue.length > 0) {
        return this.clickQueue.shift();
      }
      return null;
    }

    clearFrameQueues() {
      this.pressedQueue.clear();
      this.clickQueue.length = 0;
    }

    destroy() {
      global.removeEventListener('keydown', this._onKeyDown);
      global.removeEventListener('keyup', this._onKeyUp);
      global.removeEventListener('blur', this._onBlur);
      if (this.canvas) {
        this.canvas.removeEventListener('mousemove', this._onMouseMove);
        this.canvas.removeEventListener('mousedown', this._onMouseDown);
      }
      global.removeEventListener('mouseup', this._onMouseUp);
    }
  }

  global.LuthierGame = global.LuthierGame || {};
  global.LuthierGame.InputHandler = InputHandler;
})(window);
