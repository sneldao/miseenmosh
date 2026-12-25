/** Subtrees that carry an interaction tag.
 *
 *  The rest of the room — the merged static shell, the skinned GLB brigade,
 *  every bowl and chair — carries no tag and needs no triangle test: three
 *  raycasts a skinned mesh vertex by vertex on the CPU, and testing the whole
 *  scene on every reticle tick (12.5 a second) stalled the pass for ~95 ms.
 *  Hits on untagged geometry were always skipped by the caller, so scoping
 *  the raycast to tagged subtrees picks the same interactable. */
interface Node {
  userData?: Record<string, unknown>;
  parent?: Node | null;
  children?: Node[];
}

export function interactRoots<T extends Node>(scene: T): T[] {
  const tagged: T[] = [];
  const walk = (n: T) => {
    if (n.userData?.interact) tagged.push(n);
    const kids = n.children;
    if (kids) for (const c of kids) walk(c as T);
  };
  walk(scene);
  return tagged.filter((o) => {
    for (let p = o.parent; p; p = p.parent) if (p.userData?.interact) return false;
    return true;
  });
}
