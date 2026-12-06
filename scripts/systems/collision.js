/**
 * CollisionSystem — Spatial collision, proximity, and lane-route checks.
 */
(function (global) {
  'use strict';

  const CollisionSystem = {
    rectsOverlap(a, b) {
      return (
        a.x < b.x + b.w &&
        a.x + a.w > b.x &&
        a.y < b.y + b.h &&
        a.y + a.h > b.y
      );
    },

    pointInCircle(px, py, cx, cy, r) {
      const dx = px - cx;
      const dy = py - cy;
      return dx * dx + dy * dy <= r * r;
    },

    pointInRect(px, py, rx, ry, rw, rh) {
      return px >= rx && px <= rx + rw && py >= ry && py <= ry + rh;
    },

    distance(x1, y1, x2, y2) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      return Math.sqrt(dx * dx + dy * dy);
    },

    resolveHorizontalBlocking(playerBox, prevX, blockers) {
      let blockedBy = null;
      let resolvedX = playerBox.x;

      for (let i = 0; i < blockers.length; i++) {
        const blk = blockers[i];
        if (!blk.isBlocking || !blk.isBlocking()) continue;
        const box = blk.getBounds();
        if (this.rectsOverlap({ x: resolvedX, y: playerBox.y, w: playerBox.w, h: playerBox.h }, box)) {
          blockedBy = blk;
          if (prevX + playerBox.w * 0.5 <= box.x + box.w * 0.5) {
            resolvedX = box.x - playerBox.w - 1;
          } else {
            resolvedX = box.x + box.w + 1;
          }
        }
      }

      return { x: resolvedX, blockedBy: blockedBy };
    }
  };

  global.LuthierGame = global.LuthierGame || {};
  global.LuthierGame.CollisionSystem = CollisionSystem;
})(window);
