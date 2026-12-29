import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { createApp } from "../src/app.js";

const row = {
  id: 1,
  title: "Test product",
  price: "25.50",
  description: "Test description",
  category: "test",
  image: "https://example.com/test.jpg",
  rating_rate: "4.50",
  rating_count: 12,
};

test("health endpoint responds successfully", async () => {
  const app = createApp({ query: async () => ({ rows: [] }) });
  const response = await request(app).get("/health");
  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { status: "ok" });
});

test("gets a product by id", async () => {
  const pool = { query: async () => ({ rows: [row] }) };
  const app = createApp(pool);
  const response = await request(app).get("/api/products/1");
  assert.equal(response.status, 200);
  assert.equal(response.body.title, "Test product");
  assert.equal(response.body.price, 25.5);
  assert.deepEqual(response.body.rating, { rate: 4.5, count: 12 });
});

test("rejects invalid product ids", async () => {
  const app = createApp({ query: async () => ({ rows: [] }) });
  const response = await request(app).get("/api/products/not-a-number");
  assert.equal(response.status, 400);
});

test("validates product creation", async () => {
  const app = createApp({ query: async () => ({ rows: [] }) });
  const response = await request(app).post("/api/products").send({ title: "" });
  assert.equal(response.status, 400);
});

test("returns JSON 404 for unknown routes", async () => {
  const app = createApp({ query: async () => ({ rows: [] }) });
  const response = await request(app).get("/api/missing");
  assert.equal(response.status, 404);
  assert.deepEqual(response.body, { error: "Route not found" });
});
