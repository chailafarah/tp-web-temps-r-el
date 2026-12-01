import { JsonDB, Config } from "node-json-db";
import type { Order, Product, StoredEvent, User } from "./types.js";

const db = new JsonDB(new Config("data/db", true, true, "/"));

export async function initDb() {
  if (await db.exists("/users")) return;
  await db.push("/", {
    users: [
      { id: 1, name: "Chaimaa", username: "chaimaa", email: "chaimaa@esgi.fr" },
      { id: 2, name: "Mohammed", username: "mohammed", email: "mohammed@esgi.fr" },
    ],
    products: [
      { id: 1, name: "Clavier", stock: 10 },
      { id: 2, name: "Souris", stock: 5 },
      { id: 3, name: "Ecran", stock: 2 },
    ],
    orders: [],
  });
}

export async function getUsers(): Promise<User[]> {
  return db.getObject<User[]>("/users");
}

export async function getProducts(): Promise<Product[]> {
  return db.getObject<Product[]>("/products");
}

export async function getOrders(): Promise<Order[]> {
  return db.getObject<Order[]>("/orders");
}

export async function saveProducts(products: Product[]) {
  await db.push("/products", products);
}

export async function saveOrders(orders: Order[]) {
  await db.push("/orders", orders);
}

export async function getShippedAt(): Promise<Record<string, string>> {
  return db.getObjectDefault<Record<string, string>>("/shippedAt", {});
}

export async function saveShippedAt(orderId: Order["id"]) {
  await db.push(`/shippedAt/${orderId}`, new Date().toISOString());
}

export async function getEvents(): Promise<StoredEvent[]> {
  return db.getObjectDefault<StoredEvent[]>("/events", []);
}

export async function saveEvent(event: StoredEvent) {
  await db.push("/events[]", event);
}
