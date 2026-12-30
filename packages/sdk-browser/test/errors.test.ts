import { test } from "node:test";
import assert from "node:assert/strict";
import { toErrorInfo } from "../src/errors.ts";
import { stripUrl } from "../src/text.ts";

test("reads type, message and stack from an Error", () => {
  const info = toErrorInfo(new TypeError("boom"));
  assert.equal(info.type, "TypeError");
  assert.equal(info.message, "boom");
  assert.match(info.stack ?? "", /boom/);
});

test("describes values that are not errors", () => {
  assert.equal(toErrorInfo("nope").message, "nope");
  assert.equal(toErrorInfo(undefined).message, "undefined");
  assert.equal(toErrorInfo({ code: 7 }).message, '{"code":7}');
});

test("survives a value that cannot be serialized", () => {
  const loop: Record<string, unknown> = {};
  loop.self = loop;
  assert.equal(toErrorInfo(loop).message, "[object Object]");
});

test("removes query strings, credentials and token hashes from URLs", () => {
  assert.equal(stripUrl("https://me:pw@a.test/x?token=1"), "https://a.test/x");
  assert.equal(stripUrl("https://a.test/#access_token=1"), "https://a.test/");
  assert.equal(stripUrl("https://a.test/#/settings"), "https://a.test/#/settings");
});
