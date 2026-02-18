# @inventhq/aerostat-connectors

Data transport helpers for [Aerostat Charts](https://github.com/inventhq/aerostat-charts). Ships separately to avoid polluting chart bundle tree-shaking.

## Install

```bash
npm install @inventhq/aerostat-connectors
```

## Connectors

### SSE (Server-Sent Events)

```typescript
import { connectSSE } from '@inventhq/aerostat-connectors';

const handle = connectSSE(chart, '/api/stream', {
  parse: (data) => JSON.parse(data),
  reconnect: true,
  reconnectDelay: 2000,
});

handle.stop(); // cleanup
```

### WebSocket

```typescript
import { connectWS } from '@inventhq/aerostat-connectors';

const handle = connectWS(chart, 'wss://api.example.com/realtime', {
  parse: (data) => JSON.parse(data as string),
});

handle.stop();
```

### HTTP Polling

```typescript
import { connectPoll } from '@inventhq/aerostat-connectors';

const handle = connectPoll(chart, '/api/metrics/latest', {
  interval: 5000,
  parse: async (res) => res.json(),
});

handle.stop();
```

## License

MIT
