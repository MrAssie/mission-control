import WebSocket from "ws";
import { GATEWAY_URL, GATEWAY_TOKEN } from "./constants";

interface RPCRequest {
  id: string;
  method: string;
  params?: Record<string, unknown>;
}

interface RPCResponse {
  id: string;
  result?: unknown;
  error?: { code: number; message: string };
}

function generateId(): string {
  return Math.random().toString(36).slice(2, 10);
}

export async function gatewayRPC(
  method: string,
  params?: Record<string, unknown>,
  timeoutMs: number = 5000
): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(GATEWAY_URL, {
      headers: GATEWAY_TOKEN
        ? { Authorization: `Bearer ${GATEWAY_TOKEN}` }
        : {},
    });

    const timer = setTimeout(() => {
      ws.close();
      reject(new Error("Gateway RPC timeout"));
    }, timeoutMs);

    const reqId = generateId();

    ws.on("open", () => {
      const req: RPCRequest = { id: reqId, method, params };
      ws.send(JSON.stringify(req));
    });

    ws.on("message", (data) => {
      try {
        const res = JSON.parse(data.toString()) as RPCResponse;
        if (res.id === reqId) {
          clearTimeout(timer);
          ws.close();
          if (res.error) {
            reject(new Error(res.error.message));
          } else {
            resolve(res.result);
          }
        }
      } catch {
        // ignore non-JSON messages
      }
    });

    ws.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

export async function isGatewayOnline(): Promise<boolean> {
  try {
    await gatewayRPC("ping", undefined, 3000);
    return true;
  } catch {
    return false;
  }
}
