import type {
  EditorCommandDescriptor,
  EditorCommandEffect,
  EditorCommandsMessage,
} from "@sourceacademy/common-editor-commands";
import type { IChannel, IConduit } from "@sourceacademy/conductor/conduit";
import { describe, expect, test } from "vitest";

import { BaseEditorCommandsRunnerPlugin } from "../runner/editor-commands/src";
import { EditorCommandsWebPlugin } from "../web/editor-commands/src";

class TestChannel<T> implements IChannel<T> {
  readonly name = "test";
  private readonly subscribers = new Set<(message: T) => void>();
  peer?: TestChannel<T>;

  send(message: T): void {
    this.peer?.emit(message);
  }
  subscribe(subscriber: (message: T) => void): void {
    this.subscribers.add(subscriber);
  }
  unsubscribe(subscriber: (message: T) => void): void {
    this.subscribers.delete(subscriber);
  }
  close(): void {
    this.subscribers.clear();
  }
  private emit(message: T): void {
    for (const subscriber of this.subscribers) subscriber(message);
  }
  get subscriberCount(): number {
    return this.subscribers.size;
  }
}

function channelPair(): [TestChannel<EditorCommandsMessage>, TestChannel<EditorCommandsMessage>] {
  const runner = new TestChannel<EditorCommandsMessage>();
  const web = new TestChannel<EditorCommandsMessage>();
  runner.peer = web;
  web.peer = runner;
  return [runner, web];
}

const conduit = {} as IConduit;
const shout: EditorCommandDescriptor = {
  id: "shout",
  title: "Shout",
  description: "Select the first line.",
  keys: ["Mod-Shift-U"],
};

class TestRunner extends BaseEditorCommandsRunnerPlugin {
  runs: string[] = [];
  // A field of the subclass, as a language's runner would have it.
  private readonly offered: EditorCommandDescriptor[];
  private readonly effects: (id: string) => EditorCommandEffect[] | Promise<EditorCommandEffect[]>;

  constructor(
    channel: IChannel<unknown>,
    offered: EditorCommandDescriptor[],
    effects: (id: string) => EditorCommandEffect[] | Promise<EditorCommandEffect[]>,
  ) {
    super(conduit, [channel]);
    this.offered = offered;
    this.effects = effects;
  }

  get commands(): EditorCommandDescriptor[] {
    return this.offered;
  }

  run(commandId: string) {
    this.runs.push(commandId);
    return this.effects(commandId);
  }
}

class TestWeb extends EditorCommandsWebPlugin {
  announced: EditorCommandDescriptor[][] = [];
  override onCommands(commands: EditorCommandDescriptor[]): void {
    this.announced.push(commands);
  }
}

const cursor = { line: 2, character: 4 };
const flush = () => new Promise(resolve => setTimeout(resolve, 0));

