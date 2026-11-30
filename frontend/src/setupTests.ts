// Global test setup for happy-dom and vitest
if (typeof window !== 'undefined') {
  let _rafId = 0;
  window.requestAnimationFrame = (callback) => {
    const id = ++_rafId;
    setTimeout(() => callback(performance.now()), 16);
    return id;
  };
  window.cancelAnimationFrame = (id) => {
    clearTimeout(id);
  };
}

// Polyfill DOMException if missing
if (typeof globalThis.DOMException === 'undefined') {
  class DOMException extends Error {
    constructor(message?: string, name?: string) {
      super(message);
      this.name = name || 'Error';
    }
  }
  // @ts-ignore
  globalThis.DOMException = DOMException;
}

import * as matchers from '@testing-library/jest-dom/matchers';
import { expect } from 'vitest';
expect.extend(matchers);

// Ensure localStorage mock is available for Node 22 + happy-dom testing environment
if (typeof window !== 'undefined' && (!window.localStorage || typeof window.localStorage.clear !== 'function')) {
  const store = new Map<string, string>();

  const mockLocalStorage = new Proxy(
    {
      getItem: (key: string) => store.get(String(key)) ?? null,
      setItem: (key: string, value: string) => {
        store.set(String(key), String(value));
      },
      removeItem: (key: string) => {
        store.delete(String(key));
      },
      clear: () => {
        store.clear();
      },
      get length() {
        return store.size;
      },
      key: (index: number) => Array.from(store.keys())[index] ?? null,
    },
    {
      get(target, prop, receiver) {
        if (typeof prop === 'string' && prop in target) {
          return Reflect.get(target, prop, receiver);
        }
        if (typeof prop === 'string') {
          return store.get(prop) ?? undefined;
        }
        return Reflect.get(target, prop, receiver);
      },
      set(target, prop, value, receiver) {
        if (typeof prop === 'string' && prop in target) {
          return Reflect.set(target, prop, value, receiver);
        }
        if (typeof prop === 'string') {
          store.set(prop, String(value));
          return true;
        }
        return Reflect.set(target, prop, value, receiver);
      },
      deleteProperty(_target, prop) {
        if (typeof prop === 'string') {
          return store.delete(prop);
        }
        return true;
      },
      ownKeys() {
        return Array.from(store.keys());
      },
      getOwnPropertyDescriptor(target, prop) {
        if (typeof prop === 'string' && store.has(prop)) {
          return {
            enumerable: true,
            configurable: true,
            writable: true,
            value: store.get(prop),
          };
        }
        return Reflect.getOwnPropertyDescriptor(target, prop);
      },
    },
  );

  Object.defineProperty(window, 'localStorage', { value: mockLocalStorage, writable: true, configurable: true });
  Object.defineProperty(globalThis, 'localStorage', { value: mockLocalStorage, writable: true, configurable: true });
}

// Test setup: rewrite requests targeting http://api to http://localhost:3001
const globalScope = globalThis as unknown as { fetch?: typeof fetch };
const originalFetch = globalScope.fetch;

if (typeof originalFetch === 'function') {
  globalScope.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    try {
      let url: string;
      if (typeof input === 'string') url = input;
      else if (input instanceof URL) url = input.toString();
      else url = (input as Request).url;

      if (url.startsWith('http://api/')) {
        const newUrl = url.replace('http://api', 'http://localhost:3001');
        if (typeof input === 'string') input = newUrl;
        else if (input instanceof URL) input = new URL(newUrl);
        else input = new Request(newUrl, input as RequestInit);
      }
    } catch {
      // ignore and proceed to original fetch
    }

    return originalFetch.call(globalThis, input, init);
  }) as typeof fetch;
}

