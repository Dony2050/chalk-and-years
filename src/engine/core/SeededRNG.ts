/**
 * 确定性 Mulberry32 伪随机数生成器
 * 确保模拟引擎在相同种子下具备完全可复现的行为，支持存档状态序列化。
 */
export class SeededRNG {
  private state: number;

  constructor(seed: number) {
    const normalized = Number.isFinite(seed) ? Math.trunc(seed) : 1337;
    this.state = (normalized >>> 0) || 0x9e3779b9;
  }

  /** 返回 [0, 1) 区间的均匀浮点数 */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** 返回 [min, max] 闭区间的整数 */
  int(min: number, max: number): number {
    const lo = Math.ceil(Math.min(min, max));
    const hi = Math.floor(Math.max(min, max));
    if (lo === hi) return lo;
    return lo + Math.floor(this.next() * (hi - lo + 1));
  }

  /** 返回 [min, max) 区间的浮点数 */
  range(min: number, max: number): number {
    const lo = Math.min(min, max);
    const hi = Math.max(min, max);
    return lo + this.next() * (hi - lo);
  }

  /** 以概率 p (0..1) 返回 true */
  chance(p: number): boolean {
    if (!Number.isFinite(p) || p <= 0) return false;
    if (p >= 1) return true;
    return this.next() < p;
  }

  /** 从非空只读数组中随机挑选一项 */
  pick<T>(arr: readonly T[]): T {
    if (arr.length === 0) {
      throw new Error('SeededRNG.pick called with empty array');
    }
    const idx = Math.floor(this.next() * arr.length);
    return arr[idx] as T;
  }

  /** 从数组中随机挑选一项，空数组返回 null */
  pickOrNull<T>(arr: readonly T[]): T | null {
    if (arr.length === 0) return null;
    const idx = Math.floor(this.next() * arr.length);
    return arr[idx] ?? null;
  }

  /** Fisher-Yates 洗牌，返回新数组（不修改原数组） */
  shuffle<T>(arr: readonly T[]): T[] {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      const tmp = copy[i] as T;
      copy[i] = copy[j] as T;
      copy[j] = tmp;
    }
    return copy;
  }

  /** Box-Muller 高斯正态分布采样 */
  gaussian(mean = 0, std = 1): number {
    const u1 = Math.max(1e-7, this.next());
    const u2 = this.next();
    const z0 = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
    const val = mean + z0 * std;
    return Number.isFinite(val) ? val : mean;
  }

  /** 读取当前内部 uint32 状态以便存档 */
  getState(): number {
    return this.state >>> 0;
  }

  /** 恢复存档的内部 uint32 状态 */
  setState(s: number): void {
    const normalized = Number.isFinite(s) ? Math.trunc(s) : 1337;
    this.state = (normalized >>> 0) || 0x9e3779b9;
  }
}
