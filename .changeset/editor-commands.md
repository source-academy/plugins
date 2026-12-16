---
"@sourceacademy/common-editor-commands": patch
"@sourceacademy/runner-editor-commands": patch
"@sourceacademy/web-editor-commands": patch
---

New packages: editor commands, the keyboard shortcuts of the editor that depend on the language. An evaluator declares its commands and implements them as effects (move the cursor, select, highlight, open a page); the host binds the declared commands and applies the effects.
