import assert from "node:assert/strict";
import { test } from "node:test";
import { isConnectionError, retryReads } from "./retry";

const socketError = { type: "error" }; // what the websocket rejects with: not an Error
const sqlError = Object.assign(new Error('relation "x" does not exist'), { code: "42P01" });

const flaky = (failures: unknown[]) => {
  let calls = 0;
  const query = async (..._args: unknown[]) => {
    const error = failures[calls++];
    if (error) throw error;
    return { rows: [], calls };
  };
  return { query, calls: () => calls };
};

test("isConnectionError", () => {
  assert.equal(isConnectionError(socketError), true);
  assert.equal(isConnectionError(new Error("Connection terminated unexpectedly")), true);
  assert.equal(isConnectionError(Object.assign(new Error("read ECONNRESET"), { code: "ECONNRESET" })), true);
  assert.equal(isConnectionError(sqlError), false);
  assert.equal(isConnectionError(new TypeError("bad param")), false);
});

test("retries a select after a dropped connection", async () => {
  const f = flaky([socketError, socketError]);
  const res = await retryReads(f.query, undefined, [0, 0])({ text: "select 1", values: [] });
  assert.deepEqual(res, { rows: [], calls: 3 });
});

test("gives up after the last delay", async () => {
  const f = flaky([socketError, socketError, socketError]);
  await assert.rejects(retryReads(f.query, undefined, [0, 0])("select 1"));
  assert.equal(f.calls(), 3);
});

test("never retries writes or SQL errors", async () => {
  const write = flaky([socketError]);
  await assert.rejects(retryReads(write.query, undefined, [0])('insert into "users" values (1)'));
  assert.equal(write.calls(), 1);

  const bad = flaky([sqlError]);
  await assert.rejects(retryReads(bad.query, undefined, [0])("select * from x"));
  assert.equal(bad.calls(), 1);
});
