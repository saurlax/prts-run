// Exchange the upstream hello in-process and leave each decision suspended until an HTTP reply arrives.
export class PullTransport {
  pending = null;
  wake = null;
  closed = false;

  start() {} // ExternalAI's transport handshake checks for child restarts.

  request(observation, signal) {
    if (this.closed || signal.aborted) return Promise.reject(new Error('Session closed'));
    if (observation.type === 'hello') {
      return Promise.resolve({ v: observation.v, type: 'hello', id: observation.id,
        knowledgeVersion: observation.knowledge.version });
    }
    if (this.pending) throw new Error('Decision already pending');
    return new Promise((resolve, reject) => {
      const clear = () => {
        signal.removeEventListener('abort', abort);
        this.pending = null;
      };
      const abort = () => { clear(); reject(new Error('Decision closed')); };
      this.pending = {
        observation, abort,
        reply: value => { clear(); resolve(value); },
      };
      signal.addEventListener('abort', abort, { once: true });
      this.wake?.();
    });
  }

  async next() {
    if (!this.pending && !this.closed) {
      await new Promise(resolve => { this.wake = resolve; });
      this.wake = null;
    }
    if (!this.pending) throw new Error('Decision unavailable');
    return this.pending.observation;
  }

  close() {
    this.closed = true;
    this.pending?.abort();
    this.wake?.();
  }
}
