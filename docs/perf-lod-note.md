# Perf / LOD note (2026-11-30)

All 17 GLBs already carry `EXT_meshopt_compression + EXT_texture_webp +
KHR_mesh_quantization` (glTF-Transform 4.5.1). Textures are 512px WebP
(~30KB disk, ~1.4MB GPU each). No recompress win left.

Trial: `guest-b.glb` (3.16MB, 227k verts) simplified at ratio 0.7 then
re-optimized with meshopt:

```
gltf-transform simplify guest-b.glb guest-b-70.glb --ratio 0.7 --error 0.01
gltf-transform optimize guest-b-70.glb guest-b-70-opt.glb \
  --compress meshopt --texture-compress webp
validate-compression.mjs guest-b.glb guest-b-70-opt.glb
# OK: animations=3 channels=312 samples=1560 maxDrift=0.00003
```

Result: 3.16MB → 2.74MB (~13%), skins + 3 anims intact.

Batch 30 Nov (ratio 0.7, all validated, maxDrift ≤ 0.00009):
characters/ 14MB → models-opt/characters/ 12MB (~14%).
guest-a 1.4→1.3, guest-b 3.0→2.6, guest-c 2.4→1.8, guest-d 2.2→1.8,
guest-e 2.8→2.5, second-row 1.0→0.84, waiter 1.4→1.2 (MB).
Swap deliberately, never in place, never join rigs.

Props batch 30 Nov (`optimize --instance --join --compress meshopt`, all validate):
tablesetting 392→332KB (~15%), bustub 487→360KB (~26%),
platestack 56→14KB (~75%). Static only — no skins/anims to break.
Swapped 30 Nov: tablesetting/bustub/platestack `-opt` copies are now live in
`public/models/` (487→360, 392→332, 56→14KB). Browser sign-off: arcade
service renders FP hands/bell/brigade/HUD, no prop errors, no void;
`?debug=props` shows no skipped props.

KTX2 verdict 30 Nov (closed): `ktx` v4.4.2 installed project-local
(`tools/bin/`, gitignored, no sudo needed — pkg payload extracted by hand).
`optimize --texture-compress ktx2` now runs, but converts ZERO textures:
all 11 textured GLBs already carry `EXT_texture_webp`, which the ktx path
refuses (`Skipping, unsupported texture type "image/webp"` on every
character + prop). The shaker 49→11KB trial was pure meshopt re-opt
(no textures in the file at all). No PNG sources exist (`assets/` holds a
single ref PNG), so webp→PNG→KTX2 would be generation loss for dubious
gain. Runtime isn't ready either: no KTX2Loader wired, and an offline
review can't fetch a CDN basis transcoder — shipping KTX2 needs bundled
transcoder + loader code first. Disk is done (webp everywhere), GPU is
not: every 512px WebP still expands to ~1.4MB VRAM (`guest-b` 11.5MB
GPU). Fallback stands: `LOOK.maxDpr 1.5` caps the DPR multiplier
(captures show 1.5 at 2175×1104). Revisit only with PNG sources or a
pipeline that emits KTX2 before the webp bake.

`scripts/lod-characters.mjs` takes `LOD_TEXTURES=ktx2` (default stays
`webp`, the shippable format) so the measurement is reproducible when
sources allow it. Rebuilt LOD1s 30 Nov are clean self-contained webp
(same bytes as the eye-review batch, maxDrift ≤ 0.00009 re-validated).

Deployed 30 Nov: release `29d3897c` (deploy `78a05887`), preview
https://opengame.io/g/9i7mjkmdx4?preview=29d3897c-5706-41cd-bb51-925df68cdf60 —
publish filed as SUB-6103 (version 23 live until it passes).
Conclusion: keep `public/models/` untouched for now. The real win is a
future LOD1 set for the 7 characters (`characters/` ~14MB) + `instance/join`
for `second-row`, tablesettings and platestacks — validated copies in
`public/models-opt/`, never in-place, never joined rigs.
