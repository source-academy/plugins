import type { IVisible } from "../../CseMachineTypes";
import type { GenericArrow } from "./GenericArrow";

/** Manages arrow selection state */
class ArrowSelectionManager {
  private selectedArrow: GenericArrow<IVisible, IVisible> | null = null;

  getSelected(): GenericArrow<IVisible, IVisible> | null {
    return this.selectedArrow;
  }

  setSelected(arrow: GenericArrow<IVisible, IVisible> | null): void {
    this.selectedArrow = arrow;
  }

  clearSelection(): GenericArrow<IVisible, IVisible> | null {
    const oldArrow = this.selectedArrow;
    this.selectedArrow = null;
    oldArrow?.setNormalStyle();
    return oldArrow;
  }

  isSelected(arrow: GenericArrow<IVisible, IVisible>): boolean {
    return this.selectedArrow === arrow;
  }

  /** Whether `node` is the source or target of the currently selected arrow. */
  isEndpointSelected(node: IVisible): boolean {
    const selected = this.selectedArrow;
    return selected !== null && (selected.source === node || selected.target === node);
  }
}

export const arrowSelection = new ArrowSelectionManager();
