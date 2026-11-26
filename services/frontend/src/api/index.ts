import { config } from '../config';
import { createHttpApi } from './httpClient';
import { createMockApi } from './mockClient';
import type { RideApi } from './types';

/** The API the app talks to: the mock when VITE_USE_MOCK=true, otherwise the real backend. */
export const api: RideApi = config.useMock ? createMockApi() : createHttpApi(config.apiBaseUrl);

export * from './errors';
export * from './types';
