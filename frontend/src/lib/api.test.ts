import { describe, expect, it } from "vitest";
import { formatCategoryLabel } from "./api";

describe("api helpers", () => {
  it("formats evidence categories cleanly", () => {
    expect(formatCategoryLabel("directly_observed")).toBe("Directly Observed");
    expect(formatCategoryLabel("optimization_hypothesis")).toBe("Optimization Hypothesis");
    expect(formatCategoryLabel("derived_from_performance")).toBe("Derived From Performance");
  });
});
