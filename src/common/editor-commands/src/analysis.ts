import type { EditorCommandDescriptor } from "./commands";

/** The commands that an evaluator has without declaring any, if it answers the analysis requests. */
export const ANALYSIS_COMMAND_IDS = {
  definition: "bring-to-declaration",
  occurrences: "modify-occurrences",
  scope: "highlight-scope",
} as const;

export type AnalysisCommandKind = keyof typeof ANALYSIS_COMMAND_IDS;

const descriptors: Record<AnalysisCommandKind, EditorCommandDescriptor> = {
  definition: {
    id: ANALYSIS_COMMAND_IDS.definition,
    title: "Bring to declaration",
    description:
      "Bring the cursor to the declaration of the name under it, or open the reference for a built-in name.",
    keys: ["Mod-B"],
    opensPage: true,
  },
  occurrences: {
    id: ANALYSIS_COMMAND_IDS.occurrences,
    title: "Modify all occurrences",
    description: "Select all occurrences of the name under the cursor, to change them at once.",
    keys: ["Mod-M"],
  },
  scope: {
    id: ANALYSIS_COMMAND_IDS.scope,
    title: "Highlight scope",
    description: "Highlight the scope of the declaration of the name under the cursor.",
    keys: ["Mod-Shift-H"],
  },
};

/**
 * The commands for an evaluator that answers the analysis requests of `common-autocomplete` (which
 * of them it answers is `capabilities`) and declares no commands of its own, so that it works
 * without a change.
 */
export function analysisCommands(
  capabilities: Partial<Record<AnalysisCommandKind, boolean>>,
): EditorCommandDescriptor[] {
  return (Object.keys(descriptors) as AnalysisCommandKind[])
    .filter(kind => capabilities[kind])
    .map(kind => descriptors[kind]);
}
