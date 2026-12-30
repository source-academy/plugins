# @sourceacademy/web-data-visualizer

The host (web) plugin of the Source Academy data visualizer. It draws the values given to `draw_data` as box-and-pointer diagrams in a **Data Visualizer** side-content tab. It knows no language: a language's evaluator serializes the values with [`@sourceacademy/runner-data-visualizer`](../../runner/data-visualizer), and the messages between the two are defined in [`@sourceacademy/common-data-visualizer`](../../common/data-visualizer).

## What the user sees

Each call of `draw_data` is one drawing, and **Previous** and **Next** (or the arrow keys) step through the calls. The arguments of one call are drawn side by side.

There are three views:

- **Classic**: plain box-and-pointer diagrams.
- **Binary Tree**: for a value that is empty or `list(data, left, right)`, where `left` and `right` are binary trees and the data is not itself a list or pair.
- **General Tree**: for a list whose elements are data or general trees.

A value that does not have the shape of the selected view gets a warning in place of a tree.

## How it is built

- `src/DataVisualizerHostPlugin.tsx`: receives the rows from the runner and registers the tab.
- `src/DataVisualizerView.tsx`: the tab, with the view toggle and the step buttons.
- `src/classify.ts`: finds cycles and shared structure, and decides which tree shapes a value has. This is done here, once, for all languages.
- `src/tree/`: turns a serialized value into nodes and lays them out, one drawer for each view. A value that occurs twice is drawn once, with an arrow back to it.
- `src/drawable/`: the Konva shapes for boxes, arrows, functions and empty lists.
