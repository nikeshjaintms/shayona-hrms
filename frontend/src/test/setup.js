import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

const NativeRequest = globalThis.Request;
if (NativeRequest) {
  globalThis.Request = class TestRequest extends NativeRequest {
    constructor(input, init) {
      const normalized =
        typeof input === 'string' && input.startsWith('/')
          ? `http://localhost:5173${input}`
          : input;
      super(normalized, init);
    }
  };
}

if (typeof HTMLAnchorElement !== 'undefined') {
  HTMLAnchorElement.prototype.click = function noopDownloadClick() {};
}

afterEach(() => {
  cleanup();
});
