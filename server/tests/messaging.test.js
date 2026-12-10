import { describe, it, expect, jest, afterEach } from '@jest/globals';
import Conversation from '../src/modules/messaging/conversation.model.js';
import Message from '../src/modules/messaging/message.model.js';
import User from '../src/modules/users/users.model.js';
import { MessagingService } from '../src/modules/messaging/messaging.service.js';

function mockQueryChain(doc) {
  const chain = {
    populate: jest.fn(),
    select: jest.fn(),
    sort: jest.fn(),
    then: (resolve, reject) => Promise.resolve(doc).then(resolve, reject),
    catch: (reject) => Promise.resolve(doc).catch(reject),
  };
  chain.populate.mockReturnValue(chain);
  chain.select.mockReturnValue(chain);
  chain.sort.mockReturnValue(chain);
  return chain;
}

describe('Messaging & Chat Isolation', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('startConversation scopes lookup strictly with listing: null and exchange: null when starting direct chat', async () => {
    const userId = '507f1f77bcf86cd799439011';
    const recipientId = '507f1f77bcf86cd799439012';

    jest.spyOn(User, 'findById').mockImplementation(() => mockQueryChain({ _id: recipientId }));
    const findOneSpy = jest.spyOn(Conversation, 'findOne').mockResolvedValue({
      _id: '507f1f77bcf86cd799439099',
      participants: [userId, recipientId],
      listing: null,
      exchange: null,
      lastMessage: { text: 'Previous hello' },
      unreadCounts: new Map(),
      save: jest.fn().mockResolvedValue(true),
    });
    const sendSpy = jest.spyOn(MessagingService, 'sendMessage').mockResolvedValue({});
    jest.spyOn(MessagingService, 'getConversationDetails').mockResolvedValue({
      conversation: { _id: '507f1f77bcf86cd799439099' },
      otherParticipant: { _id: recipientId },
      messages: [],
    });

    const result = await MessagingService.startConversation(userId, {
      recipientId,
      initialMessage: 'Duplicate greeting',
    });

    expect(findOneSpy).toHaveBeenCalledWith({
      participants: { $all: [userId, recipientId], $size: 2 },
      listing: null,
      exchange: null,
    });
    expect(sendSpy).not.toHaveBeenCalled();
    expect(result.conversation._id).toBe('507f1f77bcf86cd799439099');
  });

  it('startConversation separates conversations by listingId and only sends initialMessage on new thread', async () => {
    const userId = '507f1f77bcf86cd799439011';
    const recipientId = '507f1f77bcf86cd799439012';
    const listingId = '507f1f77bcf86cd799439055';

    jest.spyOn(User, 'findById').mockImplementation(() => mockQueryChain({ _id: recipientId }));
    const findOneSpy = jest.spyOn(Conversation, 'findOne').mockResolvedValue(null);
    jest.spyOn(Conversation.prototype, 'save').mockResolvedValue(true);
    const sendSpy = jest.spyOn(MessagingService, 'sendMessage').mockResolvedValue({});
    jest.spyOn(MessagingService, 'getConversationDetails').mockResolvedValue({
      conversation: { _id: 'newConvoId' },
      otherParticipant: { _id: recipientId },
      messages: [{ _id: 'm1', text: 'Interested!' }],
    });

    await MessagingService.startConversation(userId, {
      recipientId,
      listingId,
      initialMessage: 'Interested!',
    });

    expect(findOneSpy).toHaveBeenCalledWith({
      participants: { $all: [userId, recipientId], $size: 2 },
      listing: listingId,
    });
    expect(sendSpy).toHaveBeenCalledTimes(1);
  });

  it('sendMessage emits new_message strictly to conversation room and message_notification to recipient user room', async () => {
    const senderId = '507f1f77bcf86cd799439011';
    const recipientId = '507f1f77bcf86cd799439012';
    const convoId = '507f1f77bcf86cd799439077';

    const roomEmit = jest.fn();
    const ioMock = { to: jest.fn().mockReturnValue({ emit: roomEmit }) };

    jest.spyOn(Conversation, 'findById').mockResolvedValue({
      _id: convoId,
      participants: [senderId, recipientId],
      unreadCounts: new Map([
        [senderId, 0],
        [recipientId, 0],
      ]),
      save: jest.fn().mockResolvedValue(true),
    });
    jest.spyOn(Message.prototype, 'save').mockResolvedValue(true);
    const populatedMsg = { _id: 'msg1', conversation: convoId, sender: { _id: senderId }, text: 'Hi' };
    jest.spyOn(Message, 'findById').mockImplementation(() => mockQueryChain(populatedMsg));

    const sent = await MessagingService.sendMessage(convoId, senderId, 'Hi', ioMock);

    expect(sent).toEqual(populatedMsg);
    expect(ioMock.to).toHaveBeenCalledWith(`conversation_${convoId}`);
    expect(roomEmit).toHaveBeenCalledWith('new_message', populatedMsg);
    expect(ioMock.to).toHaveBeenCalledWith(`user_${recipientId}`);
    expect(roomEmit).toHaveBeenCalledWith('message_notification', {
      conversationId: convoId,
      message: populatedMsg,
    });
  });

  it('getConversationDetails rejects non-participants with 403 Forbidden', async () => {
    const outsiderId = '507f1f77bcf86cd799439099';
    jest.spyOn(Conversation, 'findById').mockImplementation(() =>
      mockQueryChain({
        _id: '507f1f77bcf86cd799439077',
        participants: [{ _id: '507f1f77bcf86cd799439011' }, { _id: '507f1f77bcf86cd799439012' }],
      })
    );

    await expect(
      MessagingService.getConversationDetails('507f1f77bcf86cd799439077', outsiderId)
    ).rejects.toThrow(/not a participant/i);
  });
});

