import assert from 'node:assert/strict';
import { mock } from 'node:test';
import { createPinia, setActivePinia } from 'pinia';
import { BetType, DiceType, GamePhase, PlayerType, TurnPhase } from '../../src/game/farkle/types';
import { useDiceGameStore } from '../../src/stores/diceGame';
import { useStatDataActions } from '../../src/stores/statDataActions';
import { useStatDataStore } from '../../src/stores/statData';

type DiceGameStore = ReturnType<typeof useDiceGameStore>;
type Tick = (milliseconds: number) => Promise<void>;

function selectNpc(store: DiceGameStore): void {
  store.selectNpc({
    id: 'dice-isolation-test',
    name: '测试对手',
    favor: 0,
    trust: 0,
    socialStatus: '天才',
    gender: '未知',
  });
}

async function startGame(store: DiceGameStore): Promise<void> {
  selectNpc(store);
  store.setTargetTier(12000);
  await store.startGame();
  assert.equal(store.gamePhase, GamePhase.Playing);
  assert.equal(store.targetScore, 12000);
  assert.equal(store.player.diceType, DiceType.Normal);
  assert.equal(store.npc.diceType, DiceType.Normal);
}

async function withGame(execute: (store: DiceGameStore, tick: Tick) => Promise<void>): Promise<void> {
  setActivePinia(createPinia());
  const store = useDiceGameStore();
  const originalRandom = Math.random;
  // A fixed roll reproduces stale tasks; it is not a statistical fairness test.
  Math.random = () => 0;
  mock.timers.enable({ apis: ['setTimeout'] });
  const tick: Tick = async milliseconds => {
    mock.timers.tick(milliseconds);
    await Promise.resolve();
  };
  try {
    await startGame(store);
    await execute(store, tick);
  } finally {
    store.forceQuitGame();
    store.$dispose();
    mock.timers.reset();
    Math.random = originalRandom;
  }
}

function finishPlayerTurn(store: DiceGameStore): void {
  store.dice = [{ id: 1, value: 1, held: false, scoring: true, justRolled: false }];
  store.turnPhase = TurnPhase.Selecting;
  store.playerBank();
  assert.equal(store.currentTurn, PlayerType.NPC);
}

function snapshot(store: DiceGameStore): string {
  return JSON.stringify({
    phase: store.gamePhase,
    turn: store.currentTurn,
    turnNumber: store.turnNumber,
    turnPhase: store.turnPhase,
    turnScore: store.turnScore,
    available: store.availableDiceCount,
    player: store.player,
    npc: store.npc,
    dice: store.dice,
    log: store.gameLog,
    action: store.npcActionText,
    result: store.gameResult,
  });
}

async function drainTurn(tick: Tick): Promise<void> {
  for (let step = 0; step < 12; step++) await tick(800);
}

async function testOldPlayerAnimation(): Promise<void> {
  await withGame(async (store, tick) => {
    store.playerRoll();
    store.forceQuitGame();
    await startGame(store);
    const before = snapshot(store);
    await tick(600);
    assert.equal(snapshot(store), before, 'An old player animation modified the new game');
  });
}

async function testOldAnimationDuringNewRoll(): Promise<void> {
  await withGame(async (store, tick) => {
    store.playerRoll();
    await tick(300);
    store.forceQuitGame();
    await startGame(store);
    store.playerRoll();
    const before = snapshot(store);
    await tick(300);
    assert.equal(snapshot(store), before, 'An old callback completed the new roll too early');
    await tick(300);
    assert.equal(store.turnPhase, TurnPhase.Selecting);
  });
}

async function testQueuedNpc(): Promise<void> {
  await withGame(async (store, tick) => {
    finishPlayerTurn(store);
    store.forceQuitGame();
    await startGame(store);
    const before = snapshot(store);
    await drainTurn(tick);
    assert.equal(snapshot(store), before, 'A queued NPC turn modified the new game');
  });
}

async function testActiveNpc(): Promise<void> {
  for (const waits of [[800], [800, 800], [800, 800, 600], [800, 800, 600, 800]]) {
    await withGame(async (store, tick) => {
      finishPlayerTurn(store);
      for (const wait of waits) await tick(wait);
      store.forceQuitGame();
      await startGame(store);
      const before = snapshot(store);
      await drainTurn(tick);
      assert.equal(snapshot(store), before, `An old NPC resumed after ${waits.join(',')}`);
    });
  }
}

