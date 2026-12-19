import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { service } from "./server.mjs";

test("accounts, media permissions, publishing, generation and deletion", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "flicker-"));
  const bytes = Buffer.from("0000ftypisomfixture");

  writeFileSync(
    join(dir, "sponsors.json"),
    JSON.stringify([{ id: "sample", brand: "Sample", headline: "Hello" }]),
  );
  process.env.RC_SECRET = "test-only";
  const server = service(
    dir,
    async (url, opts) => {
      if (String(url).includes("revenuecat.com"))
        return Response.json({
          subscriber: { entitlements: { plus: { expires_date: null } } },
        });
      if (String(url).includes("replicate.delivery"))
        return new Response(bytes);
      assert.equal(opts.headers.Authorization, "Bearer test");
      if (opts.method === "POST") {
        assert.equal(JSON.parse(opts.body).input.aspect_ratio, "9:16");
        return Response.json({ id: "demo" });
      }
      return Response.json({
        status: "succeeded",
        output: "https://replicate.delivery/video.mp4",
      });
    },
    "test",
  );
  await new Promise((r) => server.listen(0, "127.0.0.1", r));

  await new Promise((r) => server.admin.listen(0, "127.0.0.1", r));
  async function admin(body, code = 200, key = server.adminKey) {
    const r = await fetch(
      "http://127.0.0.1:" +
        server.admin.address().port +
        (body ? "/change" : "/state"),
      {
        method: body ? "POST" : "GET",
        headers: { Authorization: "Bearer " + key },
        body: body ? JSON.stringify(body) : undefined,
      },
    );
    const v = await r.json();
    assert.equal(r.status, code, v.error);
    return v;
  }
  const approve = (id) =>
    admin({ action: "review", id, previous: "pending", state: "published" });
  t.after(async () => {
    await new Promise((r) => server.admin.close(r));
    await new Promise((r) => server.close(r));
    rmSync(dir, { recursive: true, force: true });
  });
  async function call(
    path,
    token = "",
    body,
    code = 200,
    headers = {},
    method = body === undefined ? "GET" : "POST",
  ) {
    const r = await fetch(
      "http://127.0.0.1:" + server.address().port + "/" + path,
      {
        method,
        headers: { Authorization: "Bearer " + token, ...headers },
        body: Buffer.isBuffer(body) ? body : JSON.stringify(body),
      },
    );
    const value = await r.text();
    assert.equal(r.status, code, path + " " + value);
    return value.startsWith("{") ? JSON.parse(value) : value;
  }
  const login = { name: "director", password: "strong-test-pass" };
  await call("feed", "", undefined, 401);
  let a = (await call("register", "", login)).token,
    b = (await call("register", "", { ...login, name: "viewer" })).token;
  await call("register", "", login, 409);
  await call("login", "", { ...login, password: "incorrect-pass" }, 401);
  const session = (await call("login", "", login)).token;
  await call("logout", session, {});
  await call("feed", session, undefined, 401);
  await call("upload", a, Buffer.from("junk"), 400, { "x-title": "test" });
  const { id } = await call("upload", a, bytes, 200, { "x-title": "Demo" });
  assert.equal((await call("feed", b)).clips.length, 0);
  await call("media/" + id + ".mp4", b, undefined, 404);
  await call("publish/" + id, b, {}, 404);

  await call("publish/" + id, a, {});
  await admin(null, 401, a);
  await call("media/" + id, b, undefined, 404);
  assert.equal((await admin()).videos[0].state, "pending");
  await admin({
    action: "review",
    id,
    previous: "pending",
    state: "rejected",
    feedback: "Revise",
  });
  assert.equal((await call("feed", a)).clips[0].feedback, "Revise");
  await admin({
    action: "review",
    id,
    previous: "rejected",
    state: "published",
  });
  await admin({ action: "user", id: "director", block: true });
  await call("feed", a, undefined, 401);
  await call("media/" + id, b, undefined, 404);
  await admin({ action: "user", id: "director", block: false });
  a = (await call("login", "", login)).token;

  assert.equal(
    await call("media/" + id + ".mp4", b, undefined, 206, {
      Range: "bytes=4-7",
    }),
    "ftyp",
  );
  await call("save/" + id, b, {});
  assert.equal((await call("feed", b)).clips[0].saved, 1);
  await call("clip/" + id, b, undefined, 403, {}, "DELETE");

  const premium = async () => {
    const clip = await call("upload", a, bytes, 200, { "x-title": "Premium" });
    await call("publish/" + clip.id, a, {}, 200, { "x-premium": "1" });
    await approve(clip.id);
    return clip.id;
  };
  const p = await premium();
  await call("media/" + p, b, undefined, 403);
  assert.equal(
    (await call("feed", b)).clips.find((c) => c.id === p).locked,
    true,
  );
  await call("unlock/" + p, b, {}, 409);

  await admin({ action: "prices", cost: 7, reward: 5, currency: "USD" });
  await call("unlock/" + p, b, {}, 409);
  assert.equal((await call("feed", b)).clips.find((c) => c.id === p).cost, 7);
  await admin({
    action: "review",
    previous: "published",
    state: "published",
    id: p,
    cost: 5,
  });
  await admin({
    action: "campaign",
    id: "sample",
    brand: "Company",
    headline: "View",
    detail: "Test",
    active: true,
    rate: 25,
  });
  await call("daily", b, {});
  await call("daily", b, {}, 409);
  assert.equal((await call("feed", b)).coins, 5);
  await call("unlock/" + p, b, {});
  await call("unlock/" + p, b, {}, 409);
  assert.equal((await call("feed", b)).coins, 0);
  assert.equal(await call("media/" + p, b), bytes.toString());
  const q = await premium();
  await call("finish/" + q, b, {}, 400);
  assert.equal((await call("ad/" + q, b, {})).brand, "Company");
  await call("finish/" + q, b, {}, 400);
  await new Promise((r) => setTimeout(r, 8100));
  await call("finish/" + q, b, {});
  await call("finish/" + q, b, {}, 409);
  assert.equal(await call("media/" + q, b), bytes.toString());

  assert.equal((await admin()).ads[0].earned, 25);
  const paid = await admin({
    action: "payment",
    source: "Plus",
    note: "Invoice",
    amount: 200,
    day: "2025-01-01",
  });
  assert.equal(paid.payments[0].amount, 200);
  assert.equal(
    (await admin({ action: "void", id: paid.payments[0].id })).payments[0].void,
    1,
  );
  const third = (await call("register", "", { ...login, name: "third" })).token;
  await call("media/" + q, third, undefined, 403);
  await call("verify", third, {});
  assert.equal(await call("media/" + q, third), bytes.toString());
  assert.equal((await call("feed", b)).plus, false);
  const job = await call("generate", a, {
    title: "Scene",
    prompt: "red sunset",
  });
  await server.poll();
  assert.equal(
    (await call("feed", a)).clips.find((x) => x.id === job.id).state,
    "draft",
  );
  assert.equal(await call("media/" + job.id + ".mp4", a), bytes.toString());
  await call("account", a, undefined, 200, {}, "DELETE");
  assert.equal((await call("feed", b)).clips.length, 0);
  await call("feed", a, undefined, 401);
});

