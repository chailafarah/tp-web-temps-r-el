import type { Response } from "express";
import { getEvents, saveEvent } from "./db.js";
import type { Order, StoredEvent } from "./types.js";

const RETRY_DELAY = 5_000;
const PING_DELAY = 15_000;

const clients = new Map<Response, Order["id"] | null>();
let history: StoredEvent[] = [];
let eventId = 0;

export async function loadEvents() {
  history = [...(await getEvents())];
  eventId = history.at(-1)?.id ?? 0;
}

function format(id: number, event: string, data: string) {
  return `id: ${id}\nevent: ${event}\ndata: ${data}\n\n`;
}

function subscribe(res: Response, orderId: Order["id"] | null) {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });
  res.flushHeaders();
  res.write(`retry: ${RETRY_DELAY}\n\n`);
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

function isFinished(order: Order) {
  return order.status === "delivered" || order.status === "cancelled";
}

export function subscribeOrder(res: Response, order: Order, lastEventId: string | undefined) {
  const lastId = lastEventId ? Number(lastEventId) : NaN;
  const reconnecting = lastId <= eventId;
  const missed = history.filter((e) => e.orderId === order.id && e.id > lastId);

  if (isFinished(order) && reconnecting && missed.length === 0) {
    res.status(204).end();
    return;
  }

  subscribe(res, order.id);
  if (reconnecting) {
    for (const e of missed) res.write(format(e.id, e.event, e.data));
  } else {
    res.write(format(eventId, "order-state", JSON.stringify(order)));
  }
  if (isFinished(order)) res.end();
}

export function endOrderStreams(order: Order) {
  if (!isFinished(order)) return;
  for (const [res, filter] of clients) {
    if (filter === order.id) res.end();
  }
}

export async function broadcast(event: string, data: unknown, orderId: Order["id"] | null = null) {
  const stored: StoredEvent = { id: ++eventId, event, data: JSON.stringify(data), orderId };
  history.push(stored);

  const msg = format(stored.id, stored.event, stored.data);
  for (const [res, filter] of clients) {
    if (filter === null || filter === orderId) res.write(msg);
  }
  await saveEvent(stored);
}

setInterval(() => {
  for (const res of clients.keys()) res.write(": ping\n\n");
}, PING_DELAY);
