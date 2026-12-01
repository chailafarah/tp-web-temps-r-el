import type { Response } from "express";
import type { Order } from "./types.js";

const clients = new Map<Response, Order["id"] | null>();
let eventId = 0;

function format(id: number, event: string, data: unknown) {
  return `id: ${id}\nevent: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

function subscribe(res: Response, orderId: Order["id"] | null) {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });
  res.flushHeaders();
  clients.set(res, orderId);
  console.log(`Abonnés : ${clients.size}`);

  res.on("close", () => {
    clients.delete(res);
    console.log(`Abonnés : ${clients.size}`);
  });
}

export function subscribeAll(res: Response) {
  subscribe(res, null);
}

export function subscribeOrder(res: Response, order: Order) {
  subscribe(res, order.id);
  res.write(format(eventId, "order-state", order));
}

export function broadcast(event: string, data: unknown, orderId?: Order["id"]) {
  const msg = format(++eventId, event, data);
  for (const [res, filter] of clients) {
    if (filter === null || filter === orderId) res.write(msg);
  }
}
