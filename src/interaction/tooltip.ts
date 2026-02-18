import type { SpringState, SpringParams } from '@vishinvents/aerostat';
import { springStep, isAtRest } from '@vishinvents/aerostat';
import type { DataPoint, TooltipOptions } from '../types';

/** Spring-lagged tooltip state */
export class TooltipController {
  private stateX: SpringState = { value: 0, velocity: 0 };
  private stateY: SpringState = { value: 0, velocity: 0 };
  private params: SpringParams;
  private targetX: number = 0;
  private targetY: number = 0;
  private visible: boolean = false;
  private currentPoint: DataPoint | null = null;

  /** DOM element for the tooltip */
  el: HTMLDivElement;

  constructor(container: HTMLElement, options?: TooltipOptions) {
    this.params = {
      stiffness: options?.stiffness ?? 300,
      damping: options?.damping ?? 24,
      mass: 1,
    };

    this.el = document.createElement('div');
    this.el.style.cssText = 'position:absolute;pointer-events:none;background:rgba(15,15,20,.92);border:1px solid rgba(255,255,255,.12);border-radius:6px;padding:6px 10px;font:11px monospace;color:rgba(255,255,255,.85);white-space:nowrap;transform:translate(-50%,-100%) translateY(-12px);opacity:0;transition:opacity .15s;z-index:10';
    container.appendChild(this.el);
  }

  /** Update target position and point data */
  setTarget(px: number, py: number, point: DataPoint | null): void {
    this.targetX = px;
    this.targetY = py;
    this.currentPoint = point;

    if (point && !this.visible) {
      // Snap on first show to avoid flying in
      this.stateX.value = px;
      this.stateY.value = py;
      this.stateX.velocity = 0;
      this.stateY.velocity = 0;
      this.visible = true;
    }

    if (!point) {
      this.visible = false;
    }
  }

  /** Step the spring simulation (called every frame from scheduler) */
  step(dt: number): boolean {
    if (!this.visible) {
      this.el.style.opacity = '0';
      return false;
    }

    const movingX = springStep(this.stateX, this.targetX, this.params, dt);
    const movingY = springStep(this.stateY, this.targetY, this.params, dt);

    this.el.style.opacity = '1';
    this.el.style.left = `${this.stateX.value}px`;
    this.el.style.top = `${this.stateY.value}px`;

    if (this.currentPoint) {
      this.el.textContent = `x: ${formatNum(this.currentPoint.x)}  y: ${formatNum(this.currentPoint.y)}`;
    }

    const atRest = isAtRest(this.stateX, this.targetX, 0.01, 0.1) &&
                   isAtRest(this.stateY, this.targetY, 0.01, 0.1);
    return !atRest;
  }

  /** Hide tooltip */
  hide(): void {
    this.visible = false;
    this.currentPoint = null;
    this.el.style.opacity = '0';
  }

  /** Cleanup */
  destroy(): void {
    this.el.remove();
  }
}

function formatNum(n: number): string {
  if (Math.abs(n) >= 1e6) return (n / 1e6).toFixed(1) + 'M';
  if (Math.abs(n) >= 1e3) return (n / 1e3).toFixed(1) + 'K';
  if (Number.isInteger(n)) return n.toString();
  return n.toFixed(2);
}
