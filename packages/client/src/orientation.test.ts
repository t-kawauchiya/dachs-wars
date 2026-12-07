import { describe, expect, it } from "vitest";
import { isPortrait } from "./orientation";

describe("isPortrait", () => {
  it("縦長なら true", () => {
    expect(isPortrait(390, 844)).toBe(true);
  });

  it("横長と正方形なら false（比率が合わない横長は FIT で収める）", () => {
    expect(isPortrait(844, 390)).toBe(false);
    expect(isPortrait(1024, 768)).toBe(false);
    expect(isPortrait(500, 500)).toBe(false);
  });
});
