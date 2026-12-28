/**
 * CseSnapshotAdapter — translates language-agnostic CseSnapshot (from the Conductor __cse
 * channel) into the fake js-slang-compatible objects that Layout.setContext() consumes.
 *
 * Key insight: js-slang's type guards use duck-typing (typeof, instanceof checks, field
 * presence). By constructing objects that pass those guards, we can reuse the entire Source
 * CSE Machine visualization for any language that sends CseSnapshot.
 *
 * Closures: isClosure() accepts any function with the six 'closureFields'. We create a real
 * JS function and attach those fields — no prototype surgery needed.
 * Primitives: actual JS number/string/boolean — pass typeof checks naturally.
 * Arrays: real JS arrays with .id and .environment own properties — pass isDataArray() check.
 */
import type {
  CseSerializedEnvFrame,
  CseSerializedValue,
  CseSnapshot,
} from "@sourceacademy/common-cse-machine";
import { InstrType } from "./CseInstructions";
import { Config } from "./CseMachineConfig";
import type { Control, Stash } from "./CseRenderTypes";
import { type Environment, EnvTree, Heap } from "./CseRenderTypes";

// Counter for a unique id per fake closure: Layout.values memoizes FnValues by closure.id, so two closures with the
// same id would share one circle.
let _closureSeq = 0;

// Minimal stub AST node — getParamsText/getBodyText read .functionName, .bodySource and
// data.toString() from the fake function, not from this node, so a stub is sufficient.
const STUB_BODY = { type: "BlockStatement", body: [] };

function makeStubNode(paramNames: string[]) {
  return {
    type: "ArrowFunctionExpression",
    params: paramNames.map(p => ({ type: "Identifier", name: p })),
    body: STUB_BODY,
    loc: undefined,
  };
}

