/** Minimal Canvas2D stand-in for running drawers in Node: records calls, ignores pixels. */
export function mockCtx(): { ctx: CanvasRenderingContext2D; calls: { count: number; trace: string[] } } {
  const calls = { count: 0, trace: [] as string[] };
  const gradient = { addColorStop: () => undefined };
  const target: Record<string | symbol, unknown> = {};
  const ctx = new Proxy(target, {
    get(obj, prop) {
      if (prop in obj) return obj[prop];
      if (prop === 'createRadialGradient' || prop === 'createLinearGradient') return () => gradient;
      if (prop === 'measureText') return () => ({ width: 10 });
      if (typeof prop !== 'string') return undefined;
      return (...args: unknown[]) => {
        calls.count++;
        calls.trace.push(`${prop}(${args.map((a) => (typeof a === 'number' ? a.toFixed(1) : String(a))).join(',')})`);
      };
    },
    set(obj, prop, value) {
      obj[prop] = value;
      calls.trace.push(`${String(prop)}=${String(value)}`);
      return true;
    },
  });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls };
}
