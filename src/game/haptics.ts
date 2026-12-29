class HapticsEngine {
  private lastCoinAt = 0;

  private vibrate(pattern: number | number[]): void {
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
      return;
    }
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore on restricted browsers
    }
  }

  public tap(): void {
    this.vibrate(10);
  }

  public coin(): void {
    const now = performance.now();
    if (now - this.lastCoinAt < 110) return;
    this.lastCoinAt = now;
    this.vibrate(8);
  }

  public boost(): void {
    this.vibrate([18, 16, 30]);
  }

  public shieldBreak(): void {
    this.vibrate([45, 25, 45]);
  }

  public crash(): void {
    this.vibrate([85, 35, 130]);
  }

  public newBest(): void {
    this.vibrate([25, 25, 25, 25, 55]);
  }
}

export const haptics = new HapticsEngine();
