// What the preview modules share. Each `createMock*` module owns the state of its own groups and gets
// the event and timer helpers from `createMockOpenBot`, so `dispose` there still ends every timer.

export type Listener<T> = (value: T) => void;

export interface MockRuntime {
  /** Sends a copy, so a listener that keeps the value cannot change the preview's own state. */
  emit: <T>(listeners: Set<Listener<T>>, value: T) => void;
  schedule: (callback: () => void, delay?: number) => void;
}

export function clone<T>(value: T): T {
  return structuredClone(value);
}

export function matchesQuery(text: string, query: string | undefined): boolean {
  return !query || text.toLowerCase().includes(query.toLowerCase());
}

/**
 * A preview API group: the methods the preview implements, and every other method of the contract
 * as an explicit unavailable stub. Event subscriptions (`on*`) return an unsubscribe function;
 * other calls reject, so a preview surface that needs a missing method fails honestly instead of
 * pretending the host answered.
 */
export function mockApi<T extends object>(impl: Partial<T>): T;
export function mockApi<T extends object>(impl: Partial<T>): Partial<T> {
  return new Proxy(impl, {
    get(target, prop) {
      for (let owner: object | null = target; owner; owner = Object.getPrototypeOf(owner)) {
        const descriptor = Object.getOwnPropertyDescriptor(owner, prop);
        if (descriptor) return descriptor.get ? descriptor.get.call(target) : descriptor.value;
      }
      if (typeof prop !== "string") return undefined;
      if (prop.startsWith("on")) return () => () => undefined;
      return async () => {
        throw new Error(`Preview does not implement ${prop}.`);
      };
    },
  });
}
