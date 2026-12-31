/** The workshop, in a thread of its own: orders in, sounds out. */
import type { Order } from './make';
import { make } from './order';

const self = globalThis as unknown as { onmessage: ((e: MessageEvent<Order[]>) => void) | null; postMessage: (made: unknown, give: Transferable[]) => void };
self.onmessage = ({ data }) => {
  for (const order of data) {
    const made = make(order);
    self.postMessage(made, made.r ? [made.l.buffer, made.r.buffer] : [made.l.buffer]);
  }
};
