/**
 * Renderer tier probe.
 *
 * The adaptive resolution ratchet can only take pixels away; it cannot stop a
 * software rasteriser (SwiftShader, llvmpipe, Microsoft Basic Render) from
 * grinding through 2 M triangles, 79 shadow casters and 6 lights. A playtest
 * machine drawing WebGL on the CPU reads as "stuttering" at every resolution.
 *
 * So at boot we ask the browser what draws frames. If the answer is a software
 * rasteriser we start the lite pass instead: no MSAA, no shadow-map pass and a
 * lower DPR ceiling. On hardware the answer is a real GPU and nothing changes,
 * so the default look and the capture path are untouched.
 *
 * `?lite=1` forces the lite pass and `?lite=0` takes it back (e.g. a listing
 * screenshot rendered in a software browser). Free of three so it can be
 * tested without a renderer.
 */

export interface RenderProbe {
  /** WebGL is available at all */
  gl: boolean;
  /** unmasked renderer string, or "" when the browser withholds it */
  renderer: string;
}

const SOFTWARE_RE =
  /swiftshader|llvmpipe|softpipe|software|basic render|microsoft basic|mesa offscreen|angle \(google, vulkan [^)]*swiftshader/i;

/** True when the renderer string names a software rasteriser. Unknown strings
 *  (Firefox with resistFingerprinting, Safari) are treated as hardware: a
 *  wrong "lite" on a good GPU would cost the shadows and MSAA for nothing. */
export function softwareRenderer(name: string | null | undefined): boolean {
  if (!name) return false;
  return SOFTWARE_RE.test(name);
}

export function liteMode(param: string | null | undefined, rendererName: string): boolean {
  if (param === "1") return true;
  if (param === "0") return false;
  return softwareRenderer(rendererName);
}

/** One throwaway context answers both "can this browser draw at all" and
 *  "what draws". It is released immediately so it never eats the context
 *  budget a second WebGL canvas needs. */
export function probeRenderer(): RenderProbe {
  try {
    const c = document.createElement("canvas");
    const ctx = (c.getContext("webgl2") ?? c.getContext("webgl")) as
      | WebGLRenderingContext
      | WebGL2RenderingContext
      | null;
    if (!ctx) return { gl: false, renderer: "" };
    let renderer = "";
    try {
      const ext = ctx.getExtension("WEBGL_debug_renderer_info");
      renderer = String(
        ctx.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : ctx.RENDERER) ?? "",
      );
    } catch {
      /* privacy-hardened browser — unknown, stays hardware */
    }
    ctx.getExtension("WEBGL_lose_context")?.loseContext();
    return { gl: true, renderer };
  } catch {
    return { gl: false, renderer: "" };
  }
}
