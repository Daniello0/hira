import { MessageRole } from '@hira/contracts';
import { describe, expect, it } from 'vitest';
import { ChatService } from './chat.service';
import { InvalidCursorError } from './chat.errors';
import { MemoryChatStore } from './memory-chat.store';
import type { Caller } from './resolve-actor';

const USER: Caller = { kind: 'user', userId: 'user-1' };

describe('chat pages', () => {
  it('does not repeat chats when the boundary chat is updated', async () => {
    const store = new MemoryChatStore();
    const service = new ChatService(store);
    const created = [
      await service.create(USER),
      await service.create(USER),
      await service.create(USER),
    ];
    const first = await service.list(USER, undefined, 2);
    expect(first.items.map((chat) => chat.id)).toEqual([created[2]?.id, created[1]?.id]);
    await store.insertMessage({
      chatId: created[1]?.id ?? '',
      role: MessageRole.User,
      content: 'bump',
    });
    const second = await service.list(USER, first.nextCursor ?? undefined, 2);
    expect(second.items.map((chat) => chat.id)).toEqual([created[0]?.id]);
  });

  it('finds chats by a part of the title, in any case', async () => {
    const store = new MemoryChatStore();
    const service = new ChatService(store);
    const python = await service.create(USER);
    const qa = await service.create(USER);
    await store.updateChat(python.id, { userId: 'user-1' }, { title: 'Python jobs' });
    await store.updateChat(qa.id, { userId: 'user-1' }, { title: 'QA roles' });
    const found = await service.list(USER, undefined, 10, 'PYTH');
    expect(found.items.map((chat) => chat.id)).toEqual([python.id]);
  });

  it('does not find a chat of another user, and an empty query lists everything', async () => {
    const store = new MemoryChatStore();
    const service = new ChatService(store);
    const other: Caller = { kind: 'user', userId: 'user-2' };
    const mine = await service.create(USER);
    const theirs = await service.create(other);
    await store.updateChat(mine.id, { userId: 'user-1' }, { title: 'Python jobs' });
    await store.updateChat(theirs.id, { userId: 'user-2' }, { title: 'Python secret' });
    const found = await service.list(USER, undefined, 10, 'python');
    expect(found.items.map((chat) => chat.id)).toEqual([mine.id]);
    expect((await service.list(USER, undefined, 10, '   ')).items).toHaveLength(1);
  });

  it('rejects a cursor that is not a page position', async () => {
    const service = new ChatService(new MemoryChatStore());
    await service.create(USER);
    await expect(service.list(USER, 'not-a-cursor', 2)).rejects.toBeInstanceOf(InvalidCursorError);
  });
});

describe('message delete and revert', () => {
  async function dialogue() {
    const store = new MemoryChatStore();
    const service = new ChatService(store);
    const chat = await service.create(USER);
    const say = (role: MessageRole, content: string) => store.insertMessage({ chatId: chat.id, role, content });
    const ids = [
      (await say(MessageRole.User, 'hi')).id,
      (await say(MessageRole.Assistant, 'hello')).id,
      (await say(MessageRole.User, 'find python')).id,
      (await say(MessageRole.Assistant, 'here')).id,
    ];
    await store.setSummary(chat.id, 'talked about python');
    return { store, service, chatId: chat.id, ids };
  }

  it('deletes one message and drops the summary that may retell it', async () => {
    const { store, service, chatId, ids } = await dialogue();
    expect(await service.removeMessage(USER, chatId, ids[1] ?? '')).toEqual({ removedIds: [ids[1]] });
    const left = await store.chronologicalMessages(chatId);
    expect(left.map((message) => message.id)).toEqual([ids[0], ids[2], ids[3]]);
    const chat = await store.findChat(chatId);
    expect(chat?.messageCount).toBe(3);
    expect(chat?.summary).toBeNull();
  });

  it('reverts to a reply by keeping it, and to a user message by removing it too', async () => {
    const reply = await dialogue();
    expect((await reply.service.revertTo(USER, reply.chatId, reply.ids[1] ?? '')).removedIds).toEqual([reply.ids[2], reply.ids[3]]);
    const asked = await dialogue();
    expect((await asked.service.revertTo(USER, asked.chatId, asked.ids[2] ?? '')).removedIds).toEqual([asked.ids[2], asked.ids[3]]);
  });

  it('does not touch a chat of another user', async () => {
    const { service, chatId, ids } = await dialogue();
    const stranger: Caller = { kind: 'user', userId: 'user-2' };
    await expect(service.removeMessage(stranger, chatId, ids[0] ?? '')).rejects.toThrow();
    await expect(service.revertTo(USER, chatId, '00000000-0000-0000-0000-000000000000')).rejects.toThrow();
  });
});
