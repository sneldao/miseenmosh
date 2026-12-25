import { describe, it, expect } from "vitest";
import { liteMode, softwareRenderer } from "./renderProbe";

describe("renderer tier probe", () => {
  it("names the software rasterisers", () => {
    expect(softwareRenderer("Google SwiftShader")).toBe(true);
    expect(
      softwareRenderer(
        "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)",
      ),
    ).toBe(true);
    expect(softwareRenderer("llvmpipe (LLVM 15.0.7, 256 bits)")).toBe(true);
    expect(softwareRenderer("Microsoft Basic Render Driver")).toBe(true);
  });

  it("leaves real GPUs and unknown strings on the full pass", () => {
    expect(
      softwareRenderer("ANGLE (Apple, ANGLE Metal Renderer: Apple M3, Unspecified Version)"),
    ).toBe(false);
    expect(softwareRenderer("ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0)")).toBe(false);
    expect(softwareRenderer("Apple GPU")).toBe(false);
    expect(softwareRenderer("")).toBe(false);
    expect(softwareRenderer(null)).toBe(false);
  });

  it("URL flag forces and takes back the lite pass", () => {
    const hardware = "ANGLE Metal Renderer: Apple M3";
    const software = "Google SwiftShader";
    expect(liteMode("1", hardware)).toBe(true);
    expect(liteMode("0", software)).toBe(false);
    expect(liteMode(null, software)).toBe(true);
    expect(liteMode(null, hardware)).toBe(false);
    expect(liteMode("", software)).toBe(true);
  });
});
