import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

// Attribute one whole WebGL frame, including shadow submissions. This is
// deliberately a geometry probe, not a frame timer.
export async function profileFrame(page, name, shots) {
  const result = await page.evaluate(async () => {
    const { gl, live } = window.__probeFrame;
    const { scene, camera } = live.current;
    const original = gl.renderBufferDirect;
    const draws = [];
    const point = (o) => o.getWorldPosition(camera.position.clone());
    const xyz = v => v.toArray().map(n => +n.toFixed(4));
    await new Promise(requestAnimationFrame);
    try {
      gl.renderBufferDirect = function (...args) {
        const [cam, , geo, , object] = args;
        const { calls, triangles } = gl.info.render;
        original.apply(this, args);
        if (calls === gl.info.render.calls) return;
        const names = [];
        for (let p = object; p; p = p.parent) if (p.name) names.unshift(p.name);
        draws.push({
          pass: cam === camera ? "view" : "shadow", mesh: names.join("/") || geo.type,
          skin: !!object.isSkinnedMesh, at: xyz(point(object)),
          calls: gl.info.render.calls - calls, triangles: gl.info.render.triangles - triangles,
        });
      };
      await new Promise(requestAnimationFrame);
    } finally {
      gl.renderBufferDirect = original;
    }
    const { render, memory } = window.__miseReadOnly.snapshot();
    const fork = scene.getObjectByName("DinerFork-3");
    const diner = fork?.parent;
    const bones = {};
    for (const n of ["Head", "Neck", "RightArm", "RightForeArm", "RightHand", "RightHandIndex1", "RightHandMiddle1"]) {
      const b = diner?.getObjectByName(n);
      if (b) bones[n] = xyz(point(b));
    }
    const head = diner?.getObjectByName("Head");
    const skins = [];
    scene.traverse(m => {
      if (!m.isSkinnedMesh) return;
      const { skinWeight, position } = m.geometry.attributes;
      const v = point(m);
      let min = Infinity, max = -Infinity, outside = 0;
      for (let i = 0; i < position.count; i++) {
        const sum = skinWeight.getX(i) + skinWeight.getY(i) + skinWeight.getZ(i) + skinWeight.getW(i);
        min = Math.min(sum, min);
        max = Math.max(sum, max);
        if (m.frustumCulled && !m.boundingSphere?.containsPoint(m.getVertexPosition(i, v))) outside++;
      }
      skins.push({ at: xyz(point(m)), min, max, culling: m.frustumCulled, outside, radius: m.boundingSphere?.radius });
    });
    const tip = fork?.getObjectByName("ForkTip");
    const dish = scene.getObjectByName("ServedPlate-1");
    const contact = tip && head && fork.visible ? xyz(head.worldToLocal(point(tip))) : null;
    return {
      render, memory, draws, bones, skins, head: head?.matrixWorld.toArray(), contact,
      fork: fork?.visible ? xyz(point(fork)) : null,
      dish: dish ? xyz(point(dish)) : null,
      tip: tip && fork.visible ? xyz(point(tip)) : null,
    };
  });
  for (const key of ["calls", "triangles"]) {
    assert.equal(result.draws.reduce((sum, d) => sum + d[key], 0), result.render[key]);
  }
  const path = join(shots, `${name}.json`);
  writeFileSync(path, JSON.stringify(result));
  for (const s of result.skins) assert.equal(s.outside, 0, JSON.stringify(s));
  if (name === "commis") {
    // All six dining rigs are behind this fixed kitchen camera.
    assert.equal(result.skins.filter(s => s.culling).length, 6);
    assert.ok(!result.draws.some(d => d.skin && d.at[2] < -5 && d.pass === "view"));
  }
  if (name === "pickup") {
    assert.ok(result.tip && result.dish);
    const [dx, dy, dz] = result.tip.map((n, i) => n - result.dish[i]);
    assert.ok(Math.hypot(dx, dy - 0.022, dz) < 0.025, `Fork missed the plate: ${[dx, dy, dz]}`);
  }
  if (name === "bite") {
    const [x, y, z] = result.contact ?? [];
    assert.ok(Math.hypot(x, y - 0.012, z - 0.28) < 0.01, `Fork missed the lip seam: ${result.contact}`);
    assert.ok(result.bones.RightHand[1] < result.bones.Head[1]);
    assert.ok(result.bones.RightForeArm[0] < result.bones.Head[0] - 0.12);
    assert.ok(result.draws.some(d => d.skin && d.triangles === 202358), "Hero diner lost full detail");
    assert.ok(result.draws.some(d => d.skin && [82512, 77150].includes(d.triangles)), "Peripheral detail not active");
  }
  console.log(name, result.render, result.bones, result.tip);
  for (const pass of ["view", "shadow"]) {
    const rows = result.draws.filter(d => d.pass === pass);
    console.log(pass, rows.length, rows.reduce((n, d) => n + d.triangles, 0));
    for (const d of rows.filter(d => d.triangles > 15000)) console.log(d.mesh, d.at, d.triangles);
  }
}
