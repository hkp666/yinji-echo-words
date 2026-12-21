import { THEMES } from './levels.js';
import {
  TILE_HALF_W,
  TILE_HALF_H,
  Z_UNIT,
  project,
  resolveNodes,
  resolveStructures,
  collectViewBounds,
} from './engine.js';

const CHARACTER_COLORS = {
  cloak: '#e58f7b',
  cloakDark: '#c87363',
  head: '#f8e2c0',
  scarf: '#6c9c98',
  lantern: '#ffe09a',
  lanternCore: '#fff6d8',
  line: '#5d4b57',
};

function hexToRgba(hex, alpha) {
  const value = String(hex).replace('#', '');
  const full = value.length === 3 ? value.split('').map((char) => char + char).join('') : value;
  const number = Number.parseInt(full, 16);
  const red = (number >> 16) & 255;
  const green = (number >> 8) & 255;
  const blue = number & 255;
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

function roundedRectPath(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Canvas 上的等距建筑渲染器。
 * 它只负责“画”，不负责游戏状态。
 */
export class StageRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.level = null;
    this.theme = THEMES.dawn;
    this.width = 1;
    this.height = 1;
    this.dpr = 1;
    this.bounds = { minX: -100, minY: -100, maxX: 100, maxY: 100, width: 200, height: 200 };
    this.camera = { scale: 1, offsetX: 0, offsetY: 0 };
    this.margins = { top: 80, bottom: 100, side: 24 };
  }

  setChapter(chapter) {
    this.level = chapter;
    this.theme = THEMES[chapter.theme] ?? THEMES.dawn;
    this.bounds = collectViewBounds(chapter);
    this.fitCamera();
    return this;
  }

  /** 允许封面小景使用与游戏不同的画面留白。 */
  setInsets(insets) {
    this.insets = insets;
    this.fitCamera();
    return this;
  }

  resize(width, height, dpr = 1) {
    this.width = Math.max(1, Math.floor(width));
    this.height = Math.max(1, Math.floor(height));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.fitCamera();
  }

  get isCompact() {
    return this.width <= 760;
  }

  fitCamera() {
    if (!this.level) return;
    const compact = this.isCompact;
    this.margins = this.insets ?? {
      top: compact ? 72 : 80,
      bottom: compact ? 112 : 96,
      side: compact ? 10 : 24,
    };
    const extraX = 18;
    const extraTop = 38;
    const extraBottom = 16;
    const worldWidth = this.bounds.width + extraX * 2;
    const worldHeight = this.bounds.height + extraTop + extraBottom;
    const availableWidth = Math.max(120, this.width - this.margins.side * 2);
    const availableHeight = Math.max(
      120,
      this.height - this.margins.top - this.margins.bottom,
    );
    const scale = Math.min(1.45, Math.max(0.2, Math.min(availableWidth / worldWidth, availableHeight / worldHeight)));
    const centerWorldX = (this.bounds.minX + this.bounds.maxX) / 2;
    const centerWorldY =
      (this.bounds.minY - extraTop + this.bounds.maxY + extraBottom) / 2;
    const centerX = this.width / 2;
    const centerY = this.margins.top + availableHeight / 2;
    this.camera = {
      scale,
      offsetX: centerX - centerWorldX * scale,
      offsetY: centerY - centerWorldY * scale,
    };
  }

  toView(rawX, rawY) {
    return {
      x: this.camera.offsetX + rawX * this.camera.scale,
      y: this.camera.offsetY + rawY * this.camera.scale,
    };
  }

  /** 当前旋转状态下所有节点的屏幕坐标，用来放透明的可点击区域。 */
  getNodePositions(rotations) {
    const map = new Map();
    for (const node of resolveNodes(this.level, rotations)) {
      map.set(node.id, {
        ...node,
        ...this.toView(node.screenX, node.screenY),
      });
    }
    return map;
  }

  getStructurePositions(rotations) {
    return resolveStructures(this.level, rotations).map((structure) => ({
      ...structure,
      ...this.toView(structure.screenX, structure.screenY),
    }));
  }

  /**
   * 绘制一帧。
   * @param {object} options
   * @param {object} options.rotations 当前旋转状态，可包含小数角度用于动画
   * @param {{x:number,y:number,screenX:number,screenY:number,moving:boolean,facing:number}} options.character
   * @param {Set<string>} options.reachable 可到达节点 id（不含当前节点）
   * @param {Set<string>} options.collected 已收集的月光碎片节点 id
   * @param {number} options.time 秒
   */
  render({ rotations, character, reachable = new Set(), collected = new Set(), time = 0 }) {
    if (!this.level) return;
    const ctx = this.ctx;
    const { width, height, dpr } = this;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    this.drawAmbientShadow(ctx);

    const nodes = resolveNodes(this.level, rotations);
    const structures = resolveStructures(this.level, rotations);
    const nodeMap = new Map(nodes.map((node) => [node.id, node]));
    const startNode = nodeMap.get(this.level.start);
    const goalNode = nodeMap.get(this.level.goal);
    const drawables = [];

    for (const node of nodes) {
      drawables.push({
        depth: node.x + node.y,
        order: 1,
        draw: () =>
          this.drawColumn(ctx, node, this.nodeTone(node), {
            isWalkable: true,
            isGoal: node.id === this.level.goal,
            isStart: node.id === this.level.start,
          }),
      });
      if (reachable.has(node.id)) {
        drawables.push({
          depth: node.x + node.y + 0.05,
          order: 2,
          draw: () => this.drawReachableMark(ctx, node, time, node.id === this.level.goal),
        });
      }
    }

    for (const structure of structures) {
      drawables.push({
        depth: structure.x + structure.y,
        order: 1,
        draw: () =>
          this.drawColumn(ctx, structure, this.nodeTone(structure), {
            isWalkable: false,
          }),
      });
    }

    for (const shardId of this.level.shards ?? []) {
      if (collected.has(shardId)) continue;
      const node = nodeMap.get(shardId);
      if (!node) continue;
      const shardIndex = (this.level.shards ?? []).indexOf(shardId);
      drawables.push({
        depth: node.x + node.y + 0.25,
        order: 5,
        draw: () => this.drawShard(ctx, node, time, shardIndex),
      });
    }

    if (goalNode) {
      const goalIsReachable = reachable.has(goalNode.id);
      drawables.push({
        depth: goalNode.x + goalNode.y + 0.22,
        order: 3,
        draw: () => this.drawGate(ctx, goalNode, time, goalIsReachable),
      });
    }

    if (character) {
      drawables.push({
        depth: character.x + character.y + 0.4,
        order: 6,
        draw: () => this.drawCharacter(ctx, character, time),
      });
    }

    drawables.sort((a, b) => a.depth - b.depth || a.order - b.order);
    for (const drawable of drawables) drawable.draw();

    // 一个很淡的漂浮光尘效果，让静态画面有一点呼吸。
    this.drawMotes(ctx, time);
    ctx.restore();
  }

  nodeTone(item) {
    const toneName = item.tone ?? this.level.groups?.[item.group]?.tone ?? 'ivory';
    return this.theme.tones[toneName] ?? this.theme.tones.ivory;
  }

  drawAmbientShadow(ctx) {
    const scale = this.camera.scale;
    const center = this.toView(
      (this.bounds.minX + this.bounds.maxX) / 2,
      this.bounds.maxY - 12,
    );
    const rx = Math.max(70, (this.bounds.width / 2) * scale * 0.82);
    ctx.save();
    ctx.translate(center.x, center.y);
    ctx.scale(1, 0.28);
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    gradient.addColorStop(0, hexToRgba('#25304b', 0.16));
    gradient.addColorStop(0.55, hexToRgba('#25304b', 0.08));
    gradient.addColorStop(1, hexToRgba('#25304b', 0));
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawColumn(ctx, item, tone, { isWalkable = false, isGoal = false, isStart = false } = {}) {
    const scale = this.camera.scale;
    const raw = project(item.x, item.y, item.z);
    const top = this.toView(raw.x, raw.y);
    const x = top.x;
    const y = top.y;
    const a = TILE_HALF_W * scale;
    const b = TILE_HALF_H * scale;
    const height = Math.max(0, item.z - this.level.baseZ) * Z_UNIT * scale;

    // 左侧面
    ctx.fillStyle = tone.left;
    ctx.beginPath();
    ctx.moveTo(x - a, y);
    ctx.lineTo(x, y + b);
    ctx.lineTo(x, y + b + height);
    ctx.lineTo(x - a, y + height);
    ctx.closePath();
    ctx.fill();

    // 右侧面
    ctx.fillStyle = tone.right;
    ctx.beginPath();
    ctx.moveTo(x, y + b);
    ctx.lineTo(x + a, y);
    ctx.lineTo(x + a, y + height);
    ctx.lineTo(x, y + b + height);
    ctx.closePath();
    ctx.fill();

    // 顶面
    ctx.fillStyle = tone.top;
    ctx.beginPath();
    ctx.moveTo(x, y - b);
    ctx.lineTo(x + a, y);
    ctx.lineTo(x, y + b);
    ctx.lineTo(x - a, y);
    ctx.closePath();
    ctx.fill();

    // 顶面的方向性高光
    const highlight = ctx.createLinearGradient(x - a, y - b, x + a, y + b);
    highlight.addColorStop(0, 'rgba(255, 255, 255, 0.32)');
    highlight.addColorStop(0.52, 'rgba(255, 255, 255, 0.02)');
    highlight.addColorStop(1, 'rgba(44, 34, 64, 0.07)');
    ctx.fillStyle = highlight;
    ctx.beginPath();
    ctx.moveTo(x, y - b);
    ctx.lineTo(x + a, y);
    ctx.lineTo(x, y + b);
    ctx.lineTo(x - a, y);
    ctx.closePath();
    ctx.fill();

    // 细边线，让建筑保持干净的几何感。
    ctx.lineWidth = Math.max(0.8, 1.05 * scale);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.beginPath();
    ctx.moveTo(x - a, y);
    ctx.lineTo(x, y - b);
    ctx.lineTo(x + a, y);
    ctx.stroke();

    if (height > 4) {
      ctx.strokeStyle = 'rgba(50, 36, 68, 0.12)';
      ctx.beginPath();
      ctx.moveTo(x - a, y + height);
      ctx.lineTo(x, y + b + height);
      ctx.lineTo(x + a, y + height);
      ctx.stroke();
    }

    // 高柱上的窗与腰线：给几何体一点“建筑”的感觉。
    if (!isWalkable && height > b * 1.6) {
      this.drawColumnDetails(ctx, x, y, a, b, height);
    }

    if (isStart) {
      // 起点有一个很小的浅色脚印标记。
      ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
      ctx.beginPath();
      ctx.ellipse(x - a * 0.22, y + b * 0.18, a * 0.13, b * 0.16, -0.4, 0, Math.PI * 2);
      ctx.ellipse(x + a * 0.12, y + b * 0.36, a * 0.13, b * 0.16, -0.4, 0, Math.PI * 2);
      ctx.fill();
    }

    if (isGoal) {
      // 门下的地面稍微亮一点。
      const glow = ctx.createRadialGradient(x, y, 0, x, y, a * 1.15);
      glow.addColorStop(0, hexToRgba(this.theme.glow, 0.36));
      glow.addColorStop(1, hexToRgba(this.theme.glow, 0));
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.ellipse(x, y + b * 0.15, a * 1.05, b * 0.9, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 让单块石板有一点厚度感觉的下缘阴影。
    if (height > 4) {
      ctx.fillStyle = 'rgba(36, 26, 54, 0.07)';
      ctx.beginPath();
      ctx.moveTo(x - a, y + height);
      ctx.lineTo(x, y + b + height);
      ctx.lineTo(x + a, y + height);
      ctx.lineTo(x, y + b + height - Math.min(6 * scale, height * 0.2));
      ctx.closePath();
      ctx.fill();
    }
  }

  drawColumnDetails(ctx, x, y, a, b, height) {
    const scale = this.camera.scale;
    const bandY = y + height * 0.22;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = Math.max(0.8, 1.2 * scale);
    ctx.beginPath();
    ctx.moveTo(x - a * 0.94, bandY);
    ctx.lineTo(x, y + b * 0.94 + height * 0.22);
    ctx.lineTo(x + a * 0.94, bandY);
    ctx.stroke();

    // 右侧面的小窗（只在足够高的柱体上出现，避免画面细碎）。
    if (height > b * 2.6) {
      const windowX = x + a * 0.45;
      const windowY = y + b * 0.45 + height * 0.42;
      const windowW = a * 0.18;
      const windowH = b * 0.52;
      ctx.fillStyle = 'rgba(255, 249, 231, 0.42)';
      roundedRectPath(ctx, windowX - windowW / 2, windowY - windowH / 2, windowW, windowH, windowW * 0.5);
      ctx.fill();
      ctx.fillStyle = hexToRgba(this.theme.accent, 0.42);
      ctx.beginPath();
      ctx.arc(windowX, windowY + windowH * 0.05, windowW * 0.24, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawReachableMark(ctx, node, time, isGoalMark) {
    const scale = this.camera.scale;
    const p = this.toView(node.screenX, node.screenY);
    const pulse = 0.5 + 0.5 * Math.sin(time * 2.6 + node.x * 0.4);
    const size = (isGoalMark ? 7.2 : 5.2) * scale * (1 + pulse * 0.16);
    ctx.save();
    ctx.globalAlpha = 0.68 + pulse * 0.24;
    const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, size * 3.2);
    glow.addColorStop(0, hexToRgba(this.theme.glow, 0.5));
    glow.addColorStop(1, hexToRgba(this.theme.glow, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, size * 3.2, size * 1.8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = this.theme.accent;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - size);
    ctx.lineTo(p.x + size * 0.72, p.y);
    ctx.lineTo(p.x, p.y + size);
    ctx.lineTo(p.x - size * 0.72, p.y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = hexToRgba(this.theme.glow, 0.92);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - size * 0.12, size * 0.27, size * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawShard(ctx, node, time, index) {
    const scale = this.camera.scale;
    const p = this.toView(node.screenX, node.screenY);
    const float = Math.sin(time * 1.8 + index * 1.4) * 3.2 * scale;
    const cx = p.x;
    const cy = p.y - 20 * scale + float;
    const s = 8.4 * scale;
    ctx.save();

    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, s * 3.1);
    glow.addColorStop(0, hexToRgba(this.theme.glow, 0.58));
    glow.addColorStop(0.5, hexToRgba(this.theme.accent, 0.2));
    glow.addColorStop(1, hexToRgba(this.theme.accent, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, s * 3.1, 0, Math.PI * 2);
    ctx.fill();

    // 菱形月光碎片
    ctx.beginPath();
    ctx.moveTo(cx, cy - s * 1.2);
    ctx.lineTo(cx + s * 0.72, cy);
    ctx.lineTo(cx, cy + s * 1.2);
    ctx.lineTo(cx - s * 0.72, cy);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 247, 219, 0.92)';
    ctx.fill();
    ctx.strokeStyle = hexToRgba(this.theme.accent, 0.85);
    ctx.lineWidth = Math.max(0.8, 1.2 * scale);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx, cy - s * 0.66);
    ctx.lineTo(cx + s * 0.31, cy);
    ctx.lineTo(cx, cy + s * 0.66);
    ctx.lineTo(cx - s * 0.31, cy);
    ctx.closePath();
    ctx.fillStyle = hexToRgba(this.theme.accent, 0.5);
    ctx.fill();

    ctx.restore();
  }

  drawGate(ctx, node, time, goalReachable) {
    const scale = this.camera.scale;
    const p = this.toView(node.screenX, node.screenY);
    const cx = p.x;
    const baseY = p.y + 1 * scale;
    const radius = 19 * scale;
    const footY = baseY - 3 * scale;
    const archCenterY = footY - 31 * scale;
    const glowStrength = goalReachable ? 0.5 + 0.12 * Math.sin(time * 2.2) : 0.24;

    ctx.save();
    const glow = ctx.createRadialGradient(
      cx,
      archCenterY - radius * 0.3,
      0,
      cx,
      archCenterY - radius * 0.3,
      radius * 2.8,
    );
    glow.addColorStop(0, hexToRgba(this.theme.glow, glowStrength));
    glow.addColorStop(0.5, hexToRgba(this.theme.accent, glowStrength * 0.35));
    glow.addColorStop(1, hexToRgba(this.theme.accent, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, archCenterY - radius * 0.3, radius * 2.8, 0, Math.PI * 2);
    ctx.fill();

    // 月洞门
    const drawArchPath = () => {
      ctx.beginPath();
      ctx.moveTo(cx - radius, footY);
      ctx.lineTo(cx - radius, archCenterY);
      ctx.arc(cx, archCenterY, radius, Math.PI, Math.PI * 2, false);
      ctx.lineTo(cx + radius, footY);
    };

    drawArchPath();
    ctx.fillStyle = hexToRgba(this.theme.glow, 0.1);
    ctx.fill();
    ctx.lineWidth = Math.max(1.8, 3.2 * scale);
    ctx.strokeStyle = hexToRgba(this.theme.accent, goalReachable ? 0.95 : 0.62);
    ctx.stroke();

    drawArchPath();
    ctx.lineWidth = Math.max(0.8, 1.15 * scale);
    ctx.strokeStyle = 'rgba(255, 252, 240, 0.64)';
    ctx.stroke();

    // 门里的月轮
    const discRadius = radius * 0.55;
    const discY = archCenterY - radius * 0.08;
    const discGradient = ctx.createRadialGradient(
      cx - discRadius * 0.3,
      discY - discRadius * 0.3,
      0,
      cx,
      discY,
      discRadius,
    );
    discGradient.addColorStop(0, 'rgba(255, 253, 241, 0.88)');
    discGradient.addColorStop(0.7, hexToRgba(this.theme.glow, 0.7));
    discGradient.addColorStop(1, hexToRgba(this.theme.accent, 0.4));
    ctx.fillStyle = discGradient;
    ctx.beginPath();
    ctx.arc(cx, discY, discRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)';
    ctx.lineWidth = Math.max(0.8, 1.1 * scale);
    ctx.stroke();

    // 门脚的一对小光点
    for (const side of [-1, 1]) {
      ctx.fillStyle = hexToRgba(this.theme.glow, 0.9);
      ctx.beginPath();
      ctx.arc(cx + side * radius, footY, 2.2 * scale, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  drawCharacter(ctx, character, time) {
    const scale = this.camera.scale;
    const p = this.toView(character.screenX, character.screenY);
    const moving = Boolean(character.moving);
    const facing = character.facing >= 0 ? 1 : -1;
    const bob = moving
      ? Math.abs(Math.sin(time * 11.5)) * 3 * scale
      : Math.sin(time * 2.2) * 0.8 * scale;
    const footX = p.x;
    const footY = p.y;
    const x = footX;
    const y = footY - bob;
    const s = scale;

    ctx.save();

    // 脚下的影子
    ctx.fillStyle = 'rgba(42, 31, 61, 0.18)';
    ctx.beginPath();
    ctx.ellipse(footX, footY + 2 * s, 12 * s, 4 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // 提灯的光晕
    const lanternX = x + facing * 15 * s;
    const lanternY = y - 27 * s - bob * 0.2;
    const glow = ctx.createRadialGradient(lanternX, lanternY, 0, lanternX, lanternY, 23 * s);
    glow.addColorStop(0, 'rgba(255, 225, 154, 0.6)');
    glow.addColorStop(0.45, 'rgba(255, 216, 135, 0.24)');
    glow.addColorStop(1, 'rgba(255, 211, 120, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(lanternX, lanternY, 23 * s, 0, Math.PI * 2);
    ctx.fill();

    // 斗篷
    ctx.fillStyle = CHARACTER_COLORS.cloak;
    ctx.beginPath();
    ctx.moveTo(x - 7.2 * s, y - 3.8 * s);
    ctx.quadraticCurveTo(x - 10 * s, y - 13 * s, x - 4.8 * s, y - 22 * s);
    ctx.lineTo(x, y - 26.2 * s);
    ctx.lineTo(x + 4.8 * s, y - 22 * s);
    ctx.quadraticCurveTo(x + 10 * s, y - 13 * s, x + 7.2 * s, y - 3.8 * s);
    ctx.closePath();
    ctx.fill();

    // 斗篷的暗面
    ctx.fillStyle = 'rgba(117, 71, 79, 0.22)';
    ctx.beginPath();
    ctx.moveTo(x + 1.8 * s, y - 24 * s);
    ctx.lineTo(x + 4.8 * s, y - 22 * s);
    ctx.quadraticCurveTo(x + 10 * s, y - 13 * s, x + 7.2 * s, y - 3.8 * s);
    ctx.lineTo(x + 2.4 * s, y - 4.6 * s);
    ctx.closePath();
    ctx.fill();

    // 围巾
    ctx.strokeStyle = CHARACTER_COLORS.scarf;
    ctx.lineWidth = 2.2 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 5.2 * s, y - 23 * s);
    ctx.quadraticCurveTo(x, y - 20.8 * s, x + 5.2 * s, y - 23 * s);
    ctx.stroke();

    // 小脑袋
    ctx.fillStyle = CHARACTER_COLORS.head;
    ctx.beginPath();
    ctx.arc(x, y - 30.5 * s, 6.8 * s, 0, Math.PI * 2);
    ctx.fill();

    // 头发 / 兜帽
    ctx.fillStyle = CHARACTER_COLORS.cloakDark;
    ctx.beginPath();
    ctx.arc(x, y - 32.4 * s, 6.7 * s, Math.PI * 1.02, Math.PI * 1.98);
    ctx.quadraticCurveTo(x, y - 29.4 * s, x - 6.4 * s, y - 31.4 * s);
    ctx.closePath();
    ctx.fill();

    // 眼睛（很小，但能让它在近处看起来像个小人）
    ctx.fillStyle = CHARACTER_COLORS.line;
    ctx.beginPath();
    ctx.arc(x - 1.9 * s + facing * 0.7 * s, y - 29.8 * s, 0.95 * s, 0, Math.PI * 2);
    ctx.arc(x + 1.9 * s + facing * 0.7 * s, y - 29.8 * s, 0.95 * s, 0, Math.PI * 2);
    ctx.fill();

    // 提灯杆
    ctx.strokeStyle = 'rgba(89, 69, 68, 0.86)';
    ctx.lineWidth = 1.5 * s;
    ctx.beginPath();
    ctx.moveTo(x + facing * 6.5 * s, y - 18.5 * s);
    ctx.lineTo(lanternX, lanternY);
    ctx.stroke();

    // 小灯
    ctx.fillStyle = CHARACTER_COLORS.lantern;
    ctx.beginPath();
    ctx.arc(lanternX, lanternY, 4.1 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = CHARACTER_COLORS.lanternCore;
    ctx.beginPath();
    ctx.arc(lanternX, lanternY, 2.2 * s, 0, Math.PI * 2);
    ctx.fill();

    // 走路时露出的两只小脚
    if (moving) {
      const step = Math.sin(time * 16) * 2.2 * s;
      ctx.strokeStyle = CHARACTER_COLORS.line;
      ctx.lineWidth = 2.2 * s;
      ctx.beginPath();
      ctx.moveTo(x - 2.8 * s, y - 3 * s);
      ctx.lineTo(x - 2.8 * s + step, y + 1 * s);
      ctx.moveTo(x + 2.8 * s, y - 3 * s);
      ctx.lineTo(x + 2.8 * s - step, y + 1 * s);
      ctx.stroke();
    }

    ctx.restore();
  }

  drawMotes(ctx, time) {
    const { width, height } = this;
    const count = this.isCompact ? 10 : 18;
    ctx.save();
    for (let i = 0; i < count; i += 1) {
      const seed = (i + 1) * 97.13;
      const x = ((Math.sin(seed) * 0.5 + 0.5) * width + Math.sin(time * 0.11 + i) * 24) % width;
      const y =
        ((Math.cos(seed * 1.31) * 0.5 + 0.5) * height + Math.cos(time * 0.14 + i * 1.7) * 18) % height;
      const radius = (this.isCompact ? 0.9 : 1.3) + (i % 3) * 0.35;
      const alpha = 0.12 + 0.16 * (0.5 + 0.5 * Math.sin(time * 0.7 + i * 1.9));
      ctx.fillStyle = hexToRgba(this.theme.glow, alpha);
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