async function testOldNpcCannotJoinCurrentNpc(): Promise<void> {
  await withGame(async (store, tick) => {
    finishPlayerTurn(store);
    await tick(800);
    await tick(800);
    store.forceQuitGame();
    await startGame(store);
    finishPlayerTurn(store);
    await drainTurn(tick);
    assert.equal(store.npc.totalScore, 8000, 'Only one current NPC task may bank its six ones');
    assert.equal(store.gameLog.filter(entry => entry.action.includes('存入 8000 分')).length, 1);
    assert.equal(store.currentTurn, PlayerType.Human);
    assert.equal(store.turnNumber, 3);
    assert.equal(store.turnScore, 0);
  });
}

async function testClosedGame(): Promise<void> {
  await withGame(async (store, tick) => {
    finishPlayerTurn(store);
    await tick(800);
    store.closeGame();
    const before = snapshot(store);
    await drainTurn(tick);
    assert.equal(snapshot(store), before, 'A pending NPC task modified a closed game');
  });
}

async function testPendingStartCannotReopen(): Promise<void> {
  await withGame(async store => {
    store.forceQuitGame();
    selectNpc(store);
    const pending = store.startGame();
    store.forceQuitGame();
    await pending;
    assert.equal(store.gamePhase, GamePhase.Setup, 'An awaiting start reopened a quit game');
  });
}

async function testDuplicateStart(): Promise<void> {
  await withGame(async store => {
    store.forceQuitGame();
    selectNpc(store);
    store.setBets([{ type: BetType.Currency, amount: 10 }]);
    const actions = useStatDataActions();
    const original = actions.mutateStatData;
    let release!: () => void;
    const gate = new Promise<void>(resolve => {
      release = resolve;
    });
    let deductions = 0;
    actions.mutateStatData = async () => {
      deductions++;
      await gate;
      return { messageId: 0, data: useStatDataStore().data };
    };
    try {
      const first = store.startGame();
      const second = store.startGame();
      release();
      await Promise.all([first, second]);
      assert.equal(deductions, 1, 'Repeated start deducted the bet twice');
    } finally {
      actions.mutateStatData = original;
    }
  });
}

async function testStaleStartCannotUnlockNewStart(): Promise<void> {
  await withGame(async store => {
    store.forceQuitGame();
    selectNpc(store);
    store.setBets([{ type: BetType.Currency, amount: 10 }]);
    const actions = useStatDataActions();
    const original = actions.mutateStatData;
    const releases: Array<() => void> = [];
    actions.mutateStatData = async () => {
      await new Promise<void>(resolve => {
        releases.push(resolve);
      });
      return { messageId: 0, data: useStatDataStore().data };
    };
    try {
      const oldStart = store.startGame();
      store.forceQuitGame();
      selectNpc(store);
      store.setBets([{ type: BetType.Currency, amount: 10 }]);
      const currentStart = store.startGame();
      releases[0]();
      await oldStart;
      await store.startGame();
      assert.equal(releases.length, 2, 'An obsolete start unlocked a duplicate current start');
      releases[1]();
      await currentStart;
      assert.equal(store.gamePhase, GamePhase.Playing);
      assert.equal(store.gameLog.length, 1);
    } finally {
      for (const release of releases) release();
      actions.mutateStatData = original;
    }
  });
}

async function testOldNpcFarkleCannotSwitchNewTurn(): Promise<void> {
  await withGame(async (store, tick) => {
    finishPlayerTurn(store);
    const values = [2, 2, 3, 3, 4, 6];
    Math.random = () => ((values.shift() ?? 6) - 0.5) / 6;
    await tick(800);
    await tick(800);
    await tick(600);
    assert.equal(store.turnPhase, TurnPhase.Farkled);
    store.forceQuitGame();
    await startGame(store);
    const before = snapshot(store);
    await drainTurn(tick);
    assert.equal(snapshot(store), before, 'An old NPC Farkle callback switched the new turn');
  });
}