// Polyfill File for FormData handling (provide _buffer and arrayBuffer)
if (typeof (global as any).File === 'undefined') {
  const { Buffer } = require('buffer');
  // @ts-ignore
  class TestFile extends Blob {
    name: string;
    lastModified: number;
    type: string;
    // @ts-ignore
    _buffer: Buffer;
    constructor(chunks: BlobPart[], filename: string, options: FilePropertyBag = {}) {
      super(chunks, options);
      this.name = filename;
      this.lastModified = options.lastModified ?? Date.now();
      this.type = options.type ?? '';
      const firstChunk = chunks[0];
      // @ts-ignore
      this._buffer = Buffer.isBuffer(firstChunk)
        ? firstChunk
        : Buffer.from(typeof firstChunk === 'string' ? firstChunk : '');
    }
    async arrayBuffer(): Promise<ArrayBuffer> {
      // @ts-ignore
      return this._buffer.buffer;
    }
  }
  // @ts-ignore
  (global as any).File = TestFile;
}

// Mock framer-motion to no-op animations in test environment
import React from 'react';
import { beforeEach, vi } from 'vitest';
const MOTION_PROPS = new Set([
  'whileTap', 'whileHover', 'whileFocus', 'whileDrag', 'whileInView',
  'initial', 'animate', 'exit', 'transition', 'variants', 'layout', 'layoutId',
]);
const stripMotionProps = (props: Record<string, any>) => {
  const clean: Record<string, any> = {};
  for (const [key, val] of Object.entries(props)) {
    if (!MOTION_PROPS.has(key)) clean[key] = val;
  }
  return clean;
};

const framerCache = new Map<string, React.FC<any>>();
vi.mock('framer-motion', () => {
  const getMotionComponent = (tag: string) => {
    if (!framerCache.has(tag)) {
      framerCache.set(tag, (props: any) => {
        const { children, ...rest } = props;
        return React.createElement(tag, stripMotionProps(rest), children);
      });
    }
    return framerCache.get(tag)!;
  };
  const motionProxy = new Proxy({} as any, {
    get: (_, prop: string) => getMotionComponent(prop),
  });
  return {
    __esModule: true,
    motion: motionProxy,
    AnimatePresence: ({ children }: any) => children,
    useAnimation: () => ({ start: async () => {}, stop: () => {} }),
    // Fallback for any other named export
    ...new Proxy({}, { get: () => () => null }),
  };
});

// Additional mock for 'motion/react' to no-op animations
const motionReactCache = new Map<string, React.FC<any>>();
vi.mock('motion/react', () => {
  const getMotionComponent = (tag: string) => {
    if (!motionReactCache.has(tag)) {
      motionReactCache.set(tag, (props: any) => {
        const { children, ...rest } = props;
        return React.createElement(tag, stripMotionProps(rest), children);
      });
    }
    return motionReactCache.get(tag)!;
  };
  const motionProxy = new Proxy({} as any, {
    get: (_, prop: string) => getMotionComponent(prop),
  });
  return {
    __esModule: true,
    motion: motionProxy,
    AnimatePresence: ({ children }: any) => children ?? null,
    useAnimation: () => ({ start: async () => {}, stop: () => {} }),
    // Fallback for any other named export
    ...new Proxy({}, { get: () => () => null }),
  };
});
// Mock lucide-react icons using importOriginal so all icon exports are valid components
vi.mock('lucide-react', async (importOriginal) => {
  const actual = await importOriginal<Record<string, any>>();
  return {
    ...actual,
  };
});

// Mock next/link to a basic anchor element
vi.mock('next/link', () => ({
  __esModule: true,
  default: (props: any) => React.createElement('a', props, props.children),
}));

// Ensure React portals render inline during tests
vi.mock('react-dom', async () => {
  const actual = await vi.importActual('react-dom');
  return {
    ...actual,
    createPortal: (children: any) => children,
  };
});

// Guard: block real network requests to local servers and the Supabase mock host in tests
// unless a test installs its own fetch mock. Real fetch would reject too (ECONNREFUSED/EAI_AGAIN).
const BLOCKED_TEST_HOSTS = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\]|mock\.supabase\.co)(:\d+)?(\/|$)/;
beforeEach(() => {
  if (vi.isMockFunction(globalThis.fetch)) return;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (BLOCKED_TEST_HOSTS.test(url)) {
      return Promise.reject(new Error('Blocked real network request in tests: ' + url));
    }
    return originalFetch(input, init);
  }) as typeof fetch;
});
