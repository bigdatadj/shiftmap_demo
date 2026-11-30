import assert from "node:assert/strict";
import { test } from "node:test";
import { maskPhone, toE164 } from "../src/lib/phone.ts";

test("Australian mobiles with or without the leading 0", () => {
  assert.equal(toE164("61", "0412 345 678"), "+61412345678");
  assert.equal(toE164("61", "412-345-678"), "+61412345678");
  assert.equal(toE164("61", "61412345678"), "+61412345678");
  assert.equal(toE164("61", "02 9999 1234"), null); // landline
  assert.equal(toE164("61", "0412"), null);
});

test("Korean mobiles", () => {
  assert.equal(toE164("82", "010-1234-5678"), "+821012345678");
  assert.equal(toE164("82", "01012345678"), "+821012345678");
  assert.equal(toE164("82", "02-123-4567"), null); // Seoul landline
});

test("a full international number wins over the selected country", () => {
  assert.equal(toE164("61", "+82 10 1234 5678"), "+821012345678");
  assert.equal(toE164("61", "+12"), null);
});

test("other countries use a length check", () => {
  assert.equal(toE164("64", "021 123 4567"), "+64211234567");
  assert.equal(toE164("1", ""), null);
});

test("masking keeps only the ends visible", () => {
  assert.equal(maskPhone("+61412345678"), "+61 412 ••• 678");
  assert.equal(maskPhone("+821012345678"), "+82 101 ••• 678");
});