async function testPlayerCannotFinishNpcFarkle(): Promise<void> {
  await withGame(async (store, tick) => {
    finishPlayerTurn(store);
    const values = [2, 2, 3, 3, 4, 6];
    Math.random = () => ((values.shift() ?? 6) - 0.5) / 6;
    await tick(800);
    await tick(800);
    await tick(600);
    assert.equal(store.turnPhase, TurnPhase.Farkled);
    store.endFarkledTurn();
    assert.equal(store.currentTurn, PlayerType.NPC, 'A player action finished the NPC task');
    await tick(800);
    assert.equal(store.currentTurn, PlayerType.Human);
    assert.equal(store.turnNumber, 3);
  });
}

async function testNpcRerollFarkle(): Promise<void> {
  await withGame(async (store, tick) => {
    finishPlayerTurn(store);
    const values = [1, 2, 3, 4, 6, 2].map(face => (face - 0.5) / 6);
    values.push(0.99); // A legal 100-point selection, followed by a five-dice bust.
    values.push(...[2, 2, 3, 4, 6].map(face => (face - 0.5) / 6));
    Math.random = () => values.shift() ?? 0.99;
    await tick(800);
    await tick(800);
    await tick(600);
    assert.equal(store.turnScore, 100);
    await tick(800);
    await tick(800);
    assert.equal(store.dice.filter(d => !d.held).length, 5);
    await tick(600);
    assert.equal(store.turnPhase, TurnPhase.Farkled);
    assert.equal(store.turnScore, 0);
    assert.equal(store.npc.totalScore, 0);
    await tick(800);
    assert.equal(store.currentTurn, PlayerType.Human);
  });
}

async function testInactivePlayerActions(): Promise<void> {
  for (const action of ['roll', 'continue', 'bank', 'farkle'] as const) {
    await withGame(async store => {
      store.forceQuitGame();
      if (action === 'continue' || action === 'bank') {
        store.dice = [{ id: 1, value: 1, held: false, scoring: true, justRolled: false }];
        store.turnPhase = TurnPhase.Selecting;
      } else if (action === 'farkle') {
        store.turnPhase = TurnPhase.Farkled;
      }
      const before = snapshot(store);
      if (action === 'roll') store.playerRoll();
      if (action === 'continue') store.playerContinue();
      if (action === 'bank') store.playerBank();
      if (action === 'farkle') store.endFarkledTurn();
      assert.equal(snapshot(store), before, `A ${action} action modified an inactive game`);
    });
  }
}

async function testPlayerHotDiceStillContinue(): Promise<void> {
  await withGame(async (store, tick) => {
    store.playerRoll();
    await tick(600);
    store.playerContinue();
    assert.equal(store.turnScore, 8000);
    assert.equal(store.hotDiceCount, 1);
    assert.equal(store.turnPhase, TurnPhase.Animating);
    assert.equal(store.dice.length, 6);
    await tick(600);
    store.playerBank();
    assert.equal(store.player.totalScore, 16000);
    assert.equal(store.currentTurn, PlayerType.NPC);
  });
}

export const diceGameTurnIsolationTests = [
  ['farkle turn isolation old player animation', testOldPlayerAnimation],
  ['farkle turn isolation old callback during new roll', testOldAnimationDuringNewRoll],
  ['farkle turn isolation queued npc', testQueuedNpc],
  ['farkle turn isolation active npc at each await', testActiveNpc],
  ['farkle turn isolation old npc cannot join current npc', testOldNpcCannotJoinCurrentNpc],
  ['farkle turn isolation closed game', testClosedGame],
  ['farkle turn isolation pending start cannot reopen', testPendingStartCannotReopen],
  ['farkle turn isolation duplicate start', testDuplicateStart],
  ['farkle turn isolation stale start cannot unlock new start', testStaleStartCannotUnlockNewStart],
  ['farkle turn isolation old npc farkle cannot switch new turn', testOldNpcFarkleCannotSwitchNewTurn],
  ['farkle turn isolation player cannot finish npc farkle', testPlayerCannotFinishNpcFarkle],
  ['farkle turn isolation npc reroll farkle clears score', testNpcRerollFarkle],
  ['farkle turn isolation inactive player actions', testInactivePlayerActions],
  ['farkle turn isolation player hot dice still continue', testPlayerHotDiceStillContinue],
] as const;
