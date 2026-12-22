import { afterEach, describe, expect, it } from 'vitest';
import { RUN } from '../src/data/run';
import { createRun } from '../src/sim/run/reducer';
import { loadRun } from '../src/ui/run/runStore';

class MemoryStorage {
  private items = new Map<string, string>();
  getItem(k: string) {
    return this.items.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.items.set(k, v);
  }
  removeItem(k: string) {
    this.items.delete(k);
  }
}

const g = globalThis as { localStorage?: unknown };

afterEach(() => {
  delete g.localStorage;
});

describe('run save', () => {
  it('loads a current-version save', () => {
    const store = new MemoryStorage();
    g.localStorage = store;
    store.setItem(RUN.saveKey, JSON.stringify(createRun('ok')));
    const r = loadRun();
    expect(r.run?.seed).toBe('ok');
  });

  it('discards a v1 save (old reserve format) with a notice', () => {
    const store = new MemoryStorage();
    g.localStorage = store;
    const old = { ...createRun('old'), version: 1, reserve: { mags: { rifle: 2, dmr: 2, pdw: 2 }, medkits: 2 } };
    store.setItem(RUN.saveKey, JSON.stringify(old));
    expect(loadRun()).toEqual({ run: null, discarded: true });
    expect(store.getItem(RUN.saveKey)).toBeNull();
    expect(loadRun()).toEqual({ run: null, discarded: false }); // one-time
  });
});
