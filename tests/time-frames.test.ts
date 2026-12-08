// Unit tests for lib/time.ts and lib/frames.ts. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { dayKeyPT, daysBetween, formatPT, sinceLabel, spanLabel } from "../lib/time.ts";
import { frameLinksOf, parseFrameLinks } from "../lib/frames.ts";

const t0 = "2026-12-08T22:48:47.555697+00:00";

test("spanLabel formats sensibly (no '0 seconds')", () => {
  assert.equal(spanLabel(t0, "2026-12-08T22:48:47.653093+00:00"), "under 1 minute");
  assert.equal(spanLabel(t0, "2026-12-08T23:06:50+00:00"), "18 minutes");
  assert.equal(spanLabel(t0, "2026-12-09T03:00:50+00:00"), "4 hours, 12 minutes");
  assert.equal(spanLabel(t0, "2026-12-12T03:48:48+00:00"), "3 days, 5 hours");
  assert.equal(spanLabel(t0, "2026-12-09T22:48:48+00:00"), "1 day");
});

test("sinceLabel", () => {
  assert.equal(sinceLabel(t0, "2026-12-08T23:23:48+00:00"), "+35 min");
  assert.equal(sinceLabel(t0, "2026-12-11T02:48:48+00:00"), "+2 days 4 h");
  assert.equal(sinceLabel(t0, "2026-12-08T22:49:27+00:00"), "+39 s");
});

test("PT display and day keys", () => {
  assert.equal(formatPT("2026-12-10T23:42:00Z"), "Dec 10, 2026 · 3:42 PM PT");
  assert.equal(dayKeyPT("2026-12-11T05:00:00Z"), "2026-12-10"); // 9 PM PT on Dec 10
  assert.equal(daysBetween("2026-12-08", "2026-12-10"), 2);
});

test("frame links: https only, max 3, no javascript:/data:", () => {
  assert.equal(parseFrameLinks("https://a.example/x.png\nhttps://b.example/y.jpg").error, null);
  assert.ok(parseFrameLinks("javascript:alert(1)").error);
  assert.ok(parseFrameLinks("data:image/png;base64,AAAA").error);
  assert.ok(parseFrameLinks("http://a.example/x.png").error);
  assert.ok(parseFrameLinks("https://a/1\nhttps://a/2\nhttps://a/3\nhttps://a/4").error);
  assert.ok(parseFrameLinks("https://a.example/" + "x".repeat(500)).error);
  assert.deepEqual(frameLinksOf("https://ok.example/a.png\njavascript:alert(1)"), ["https://ok.example/a.png"]);
});
