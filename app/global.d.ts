import type { BenchPilotApi } from '@core/types/models';

declare global {
  interface Window {
    benchpilot: BenchPilotApi;
  }
}

export {};
