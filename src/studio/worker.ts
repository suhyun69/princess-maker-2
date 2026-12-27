import type { Config } from './config';
import { simulate } from './simulate';

self.onmessage = ({ data }: MessageEvent<{ id: number; config: Config; baseline: Config; runs: number; seed: number }>) => {
  const { id, config, baseline, runs, seed } = data;
  self.postMessage({ id, now: simulate(config, runs, seed), base: simulate(baseline, runs, seed) });
};
