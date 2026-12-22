const listeners = new Set();
const queue = [];
let activeRequest = null;

function emit() {
  for (const listener of listeners) {
    listener();
  }
}

function advanceQueue() {
  activeRequest = queue.shift() || null;
  emit();
}

export function subscribeConfirmDialog(listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getActiveConfirmDialog() {
  return activeRequest;
}

export function confirmDialog({
  title = 'Confirm Action',
  message = 'Are you sure you want to continue?',
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
} = {}) {
  if (listeners.size === 0) {
    return Promise.resolve(
      typeof window !== 'undefined' ? window.confirm(message) : true
    );
  }

  return new Promise((resolve) => {
    const request = {
      id: `${Date.now()}-${Math.random()}`,
      title,
      message,
      confirmLabel,
      cancelLabel,
      variant,
      resolve,
    };

    if (!activeRequest) {
      activeRequest = request;
      emit();
    } else {
      queue.push(request);
    }
  });
}

export function settleActiveConfirmDialog(result) {
  if (!activeRequest) return;
  const { resolve } = activeRequest;
  advanceQueue();
  resolve(result);
}
