import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HumanAvatarAI } from './humanAvatarMemory';

class MemoryStorage implements Storage {
  private readonly values = new Map<string, string>();

  get length() {
    return this.values.size;
  }

  clear() {
    this.values.clear();
  }

  getItem(key: string) {
    return this.values.get(key) ?? null;
  }

  key(index: number) {
    return [...this.values.keys()][index] ?? null;
  }

  removeItem(key: string) {
    this.values.delete(key);
  }

  setItem(key: string, value: string) {
    this.values.set(key, value);
  }
}

test('persists memory separately for each user and avatar', () => {
  const storage = new MemoryStorage();
  const avatar = new HumanAvatarAI('CUP-001', 'Avatar 1', 'user-1', storage);
  const firstReply = avatar.respond('Mwen renmen mizik ak dans.');
  assert.ok(!firstReply.reply.includes('Mwen sonje sa:'));
  const secondReply = avatar.respond('Ou sonje mizik ak dans?');
  assert.ok(secondReply.reply.includes('Mwen sonje sa:'));

  const restored = new HumanAvatarAI('CUP-001', 'Avatar 1', 'user-1', storage);
  assert.equal(restored.state.episodicMemory.length, 4);
  assert.equal(new HumanAvatarAI('CUP-002', 'Avatar 2', 'user-1', storage).state.episodicMemory.length, 0);
  assert.equal(new HumanAvatarAI('CUP-001', 'Avatar 1', 'user-2', storage).state.episodicMemory.length, 0);
});

test('applies the 2% autonomy threshold and bounds saved memory', () => {
  const avatar = new HumanAvatarAI('CUP-001', 'Avatar 1', 'user-1', new MemoryStorage());

  assert.equal(avatar.autonomyTick(0.02).acted, false);
  assert.equal(avatar.autonomyTick(0.019).acted, true);

  for (let index = 0; index < 55; index += 1) {
    avatar.respond(`Mwen renmen mizik nimewo ${index}.`);
  }
  assert.equal(avatar.state.episodicMemory.length, 100);
  assert.ok(avatar.state.workingMemory.length <= 5);
});

test('clears only the selected avatar memory', () => {
  const storage = new MemoryStorage();
  const first = new HumanAvatarAI('CUP-001', 'Avatar 1', 'user-1', storage);
  const second = new HumanAvatarAI('CUP-002', 'Avatar 2', 'user-1', storage);
  first.respond('Sonje mwen renmen mizik.');
  second.respond('Sonje mwen renmen liv.');

  first.clearMemory();

  assert.equal(new HumanAvatarAI('CUP-001', 'Avatar 1', 'user-1', storage).state.episodicMemory.length, 0);
  assert.equal(new HumanAvatarAI('CUP-002', 'Avatar 2', 'user-1', storage).state.episodicMemory.length, 2);
});
