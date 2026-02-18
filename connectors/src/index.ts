// Aerostat Connectors — data transport helpers for Aerostat Charts
// Ship separately to avoid polluting chart bundle tree-shaking.

export { connectSSE } from './sse';
export { connectWS } from './ws';
export { connectPoll } from './poll';

export type {
  StreamableChart,
  SSEConnectorOptions,
  WSConnectorOptions,
  PollConnectorOptions,
  ConnectorHandle,
} from './types';
