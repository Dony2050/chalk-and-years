import type { EngineEvent } from '../types';

export type EmitFn = (event: EngineEvent) => void;
export type EventListener = (event: EngineEvent) => void;

/**
 * 纯无头引擎事件总线，用于向渲染层、音频层、Store 派发单向通知。
 * 零 DOM / React / 浏览器全局依赖。
 */
export class EventBus {
  private listeners = new Set<EventListener>();
  private typedListeners = new Map<EngineEvent['type'], Set<EventListener>>();

  on(listener: EventListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  onType<T extends EngineEvent['type']>(
    type: T,
    listener: (event: Extract<EngineEvent, { type: T }>) => void,
  ): () => void {
    let set = this.typedListeners.get(type);
    if (!set) {
      set = new Set<EventListener>();
      this.typedListeners.set(type, set);
    }
    const wrapped = listener as EventListener;
    set.add(wrapped);
    return () => {
      set?.delete(wrapped);
    };
  }

  emit(event: EngineEvent): void {
    for (const listener of this.listeners) {
      listener(event);
    }
    const typed = this.typedListeners.get(event.type);
    if (typed) {
      for (const listener of typed) {
        listener(event);
      }
    }
  }

  clear(): void {
    this.listeners.clear();
    this.typedListeners.clear();
  }
}
