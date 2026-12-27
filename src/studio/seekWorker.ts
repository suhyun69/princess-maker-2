import type { Config } from './config';
import { seek } from './seek';

self.onmessage = ({ data }: MessageEvent<{ config: Config; runs: number; seed: number; ids: string[] }>) => {
  self.postMessage(seek(data.config, data.runs, data.seed, data.ids));
};
