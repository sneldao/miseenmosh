import { describe, expect, it } from "vitest";
import { interactRoots } from "./interactPick";

type N = { userData?: Record<string, unknown>; parent?: N | null; children?: N[]; name?: string };
const n = (name: string, userData?: Record<string, unknown>, children?: N[]): N => {
  const node: N = { name, userData: userData ?? {}, children: children ?? [], parent: null };
  for (const c of node.children!) c.parent = node;
  return node;
};

describe("interactRoots", () => {
  it("returns only tagged subtrees, none of the untagged room", () => {
    const skinned = n("cook", {}, [n("body", { staticMerged: true })]);
    const guest = n("guest", { interact: { kind: "guest", id: 1 } }, [n("body", {}, [n("hit", {})])]);
    const station = n("station", { interact: { kind: "station", index: 0 } }, [n("pan", {})]);
    const room = n("room", {}, [n("floor", { staticMerged: true }), guest, station, n("cooks", {}, [skinned])]);
    expect(interactRoots(room)).toEqual([guest, station]);
  });

  it("drops a tag nested inside another tagged subtree", () => {
    const inner = n("plate", { interact: { kind: "plate", id: 3 } }, [n("dish", {})]);
    const outer = n("station", { interact: { kind: "station", index: 1 } }, [inner]);
    expect(interactRoots(n("room", {}, [outer]))).toEqual([outer]);
  });

  it("handles a bare scene with no tags", () => {
    expect(interactRoots(n("room", {}, [n("wall", {})]))).toEqual([]);
  });
});
