// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";

import type { CseSnapshot } from "@sourceacademy/common-cse-machine";
import { Layout } from "../../CseMachineLayout";
import type { EnvTree, IVisible } from "../../CseMachineTypes";
import type { Control, Stash } from "../../CseRenderTypes";
import { buildFakeEnvTreeFromSnapshot } from "../../CseSnapshotAdapter";
import { Frame } from "../Frame";
import { arrowSelection } from "./ArrowSelection";
import { GenericArrow } from "./GenericArrow";

type FakeNode = IVisible & { setArrowSourceNormalStyle: ReturnType<typeof vi.fn> };

function fakeNode(x = 0, y = 0): FakeNode {
  return {
    x: () => x,
    y: () => y,
    width: () => 10,
    height: () => 10,
    setArrowSourceNormalStyle: vi.fn(),
  } as unknown as FakeNode;
}

function frameFromSnapshot(): Frame {
  const snapshot = {
    stepIndex: 0,
    control: [],
    stash: [],
    environments: [{ id: "g", name: "global", parentId: null, bindings: [], isActive: false }],
  } as unknown as CseSnapshot;
  const { envTree, fakeControl, fakeStash } = buildFakeEnvTreeFromSnapshot(snapshot);
  Layout.snapshotMode = true;
  try {
    Layout.setContext(
      envTree as unknown as EnvTree,
      fakeControl as unknown as Control,
      fakeStash as unknown as Stash,
    );
  } finally {
    Layout.snapshotMode = false;
  }
  return Frame.getFrom(envTree.root!.environment as never)!;
}

describe("arrow selection", () => {
  it("keeps a shared endpoint highlighted when leaving another arrow", () => {
    const shared = fakeNode(10, 10);
    const selectedSource = fakeNode();
    const hoveredSource = fakeNode();
    const selected = new GenericArrow(selectedSource);
    selected.to(shared);
    const hovered = new GenericArrow(hoveredSource);
    hovered.to(shared);
    arrowSelection.setSelected(selected);

    hovered.setNormalStyle();

    expect(hoveredSource.setArrowSourceNormalStyle).toHaveBeenCalledTimes(1);
    expect(shared.setArrowSourceNormalStyle).not.toHaveBeenCalled();
    arrowSelection.setSelected(null);
  });

  it("ignores normal style resets for an endpoint of the selected arrow", () => {
    const frame = frameFromSnapshot();
    const resetName = vi.spyOn(frame.name, "setArrowSourceNormalStyle");
    const selected = new GenericArrow(frame);
    arrowSelection.setSelected(selected);

    frame.setArrowSourceNormalStyle();
    expect(resetName).not.toHaveBeenCalled();

    arrowSelection.setSelected(null);
    frame.setArrowSourceNormalStyle();
    expect(resetName).toHaveBeenCalledTimes(1);
  });
});
