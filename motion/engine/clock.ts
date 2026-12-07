/** The host supplies monotonic milliseconds. A frame queues one future callback and returns its cancellation function. */
export interface Clock {
  now(): number;
  frame(callback: (timeMs: number) => void): () => void;
}