function toJsValue(
  v: CseSerializedValue,
  envMap: Map<string, Environment>,
  closureCache: Map<string, unknown>,
  listCache: Map<string | number, unknown>,
): unknown {
  const label = v.label.toLowerCase();

  if (label === "int" || label === "number") {
    // `Number` rather than `parseFloat`, with no NaN fallback: `NaN` and `Infinity` are real Source values a student can
    // see bound in a frame. `parseFloat('NaN')` is NaN, and `parseFloat` stops at the first non-numeric character.
    // Guarding on the exact spellings keeps the fallback for a displayValue that is genuinely unparseable, instead of
    // rendering it as a number.
    if (v.displayValue === "NaN") {
      return NaN;
    }
    if (v.displayValue === "Infinity") {
      return Infinity;
    }
    if (v.displayValue === "-Infinity") {
      return -Infinity;
    }
    const n = Number(v.displayValue);
    return Number.isNaN(n) ? 0 : n;
  }
  if (label === "float" || label === "complex") {
    // A source object, so PrimitiveValue uses toReplString() instead of String(value): that keeps the ".0" of a float
    // and does not wrap a complex in quotes.
    return { toReplString: () => v.displayValue };
  }
  if (label === "bool" || label === "boolean") {
    return v.displayValue === "True" || v.displayValue === "true";
  }
  if (label === "str" || label === "string") {
    return v.displayValue.replace(/^["']|["']$/g, "");
  }
  if (label === "empty_list") {
    // Source's empty list. A real `null` is what the renderer wants here: it drives the
    // ArrayNullUnit visual and the box-and-pointer diagram's terminator. Kept separate from the
    // Python labels below, which deliberately avoid exactly that visual.
    return null;
  }
  if (label === "nonetype" || label === "none" || label === "null") {
    // A source object, so PrimitiveValue/Text use toReplString() instead of String(value) or the empty-list ArrayNullUnit
    // visual, which render JS `null` as "null" rather than Python's `None`. In a list's box it is drawn like the empty
    // list, as a slash (`isNone`; see isSnapshotNone).
    return { toReplString: () => v.displayValue, isNone: true };
  }
  if (label === "undefined") {
    return undefined;
  }
  if (label === "unassigned") {
    // A symbol, so Frame.tsx detects it via isUnassigned() and renders the binding as empty (no
    // value shown). Not js-slang's uninitialized-const sentinel (`Symbol('const declaration')`),
    // which Frame.tsx also takes to mark a constant, drawn with `:=`: a binding is constant only if
    // the snapshot says so (`isConst`), and Python's (e.g. a local not yet assigned) never are.
    return Symbol("unassigned");
  }

  if (label === "array") {
    const meta = v.metadata as any;
    const arrayId: string | undefined = meta?.id;
    const envId: string | null = meta?.envId ?? null;
    const elements: CseSerializedValue[] = meta?.elements ?? [];

    if (arrayId && listCache.has(arrayId)) {
      return listCache.get(arrayId);
    }

    const builtins = new Map<unknown, unknown>();
    const arr: any = elements.map((el: CseSerializedValue) =>
      inList(
        toJsValue(el, envMap, closureCache, listCache),
        envId ? envMap.get(envId) : null,
        builtins,
      ),
    );
    arr.forEach(addClosureToHeap);
    Object.defineProperties(arr, {
      id: { value: arrayId ?? `arr_${Math.random()}`, writable: true },
      environment: { value: envId ? (envMap.get(envId) ?? null) : null, writable: true },
    });
    // The evaluator's name for the object, which the hover and the arrows from the plugin find it by
    // (as for a `list`, below).
    if (v.objectId !== undefined) {
      arr.objectId = v.objectId;
    }

    if (arrayId) {
      listCache.set(arrayId, arr);
    }

    if ((arr as any).environment) {
      (arr as any).environment.heap.add(arr);
    }

    return arr;
  }

  if (label === "list") {
    const meta = v.metadata as any;
    const listId: number = meta?.id ?? 0;
    const envId: string = meta?.envId ?? "";
    const elements: CseSerializedValue[] = meta?.elements ?? [];

    // Same Python list object (same stable id) must map to the same JS array so
    // Layout.values memoization produces one DataArray box, not one per binding.
    if (listCache.has(listId)) {
      return listCache.get(listId);
    }

    // isDataArray() checks Array.isArray plus own 'id' and 'environment'. The array is cached before its elements are
    // converted, so a list that contains itself (`xs[0] = xs`, which py-slang sends as a back reference: the same id,
    // no elements) has itself as that element.
    const arr: any = [];
    arr.id = `list_${listId}`;
    arr.environment = envMap.get(envId) ?? null;
    if (v.objectId !== undefined) {
      arr.objectId = v.objectId;
    }
    listCache.set(listId, arr);
    const builtins = new Map<unknown, unknown>();
    for (const el of elements) {
      const element = inList(
        toJsValue(el, envMap, closureCache, listCache),
        arr.environment,
        builtins,
      );
      arr.push(element);
      addClosureToHeap(element);
    }
    return arr;
  }

  if (/closure|function|lambda|method/.test(label)) {
    const meta = v.metadata as any;
    const closureFrameId: string | undefined = meta?.closureFrameId;

    if (meta?.builtin === true || !closureFrameId) {
      // Built-ins (e.g. Python's `abs`, `print`) have no defining frame, and py-slang sends no closureFrameId for them.
      // The string fallback below would make StashItemComponent wrap the bare name in quotes, as if it were a Python
      // string. Render a plain JS function instead: isBuiltInFn() (no 'environment' own property, not a duck-typed
      // closure) picks it up, and its toString() supplies the unquoted display text.
      const cacheKey = `builtin@${v.displayValue}`;
      if (closureCache.has(cacheKey)) {
        return closureCache.get(cacheKey);
      }
      const builtinFn: any = function PyBuiltinFunction() {};
      builtinFn.toString = () => v.displayValue;
      builtinFn.isPyBuiltin = true; // drawn as `GlobalFnValue` with a `<built-in>` tooltip
      closureCache.set(cacheKey, builtinFn);
      return builtinFn;
    }

    const closureEnvId: string = closureFrameId;
    const params: string[] = meta?.params ?? [];
    const funcName: string = meta?.funcName ?? v.displayValue.split("(")[0] ?? "fn";

    // Cache named functions only: same name + defining env + params uniquely identifies a named
    // closure. Anonymous lambdas cannot be distinguished by metadata alone — two lambdas with the
    // same params in the same scope would alias, producing incorrect shared JS objects.
    // A closure the evaluator names (`objectId`) is identified by that, lambdas included.
    const isNamed = funcName !== "lambda" && funcName !== "anonymous";
    const cacheKey =
      v.objectId !== undefined
        ? `object@${v.objectId}`
        : isNamed
          ? // The body too, if sent: a function redefined under the same name (after `g = f`) is
            // another function, with its own body.
            `${funcName}@${closureEnvId}@${params.join(",")}@${typeof meta?.body === "string" ? meta.body : ""}`
          : null;
    if (cacheKey && closureCache.has(cacheKey)) {
      return closureCache.get(cacheKey);
    }

    const fakeFn: any = function SnapshotClosure() {};
    fakeFn.id = `snap_${++_closureSeq}_${closureEnvId}`;
    fakeFn.environment = envMap.get(closureEnvId) ?? null;
    fakeFn.functionName = `(${params.join(", ")}) => {}`;
    // For getBodyText, if the evaluator sends the body's source (py-slang's `metadata.body`).
    if (typeof meta?.body === "string") {
      fakeFn.bodySource = meta.body;
    }
    // For getScopeNamesTexts, if the evaluator sends the local and global names (py-slang's `metadata.locals` and
    // `metadata.globals`), for getScopeNamesTexts.
    if (Array.isArray(meta?.locals) && Array.isArray(meta?.globals)) {
      fakeFn.localNames = meta.locals;
      fakeFn.globalNames = meta.globals;
    }
    fakeFn.predefined = false;
    fakeFn.node = makeStubNode(params);
    fakeFn.originalNode = fakeFn.node;
    fakeFn.toString = () => `function ${funcName}(${params.join(", ")}) { [Python] }`;
    if (v.objectId !== undefined) {
      fakeFn.objectId = v.objectId;
    }
    if (cacheKey) {
      closureCache.set(cacheKey, fakeFn);
    }
    return fakeFn;
  }

  return v.displayValue;
}

/**
 * A built-in function that sits in a list (e.g. the thunk of `stream(1)`, which py-slang sends
 * without a defining frame) as a function of that list's frame. The diagram draws a built-in only
 * beside a binding of the global frame; a function with an `environment` is drawn beside its
 * frame, like the functions that `stream` returns in Source (`isStreamFn`), but `floating`: there is
 * no arrow to the frame, as a built-in has no defining frame. It is a copy, as the built-in is shared
 * by the lists that hold it, with an `id` so that it is live while its list is. `builtins` holds the
 * copies of one list, so that a built-in that occurs twice in it is one function object.
 */
function inList(element: unknown, environment: unknown, builtins: Map<unknown, unknown>): unknown {
  if (typeof element !== "function" || !environment || "environment" in element) {
    return element;
  }
  const existing = builtins.get(element);
  if (existing) {
    return existing;
  }
  const fn: any = function PyBuiltinFunction() {};
  fn.toString = () => element.toString();
  fn.id = `builtin_${++_closureSeq}`;
  fn.environment = environment;
  fn.floating = true;
  builtins.set(element, fn);
  return fn;
}

/**
 * Puts a closure that sits in a list or array into the heap of the frame it was made in, like a
 * closure that is bound to a name in another frame (see pass 3b of buildFakeEnvTreeFromSnapshot).
 * If nothing in that frame refers to it, getUnreferencedObjects() makes a dummy binding for it
 * there, which places it beside its frame. Without one, nothing is its main reference (a
 * reference from its own frame), so it would stay at the origin of the drawing.
 */
function addClosureToHeap(element: unknown): void {
  const environment = typeof element === "function" ? (element as any).environment : undefined;
  environment?.heap?.add(element);
}

/**
 * Puts a list, and every list nested in it, into its own environment's heap. A nested list may
 * belong to another environment than the list holding it (e.g. `[f()]`, where `f` returns a
 * list), and is laid out from its own environment. `seen` guards against lists that contain
 * themselves.
 */
function addListToHeaps(value: unknown, seen: Set<unknown>): void {
  if (!Array.isArray(value) || seen.has(value)) {
    return;
  }
  seen.add(value);
  const environment = (value as any).environment;
  if (environment) {
    environment.heap.add(value);
  }
  for (const element of value) {
    addListToHeaps(element, seen);
  }
}

/** A duck-typed stack that satisfies the IStack interface used by ControlStack/StashStack. */
function makeFakeStack<T>(items: T[]) {
  const storage = [...items];
  const stack = {
    push: (...newItems: T[]) => {
      storage.push(...newItems);
    },
    pop: () => storage.pop(),
    peek: () => (storage.length > 0 ? storage[storage.length - 1] : undefined),
    size: () => storage.length,
    isEmpty: () => storage.length === 0,
    getStack: () => [...storage],
    some: (pred: (v: T) => boolean) => storage.some(pred),
    setTo: (other: any) => {
      storage.length = 0;
      storage.push(...other.getStack());
    },
    canAvoidEnvInstr: () => true,
    copy: () => makeFakeStack([...storage]),
  };
  return stack;
}

export type SnapshotAdapterResult = {
  envTree: EnvTree;
  fakeControl: Control;
  fakeStash: Stash;
};

export function buildFakeEnvTreeFromSnapshot(snapshot: CseSnapshot): SnapshotAdapterResult {
  // py-slang has three top-level envs: global (tail=null), prelude (tail=null, built-ins) and programEnvironment
  // (tail=prelude). The prelude frame is hidden, as Source's CSE Machine hides it (removePreludeEnv): it is noisy, full of
  // built-in functions. Any child of the prelude is reparented to global.
  const rawFrames = snapshot.environments;
  const globalFrame = rawFrames.find(
    (f: CseSerializedEnvFrame) => f.name === "global" && f.parentId === null,
  );
  const preludeFrame = rawFrames.find(
    (f: CseSerializedEnvFrame) => f.name === "prelude" && f.parentId === null,
  );
  const frames = (() => {
    if (!globalFrame) {
      return rawFrames;
    }
    if (!preludeFrame) {
      // No prelude env was serialized (ch1: the preludes are empty strings, so none is pushed onto the call stack).
      // Any other top-level frame (parentId=null because its tail was undefined) is reparented to global, or
      // EnvTree.insert would silently drop it.
      return rawFrames.map((f: CseSerializedEnvFrame) =>
        f !== globalFrame && f.parentId === null ? { ...f, parentId: globalFrame.id } : f,
      );
    }
    return rawFrames
      .filter((f: CseSerializedEnvFrame) => f !== preludeFrame)
      .map((f: CseSerializedEnvFrame) =>
        f.parentId === preludeFrame.id ? { ...f, parentId: globalFrame.id } : f,
      );
  })();

  // One cache per snapshot render: the same closure or list maps to the same JS object, so Layout.values memoization
  // (keyed by object identity) draws one canvas box.
  const closureCache = new Map<string, unknown>();
  const listCache = new Map<string | number, unknown>();

  // ── Pass 1: create bare Environment objects ─────────────────────────────
  const envMap = new Map<string, Environment>();
  for (const f of frames) {
    // Frame.tsx reads entries[0][0] for the 'global' env without guarding against empty heads, so pre-populate the
    // sentinel Source uses. It stands in for "the builtins live somewhere you cannot see", which is true for py-slang
    // (builtins in nativeStorage, genuinely empty global frame) but not for js-slang, whose global frame arrives full
    // and would get a spurious extra row above the real bindings.
    const needsGlobalSentinel = f.name === "global" && f.bindings.length === 0;
    const head: Record<string, unknown> = needsGlobalSentinel
      ? { [Config.GlobalFrameDefaultText]: Symbol() }
      : {};
    const env = {
      id: f.id,
      name: f.name,
      head,
      tail: null as Environment | null,
      heap: new Heap(),
      globalNames: f.globalNames,
      label: f.label,
    } as unknown as Environment;
    envMap.set(f.id, env);
  }

  // ── Pass 2: wire tail (parent) links ────────────────────────────────────
  for (const f of frames) {
    if (f.parentId) {
      const parent = envMap.get(f.parentId);
      if (parent) {
        (envMap.get(f.id) as any).tail = parent;
      }
    }
  }

  // ── Pass 3-: reserve each binding's place, in the evaluator's order ─────
  // The two passes below add non-closure and closure values separately, which would draw every
  // function binding under all the others. A property keeps its place when it is redefined, so
  // reserving the places first keeps the frame's rows in the order the evaluator listed them
  // (a frame then only grows downwards). Places no pass fills are removed again after pass 3b.
  const reserved = Symbol("reserved");
  for (const f of frames) {
    const env = envMap.get(f.id)!;
    for (const b of f.bindings) {
      Object.defineProperty(env.head, b.name, {
        value: reserved,
        writable: true,
        enumerable: true,
        configurable: true,
      });
    }
  }

  // ── Pass 3a: populate non-closure values ────────────────────────────────
  // First, so envMap is complete when closures look up their environments. Object.defineProperty keeps const
  // (writable:false) apart from let (writable:true), so Frame.tsx renders := vs : correctly.
  for (const f of frames) {
    const env = envMap.get(f.id)!;
    for (const b of f.bindings) {
      if (!/closure|function|lambda|method/i.test(b.value.label)) {
        Object.defineProperty(env.head, b.name, {
          value: toJsValue(b.value, envMap, closureCache, listCache),
          writable: !b.isConst,
          enumerable: true,
          configurable: true,
        });
      }
    }
  }

  // ── Pass 3b: populate closure values ────────────────────────────────────
  for (const f of frames) {
    const env = envMap.get(f.id)!;
    for (const b of f.bindings) {
      if (/closure|function|lambda|method/i.test(b.value.label)) {
        const val = toJsValue(b.value, envMap, closureCache, listCache);
        Object.defineProperty(env.head, b.name, {
          value: val,
          writable: !b.isConst,
          enumerable: true,
          configurable: true,
        });
        // A closure bound in a frame other than the one it was defined in (e.g. a lambda returned from a function) goes
        // into the defining frame's heap. getUnreferencedObjects() then makes a dummy binding in that dead frame, which
        // makes isMainReference() true and puts the FnValue circle beside the dead frame instead of at (0,0).
        const definingEnv = (val as any)?.environment;
        if (definingEnv && definingEnv !== env) {
          definingEnv.heap.add(val);
        }
      }
    }
  }

  for (const f of frames) {
    const head = envMap.get(f.id)!.head as Record<string, unknown>;
    for (const b of f.bindings) {
      if (head[b.name] === reserved) {
        delete head[b.name];
      }
    }
  }

  // ── Pass 3c: populate anonymous heap objects ─────────────────────────────
  // Closures in heapObjects are bound to no name: the Closure constructor placed them directly in the frame's heap (e.g.
  // a lambda returned from a function before assignment). In env.heap, getUnreferencedObjects() finds them and draws
  // the dangling arrow seen in dead frames for short-lived closures.
  for (const f of frames) {
    const env = envMap.get(f.id)!;
    for (const sv of f.heapObjects ?? []) {
      const val = toJsValue(sv, envMap, closureCache, listCache);
      if (val != null) {
        env.heap.add(val as any);
      }
    }
  }

  // ── Pass 4: build EnvTree using the actual EnvTree class ────────────────
  // EnvTree.insert() keys on object identity and needs parents inserted before children.
  const envTree = new EnvTree();
  const rootFrames = frames.filter((f: CseSerializedEnvFrame) => !f.parentId);
  for (const f of rootFrames) {
    envTree.insert(envMap.get(f.id)!);
  }

  // A progress-based loop, so that arbitrarily deep chains (child serialized before parent) are handled.
  const inserted = new Set(rootFrames.map((f: CseSerializedEnvFrame) => f.id));
  let pending = frames.filter((f: CseSerializedEnvFrame) => !!f.parentId);
  let progress = true;
  while (pending.length > 0 && progress) {
    progress = false;
    const next: CseSerializedEnvFrame[] = [];
    for (const frame of pending) {
      if (frame.parentId && inserted.has(frame.parentId)) {
        envTree.insert(envMap.get(frame.id)!);
        inserted.add(frame.id);
        progress = true;
      } else {
        next.push(frame);
      }
    }
    pending = next;
  }

  // ── Build fake Control (top-first in snapshot → reverse for stack order) ─
  const controlItems = [...snapshot.control].reverse().map(instr => {
    const meta = instr.metadata as any;

    // ENVIRONMENT instructions: a fake EnvInstr, so the renderer draws an arrow from the control item to the frame it
    // restores. py-slang uses metadata.envId; js-slang sends displayText='ENVIRONMENT' + envId.
    if (
      (instr.displayText.toLowerCase() === "environment" ||
        meta?.instrType === "env" ||
        meta?.instrType === "ENVIRONMENT") &&
      meta?.envId
    ) {
      const targetEnv = envMap.get(meta.envId as string);
      if (targetEnv) {
        return { instrType: InstrType.ENVIRONMENT, env: targetEnv, srcNode: { loc: undefined } };
      }
    }

    const loc =
      meta?.startLine !== undefined
        ? {
            start: { line: meta.startLine as number },
            end: { line: (meta.endLine ?? meta.startLine) as number },
          }
        : undefined;

    // ── Animation-aware reconstruction (js-slang conductor mode) ─────────────
    // js-slang embeds instrType / nodeType in metadata, so the animation system can dispatch on the real type.

    if (meta?.instrType !== undefined) {
      // No `type` field: isInstr() detects these via instrType, and getControlItemComponent dispatches on instrType
      // (reads symbol / numOfArgs / arity, forwarded here).
      return {
        instrType: meta.instrType as InstrType,
        symbol: meta.symbol as string | undefined,
        numOfArgs: meta.numOfArgs as number | undefined,
        arity: meta.arity as number | undefined,
        srcNode: { loc },
      };
    }

    if (meta?.nodeType) {
      // Keep type:'Identifier' so getControlItemComponent uses astToString(node), which returns node.name, the display
      // text. The real AST type goes in __snapAnimType for CseMachineAnimation.handleNode to dispatch on.
      const nodeType = meta.nodeType as string;
      const bodyLength: number = (meta.bodyLength as number | undefined) ?? 0;
      const bodyNodeTypes: (string | undefined)[] =
        (meta.bodyNodeTypes as (string | undefined)[] | undefined) ?? [];

      // A body array for block-like nodes, so handleNode can check body.length; with one element, the stub's type drives
      // the recursive handleNode call. ExpressionStatement delegates to .expression, so it gets a BinaryExpression stub,
      // which lands in the ControlExpansionAnimation case.
      const body = Array.from({ length: bodyLength }, (_, i) => {
        const t = bodyNodeTypes[i] ?? "VariableDeclaration";
        if (t === "ExpressionStatement") {
          return { type: t, expression: { type: "BinaryExpression" } };
        }
        return { type: t };
      });

      return {
        type: "Identifier" as const,
        name: instr.displayText,
        loc,
        __snapAnimType: nodeType,
        __snapBody: body,
        // Marks an expression statement so getControlItemComponent colours it distinctly; otherwise it looks like a bare
        // sub-expression until the "pop" that discards its value.
        __snapTag: instr.tag,
      } as any;
    }

    // ── Fallback (py-slang or untyped items) ──────────────────────────────────
    // isNode() accepts any object with a .type field; the animation system treats this as a generic identifier lookup
    // (Layout's try/catch absorbs any animation failure).
    return { type: "Identifier" as const, name: instr.displayText, loc, __snapTag: instr.tag };
  });

  // py-slang emits real ENVIRONMENT instructions (pointing to the caller's env) for every call; collectRootEnvIds Root 3
  // picks them up, which keeps all call-stack frames alive.
  const fakeControl = makeFakeStack(controlItems);

  // ── Build fake Stash ─────────────────────────────────────────────────────
  // The evaluator serializes the stash newest-first, so reverse it back to the real Stash.getStack() order (index 0 =
  // bottom/oldest). Otherwise the stash displays backwards and the animation picks the wrong item as the "closure".
  const stashSv = [...snapshot.stash].reverse();
  const stashItems = stashSv.map(sv => toJsValue(sv, envMap, closureCache, listCache));

  // Stash closures and lists not yet assigned to a name still need to appear in their env's heap (a closure's defining
  // env; a list's, from its metadata.envId), so that getUnreferencedObjects() draws them as an unbound arrow in that
  // frame, as the non-conductor CSE machine does at the step before `assign foo` runs. A list that only the stash holds
  // (e.g. the e-stepper's `length(llist(1, 2, 3))`, before the call binds it) is otherwise not drawn.
  for (let i = 0; i < stashSv.length; i++) {
    const sv = stashSv[i];
    const label = sv.label.toLowerCase();
    const isStashClosure =
      /closure|function|lambda|method/.test(label) && (sv.metadata as any)?.closureFrameId;
    const isStashList = label === "list" || label === "array";
    if (isStashClosure) {
      const val = stashItems[i];
      const definingEnv = (val as any)?.environment;
      if (definingEnv) {
        definingEnv.heap.add(val);
      }
    } else if (isStashList) {
      addListToHeaps(stashItems[i], new Set());
    }
  }

  const fakeStash = makeFakeStack(stashItems);

  return { envTree, fakeControl, fakeStash };
}
