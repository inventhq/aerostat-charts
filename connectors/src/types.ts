/** Minimal chart interface that connectors target — matches ChartController.appendData */
export interface StreamableChart {
  appendData(x: Float64Array | number[], y: Float64Array | number[]): void;
}

/** Options for SSE connector */
export interface SSEConnectorOptions {
  /** Parse incoming SSE event data into { x, y } or { x[], y[] } batch */
  parse: (data: string) => { x: number | number[]; y: number | number[] };
  /** EventSource event name to listen for (default: 'message') */
  event?: string;
  /** Auto-reconnect on error (default: true) */
  reconnect?: boolean;
  /** Reconnect delay in ms (default: 2000) */
  reconnectDelay?: number;
  /** Called on connection open */
  onOpen?: () => void;
  /** Called on error */
  onError?: (err: Event) => void;
}

/** Options for WebSocket connector */
export interface WSConnectorOptions {
  /** Parse incoming WS message into { x, y } or { x[], y[] } batch */
  parse: (data: string | ArrayBuffer) => { x: number | number[]; y: number | number[] };
  /** WebSocket protocols */
  protocols?: string | string[];
  /** Auto-reconnect on close (default: true) */
  reconnect?: boolean;
  /** Reconnect delay in ms (default: 2000) */
  reconnectDelay?: number;
  /** Called on connection open */
  onOpen?: () => void;
  /** Called on error */
  onError?: (err: Event) => void;
  /** Called on close */
  onClose?: (ev: CloseEvent) => void;
}

/** Options for HTTP polling connector */
export interface PollConnectorOptions {
  /** Parse fetched response into { x, y } or { x[], y[] } batch */
  parse: (response: Response) => Promise<{ x: number | number[]; y: number | number[] }>;
  /** Poll interval in ms (default: 5000) */
  interval?: number;
  /** Fetch init options (headers, auth, etc.) */
  fetchInit?: RequestInit;
  /** Called on fetch error */
  onError?: (err: Error) => void;
}

/** Handle returned by connectors for lifecycle management */
export interface ConnectorHandle {
  /** Stop the connector and clean up resources */
  stop(): void;
  /** Whether the connector is currently active */
  readonly active: boolean;
}
