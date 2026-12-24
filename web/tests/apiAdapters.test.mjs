import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";
import ts from "typescript";

const adapterPath = fileURLToPath(new URL("../utils/apiAdapters.ts", import.meta.url));
const adapterSource = readFileSync(adapterPath, "utf8");
const adapterModuleSource = ts.transpileModule(adapterSource, {
  compilerOptions: {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;
const adapterModule = await import(
  `data:text/javascript;base64,${Buffer.from(adapterModuleSource).toString("base64")}`
);
const { adaptApiEnumFields, filterRealApiQuery, normalizeApiList } = adapterModule;

test("real API query enum values are uppercased after filtering", () => {
  assert.deepEqual(
    filterRealApiQuery(
      { status: "pending", page: 2, ignored: "value" },
      ["status", "page"],
    ),
    { status: "PENDING", page: 2 },
  );
});

test("enum values in request bodies are uppercased recursively", () => {
  assert.deepEqual(
    adaptApiEnumFields(
      {
        gender: "female",
        status: "on_leave",
        method: "mobile",
        startHalf: true,
        endHalf: false,
      },
      "toApi",
    ),
    {
      gender: "FEMALE",
      status: "ON_LEAVE",
      method: "MOBILE",
      startHalf: true,
      endHalf: false,
    },
  );
});

test("all DTO enum values round-trip between UI and API casing", () => {
  const cases = [
    ["status", "active", "ACTIVE"],
    ["status", "inactive", "INACTIVE"],
    ["status", "on_leave", "ON_LEAVE"],
    ["status", "terminated", "TERMINATED"],
    ["status", "pending", "PENDING"],
    ["status", "approved", "APPROVED"],
    ["status", "rejected", "REJECTED"],
    ["status", "cancelled", "CANCELLED"],
    ["status", "present", "PRESENT"],
    ["status", "late", "LATE"],
    ["status", "absent", "ABSENT"],
    ["status", "corrected", "CORRECTED"],
    ["gender", "male", "MALE"],
    ["gender", "female", "FEMALE"],
    ["gender", "other", "OTHER"],
    ["method", "web", "WEB"],
    ["method", "mobile", "MOBILE"],
    ["method", "biometric", "BIOMETRIC"],
    ["method", "manual", "MANUAL"],
  ];

  for (const [field, uiValue, apiValue] of cases) {
    assert.deepEqual(adaptApiEnumFields({ [field]: uiValue }, "toApi"), { [field]: apiValue });
    assert.deepEqual(adaptApiEnumFields({ [field]: apiValue }, "toUi"), { [field]: uiValue });
  }
});

test("API enum values in single records and lists are lowercased", () => {
  const single = adaptApiEnumFields(
    { status: "APPROVED", gender: "MALE", method: "MANUAL" },
    "toUi",
  );
  const list = normalizeApiList(
    { requests: [{ status: "CANCELLED", employee: { gender: "FEMALE" } }] },
    "requests",
    1,
    20,
    item => adaptApiEnumFields(item, "toUi"),
  );

  assert.deepEqual(single, { status: "approved", gender: "male", method: "manual" });
  assert.deepEqual(list.items, [{ status: "cancelled", employee: { gender: "female" } }]);
});

test("mock-mode values and non-enum half-day fields remain unchanged", () => {
  const mockValue = { status: "pending", gender: "female", method: "gps", startHalf: true };

  assert.strictEqual(adaptApiEnumFields(mockValue, "toApi", false), mockValue);
  assert.deepEqual(adaptApiEnumFields(mockValue, "toUi"), mockValue);
});