describe("editor commands", () => {
  test("the host learns the commands, whichever plugin attaches first", async () => {
    const [runnerEnd, webEnd] = channelPair();
    const web = new TestWeb(conduit, [webEnd]);
    expect(web.commands).toBeUndefined();
    new TestRunner(runnerEnd, [shout], () => []);
    await flush();
    expect(web.commands).toEqual([shout]);

    const [runnerEnd2, webEnd2] = channelPair();
    new TestRunner(runnerEnd2, [shout], () => []);
    const web2 = new TestWeb(conduit, [webEnd2]);
    await flush();
    expect(web2.commands).toEqual([shout]);
    // Told when the runner declares, and again when it answers the host's hello.
    expect(web2.announced.length).toBeGreaterThan(0);
    expect(web2.announced.every(commands => commands.length === 1)).toBe(true);
  });

  test("an evaluator without the runner plugin offers nothing", () => {
    const [, webEnd] = channelPair();
    expect(new TestWeb(conduit, [webEnd]).commands).toBeUndefined();
  });

  test("a command runs, and its effects come back in order", async () => {
    const [runnerEnd, webEnd] = channelPair();
    const web = new TestWeb(conduit, [webEnd]);
    const effects: EditorCommandEffect[] = [
      { type: "moveCursor", position: { line: 0, character: 0 } },
      { type: "openUrl", url: "https://example.org/" },
    ];
    const runner = new TestRunner(runnerEnd, [shout], () => Promise.resolve(effects));
    await expect(web.run("shout", "code", cursor)).resolves.toEqual(effects);
    expect(runner.runs).toEqual(["shout"]);
  });

  test("the effects to open the documentation, and a command that declares it, arrive as they were sent", async () => {
    const [runnerEnd, webEnd] = channelPair();
    const web = new TestWeb(conduit, [webEnd]);
    const bring: EditorCommandDescriptor = { ...shout, id: "bring", opensDocumentation: true };
    const effects: EditorCommandEffect[] = [
      { type: "openDocumentation", name: "display" },
      { type: "openDocumentation" },
    ];
    new TestRunner(runnerEnd, [bring], () => effects);
    await flush();
    expect(web.commands).toEqual([bring]);
    await expect(web.run("bring", "code", cursor)).resolves.toEqual(effects);
  });

  test("the runner is given the code, the cursor and the selection", async () => {
    const [runnerEnd, webEnd] = channelPair();
    const web = new TestWeb(conduit, [webEnd]);
    const seen: unknown[] = [];
    class Spy extends TestRunner {
      override run(commandId: string, context: Parameters<TestRunner["run"]>[1]) {
        seen.push(context);
        return super.run(commandId);
      }
    }
    new Spy(runnerEnd, [shout], () => []);
    const selection = { start: cursor, end: { line: 2, character: 8 } };
    await web.run("shout", "let x;", cursor, selection);
    await web.run("shout", "let x;", cursor);
    expect(seen).toEqual([
      { code: "let x;", cursor, selection },
      { code: "let x;", cursor, selection: null },
    ]);
  });

  test("a command that is not offered is refused, and the runner is not asked", async () => {
    const [runnerEnd, webEnd] = channelPair();
    const web = new TestWeb(conduit, [webEnd]);
    const runner = new TestRunner(runnerEnd, [shout], () => []);
    await expect(web.run("whisper", "code", cursor)).rejects.toThrow(
      'The command "whisper" is not offered.',
    );
    expect(runner.runs).toEqual([]);
  });

  test("a command that fails rejects with its message", async () => {
    const [runnerEnd, webEnd] = channelPair();
    const web = new TestWeb(conduit, [webEnd]);
    new TestRunner(runnerEnd, [shout], () => {
      throw new Error("does not parse");
    });
    await expect(web.run("shout", "code", cursor)).rejects.toThrow("does not parse");
  });

  test("answers go to the request that they answer, and the host stops listening", async () => {
    const [runnerEnd, webEnd] = channelPair();
    const web = new TestWeb(conduit, [webEnd]);
    const subscribed = webEnd.subscriberCount;
    const release: Record<string, (effects: EditorCommandEffect[]) => void> = {};
    new TestRunner(
      runnerEnd,
      [shout, { ...shout, id: "other" }],
      id => new Promise(resolve => (release[id] = resolve)),
    );
    const first = web.run("shout", "code", cursor);
    const second = web.run("other", "code", cursor);
    await flush();
    release.other([{ type: "openUrl", url: "second" }]);
    release.shout([{ type: "openUrl", url: "first" }]);
    expect(await first).toEqual([{ type: "openUrl", url: "first" }]);
    expect(await second).toEqual([{ type: "openUrl", url: "second" }]);
    expect(webEnd.subscriberCount).toBe(subscribed);
  });

  test("a command with a key that is not valid is left out", async () => {
    const [runnerEnd, webEnd] = channelPair();
    const web = new TestWeb(conduit, [webEnd]);
    new TestRunner(runnerEnd, [shout, { ...shout, id: "bad", keys: ["U"] }], () => []);
    await flush();
    expect(web.commands).toEqual([shout]);
  });

  test("a declaration without a list of commands is ignored", async () => {
    const [runnerEnd, webEnd] = channelPair();
    const web = new TestWeb(conduit, [webEnd]);
    runnerEnd.send({ type: "commands", version: 1, commands: undefined as never });
    await flush();
    expect(web.commands).toBeUndefined();
  });

  test("commands of another version of the protocol are ignored", () => {
    const [runnerEnd, webEnd] = channelPair();
    const web = new TestWeb(conduit, [webEnd]);
    runnerEnd.send({ type: "commands", version: 999, commands: [shout] });
    expect(web.commands).toBeUndefined();
    expect(web.announced).toEqual([]);
  });
});
