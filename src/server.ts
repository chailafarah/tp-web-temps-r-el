import express from "express";
import { getOrders, getProducts, getUsers, initDb } from "./db.js";

const app = express();
app.use(express.json());
app.use(express.static("public"));

app.get("/users", async (_req, res) => {
  res.status(200).json(await getUsers());
});

app.get("/products", async (_req, res) => {
  res.status(200).json(await getProducts());
});

app.get("/orders", async (_req, res) => {
  res.status(200).json(await getOrders());
});

app.get("/orders/:id", async (req, res) => {
  const id = Number(req.params.id);
  const order = (await getOrders()).find((o) => o.id === id);
  if (!order) {
    res.status(404).json({ error: "Commande introuvable" });
    return;
  }
  res.status(200).json(order);
});

await initDb();

const PORT = Number(process.env.PORT) || 3000;
app.listen(PORT, () => console.log(`http://localhost:${PORT}`));
