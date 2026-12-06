/**
 * PlayerAnimation — Articulated custom vector character renderer for the Apprentice Technician.
 * Supports 8 distinct animations: idle, walk, run, dash, interact, operate, hurt, victory.
 */
(function (global) {
  'use strict';

  class PlayerAnimation {
    constructor() {
      this.state = 'idle'; // idle | walk | run | dash | interact | operate | hurt | victory
      this.time = 0;
      this.stateTimer = 0;
      this.afterimages = [];
    }

    setState(nextState, duration) {
      if (this.state !== nextState) {
        this.state = nextState;
        this.stateTimer = duration || 0;
      } else if (duration) {
        this.stateTimer = Math.max(this.stateTimer, duration);
      }
    }

    addAfterimage(x, y, facing, laneY) {
      this.afterimages.push({
        x: x,
        y: laneY || y,
        facing: facing,
        alpha: 0.65
      });
    }

    update(dt) {
      this.time += dt;
      if (this.stateTimer > 0) {
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          this.stateTimer = 0;
          if (
            this.state === 'interact' ||
            this.state === 'hurt' ||
            this.state === 'dash' ||
            this.state === 'vault'
          ) {
            this.state = 'idle';
          }
        }
      }

      for (let i = this.afterimages.length - 1; i >= 0; i--) {
        this.afterimages[i].alpha -= dt * 3.2;
        if (this.afterimages[i].alpha <= 0) {
          this.afterimages.splice(i, 1);
        }
      }
    }

    render(ctx, player) {
      // Render dash afterimages
      for (let i = 0; i < this.afterimages.length; i++) {
        const ghost = this.afterimages[i];
        ctx.save();
        ctx.globalAlpha = ghost.alpha * 0.45;
        ctx.translate(ghost.x, ghost.y);
        ctx.scale(ghost.facing, 1);
        this._drawTechnician(ctx, 'dash', this.time, true);
        ctx.restore();
      }

      ctx.save();
      ctx.translate(player.x, player.y);
      ctx.scale(player.facing, 1);

      if (player.invulnTimer > 0 && Math.floor(player.invulnTimer * 16) % 2 === 0) {
        ctx.globalAlpha = 0.55;
      }

      if (player.batteries && player.batteries.isCharging) {
        const pulse = 0.5 + 0.5 * Math.sin(this.time * 10);
        ctx.save();
        ctx.strokeStyle = `rgba(56, 232, 212, ${0.3 + pulse * 0.35})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, -34, 20 + pulse * 4, 34 + pulse * 3, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (this.state === 'vault') {
        ctx.save();
        ctx.strokeStyle = 'rgba(246, 185, 78, 0.72)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(0, -32, 22, 10, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      this._drawTechnician(ctx, this.state, this.time, false);
      ctx.restore();
    }

    _drawTechnician(ctx, state, t, isGhost) {
      let bobY = 0;
      let lean = 0;
      let legSwing = 0;
      let leftArmAng = 0.25;
      let rightArmAng = -0.2;
      let showTuningFork = false;
      let hurtTint = false;

      switch (state) {
        case 'idle':
          bobY = Math.sin(t * 2.8) * 1.6;
          leftArmAng = 0.15 + Math.sin(t * 2.8) * 0.05;
          rightArmAng = -0.15 - Math.sin(t * 2.8) * 0.05;
          break;
        case 'walk':
          bobY = Math.abs(Math.sin(t * 9)) * -3.5;
          lean = 0.06;
          legSwing = Math.sin(t * 9) * 0.55;
          leftArmAng = -legSwing * 0.7;
          rightArmAng = legSwing * 0.7;
          break;
        case 'run':
          bobY = Math.abs(Math.sin(t * 14)) * -5.5;
          lean = 0.16;
          legSwing = Math.sin(t * 14) * 0.85;
          leftArmAng = -legSwing * 0.9;
          rightArmAng = legSwing * 0.9;
          break;
        case 'dash':
          bobY = -4;
          lean = 0.34;
          legSwing = 0.95;
          leftArmAng = -0.9;
          rightArmAng = -0.5;
          break;
        case 'vault':
          bobY = -8;
          lean = 0.04;
          legSwing = -0.25;
          leftArmAng = -2.2;
          rightArmAng = -2.0;
          showTuningFork = true;
          break;
        case 'interact':
          bobY = -2;
          lean = 0.12;
          rightArmAng = -1.25;
          leftArmAng = 0.3;
          showTuningFork = true;
          break;
        case 'operate':
          bobY = Math.sin(t * 5) * 1.5;
          lean = 0.04;
          leftArmAng = -0.95 + Math.sin(t * 8) * 0.18;
          rightArmAng = -1.15 - Math.sin(t * 8) * 0.18;
          showTuningFork = true;
          break;
        case 'hurt':
          bobY = -3;
          lean = -0.26;
          legSwing = -0.35;
          leftArmAng = -1.3;
          rightArmAng = -0.8;
          hurtTint = true;
          break;
        case 'victory':
          bobY = -Math.abs(Math.sin(t * 5)) * 8;
          lean = -0.05;
          leftArmAng = -2.35;
          rightArmAng = -2.55;
          showTuningFork = true;
          break;
      }

      // Ground shadow
      if (!isGhost) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 17, 5, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.save();
      ctx.translate(0, bobY);
      ctx.rotate(lean);

      const coatColor = isGhost ? '#38e8d4' : hurtTint ? '#9e3340' : '#1b4958';
      const apronColor = isGhost ? '#38e8d4' : '#7b4b28';
      const brassColor = isGhost ? '#86fff2' : '#e6b756';

      // Back leg
      ctx.save();
      ctx.translate(-3, -24);
      ctx.rotate(-legSwing);
      ctx.fillStyle = isGhost ? '#29b3a3' : '#241712';
      ctx.fillRect(-4, 0, 8, 19);
      ctx.fillStyle = isGhost ? '#38e8d4' : '#3a2216';
      ctx.fillRect(-4, 17, 11, 6);
      ctx.restore();

      // Front leg
      ctx.save();
      ctx.translate(4, -24);
      ctx.rotate(legSwing);
      ctx.fillStyle = isGhost ? '#38e8d4' : '#2e1d16';
      ctx.fillRect(-4, 0, 8, 19);
      ctx.fillStyle = isGhost ? '#86fff2' : '#4a2d1d';
      ctx.fillRect(-4, 17, 11, 6);
      ctx.restore();

      // Back arm
      ctx.save();
      ctx.translate(-5, -49);
      ctx.rotate(leftArmAng);
      ctx.fillStyle = coatColor;
      ctx.fillRect(-3.5, 0, 7, 18);
      ctx.fillStyle = isGhost ? '#86fff2' : '#eec29d';
      ctx.beginPath();
      ctx.arc(0, 19, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Torso / Coat
      ctx.fillStyle = coatColor;
      ctx.beginPath();
      ctx.moveTo(-11, -53);
      ctx.lineTo(11, -53);
      ctx.lineTo(14, -22);
      ctx.lineTo(-14, -22);
      ctx.closePath();
      ctx.fill();

      // Leather luthier apron
      ctx.fillStyle = apronColor;
      ctx.beginPath();
      ctx.moveTo(-7, -49);
      ctx.lineTo(8, -49);
      ctx.lineTo(10, -21);
      ctx.lineTo(-9, -21);
      ctx.closePath();
      ctx.fill();

      // Brass tool belt & chronograph pouch
      ctx.fillStyle = '#331c0e';
      ctx.fillRect(-11, -34, 22, 4);
      ctx.fillStyle = brassColor;
      ctx.fillRect(-2, -35, 6, 6);

      // Amber workshop scarf (flutters on dash/run)
      const scarfWave = state === 'dash' || state === 'run' ? Math.sin(t * 20) * 5 - 10 : 0;
      ctx.fillStyle = isGhost ? '#38e8d4' : '#d99a3c';
      ctx.beginPath();
      ctx.moveTo(-8, -54);
      ctx.lineTo(9, -54);
      ctx.lineTo(10, -47);
      ctx.lineTo(-9, -47);
      ctx.closePath();
      ctx.fill();
      // Scarf tail
      ctx.beginPath();
      ctx.moveTo(-8, -51);
      ctx.quadraticCurveTo(-18, -48 + scarfWave, -22, -41 + scarfWave);
      ctx.lineTo(-15, -40 + scarfWave);
      ctx.closePath();
      ctx.fill();

      // Head
      ctx.fillStyle = isGhost ? '#86fff2' : '#f1c7a3';
      ctx.beginPath();
      ctx.arc(1, -64, 10.5, 0, Math.PI * 2);
      ctx.fill();

      // Hair
      ctx.fillStyle = isGhost ? '#38e8d4' : '#2e1d16';
      ctx.beginPath();
      ctx.arc(0, -67, 10.5, Math.PI, Math.PI * 2);
      ctx.lineTo(11, -64);
      ctx.quadraticCurveTo(2, -70, -10, -63);
      ctx.fill();

      // Brass Technician Goggles on forehead
      ctx.fillStyle = '#472a17';
      ctx.fillRect(-9, -73, 20, 4);
      ctx.fillStyle = '#38e8d4';
      ctx.strokeStyle = brassColor;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(5, -71, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Eye
      if (!isGhost) {
        ctx.fillStyle = '#182128';
        ctx.beginPath();
        ctx.arc(6, -63, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Front arm + optional brass tuning fork
      ctx.save();
      ctx.translate(4, -49);
      ctx.rotate(rightArmAng);
      ctx.fillStyle = coatColor;
      ctx.fillRect(-3.5, 0, 7, 18);
      ctx.fillStyle = isGhost ? '#86fff2' : '#eec29d';
      ctx.beginPath();
      ctx.arc(0, 19, 3.5, 0, Math.PI * 2);
      ctx.fill();

      if (showTuningFork && !isGhost) {
        ctx.strokeStyle = '#f6d575';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(0, 19);
        ctx.lineTo(0, 28);
        ctx.moveTo(-3, 28);
        ctx.lineTo(-3, 36);
        ctx.moveTo(3, 28);
        ctx.lineTo(3, 36);
        ctx.stroke();

        // Harmonic resonance glint at fork tip
        ctx.fillStyle = '#38e8d4';
        ctx.beginPath();
        ctx.arc(0, 35, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      ctx.restore();
    }
  }

  global.LuthierGame = global.LuthierGame || {};
  global.LuthierGame.PlayerAnimation = PlayerAnimation;
})(window);
