import { describe, it, expect, jest, afterEach } from '@jest/globals';
import Exchange from '../src/modules/exchanges/exchanges.model.js';
import Listing from '../src/modules/listings/listing.model.js';
import Community from '../src/modules/communities/community.model.js';
import Notification from '../src/modules/notifications/notification.model.js';
import Need from '../src/modules/needs/need.model.js';
import User from '../src/modules/users/users.model.js';
import { ExchangesService } from '../src/modules/exchanges/exchanges.service.js';
import { ListingService } from '../src/modules/listings/listing.service.js';
import { NotificationsService } from '../src/modules/notifications/notifications.service.js';
import { NeedsService } from '../src/modules/needs/needs.service.js';

function mockQueryChain(doc) {
  const chain = {
    populate: jest.fn(),
    select: jest.fn(),
    then: (resolve, reject) => Promise.resolve(doc).then(resolve, reject),
    catch: (reject) => Promise.resolve(doc).catch(reject),
  };
  chain.populate.mockReturnValue(chain);
  chain.select.mockReturnValue(chain);
  return chain;
}

describe('Exchanges PINs, Community Scoping, Notifications & Needs', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('ExchangesService.confirmHandover rejects wrong 4-digit PIN and accepts matching PIN', async () => {
    const providerId = '507f1f77bcf86cd799439021';
    const requesterId = '507f1f77bcf86cd799439022';

    const makeMockExchange = () => ({
      _id: '507f1f77bcf86cd799439031',
      provider: providerId,
      requester: requesterId,
      exchangeMode: 'lend',
      status: 'confirmed',
      providerConfirmed: false,
      requesterConfirmed: false,
      handoverPin: '4829',
      listing: { serviceDetails: {} },
      timeline: [],
      save: jest.fn().mockResolvedValue(true),
    });

    jest.spyOn(Exchange, 'findById').mockImplementation(() => mockQueryChain(makeMockExchange()));
    jest.spyOn(ExchangesService, 'getExchangeById').mockImplementation(async () => ({
      status: 'in_progress',
      providerConfirmed: true,
    }));

    await expect(
      ExchangesService.confirmHandover('507f1f77bcf86cd799439031', providerId, {
        handoverPin: '0000',
      })
    ).rejects.toThrow(/Invalid 4-digit Handover PIN/i);

    const ok = await ExchangesService.confirmHandover('507f1f77bcf86cd799439031', providerId, {
      handoverPin: '4829',
    });
    expect(ok.status).toBe('in_progress');
    expect(ok.providerConfirmed).toBe(true);
  });

  it('ListingService.getListingById blocks non-members from community_only listings and strips private coordinates for members', async () => {
    const ownerId = '507f1f77bcf86cd799439041';
    const outsiderId = '507f1f77bcf86cd799439042';
    const memberId = '507f1f77bcf86cd799439043';
    const communityId = '507f1f77bcf86cd799439051';

    const mockListing = {
      _id: '507f1f77bcf86cd799439061',
      title: 'TI-84 Calculator',
      status: 'active',
      visibility: 'community_only',
      community: { _id: communityId, name: 'Engineering Campus' },
      owner: { _id: ownerId, name: 'Host' },
      location: { type: 'Point', coordinates: [77.5946, 12.9716] },
      toObject() {
        return { ...this, location: { ...this.location } };
      },
    };

    jest.spyOn(Listing, 'findById').mockImplementation(() => mockQueryChain(mockListing));
    jest.spyOn(Listing, 'findByIdAndUpdate').mockReturnValue({ exec: jest.fn() });
    jest.spyOn(Community, 'findById').mockResolvedValue({
      _id: communityId,
      members: [{ user: memberId, status: 'active' }],
    });

    await expect(
      ListingService.getListingById(mockListing._id, {}, { userId: outsiderId, role: 'user' })
    ).rejects.toThrow(/active member of this community/i);

    const visibleToMember = await ListingService.getListingById(
      mockListing._id,
      {},
      { userId: memberId, role: 'user' }
    );
    expect(visibleToMember.title).toBe('TI-84 Calculator');
    expect(visibleToMember.location.coordinates).toBeUndefined();
  });

  it('NotificationsService.createAndEmit stores notification, emits Socket.IO event, and skips self-notifications', async () => {
    const emitMock = jest.fn();
    const ioMock = { to: jest.fn().mockReturnValue({ emit: emitMock }) };

    const skipped = await NotificationsService.createAndEmit(ioMock, {
      recipient: 'user1',
      sender: 'user1',
      title: 'Self',
      message: 'Should skip',
    });
    expect(skipped).toBeNull();
    expect(emitMock).not.toHaveBeenCalled();

    const createdDoc = {
      _id: 'notif1',
      recipient: 'user2',
      sender: 'user1',
      title: 'New Exchange Request',
      message: 'Test message',
    };
    jest.spyOn(Notification, 'create').mockResolvedValue(createdDoc);
    jest.spyOn(Notification, 'findById').mockImplementation(() => mockQueryChain(createdDoc));

    const result = await NotificationsService.createAndEmit(ioMock, {
      recipient: 'user2',
      sender: 'user1',
      type: 'request_received',
      title: 'New Exchange Request',
      message: 'Test message',
      link: '/requests?tab=received',
    });

    expect(result._id).toBe('notif1');
    expect(ioMock.to).toHaveBeenCalledWith('user_user2');
    expect(emitMock).toHaveBeenCalledWith('new_notification', createdDoc);
  });

  it('NeedsService.respondToNeed blocks self-replies and notifies the seeker on neighbour help offers', async () => {
    const seekerId = '507f1f77bcf86cd799439071';
    const helperId = '507f1f77bcf86cd799439072';

    const mockNeed = {
      _id: '507f1f77bcf86cd799439081',
      title: 'Need graphing calculator for exam',
      status: 'open',
      seeker: seekerId,
      responses: [],
      save: jest.fn().mockResolvedValue(true),
    };

    jest.spyOn(Need, 'findById').mockImplementation(() => mockQueryChain(mockNeed));
    jest.spyOn(User, 'findById').mockImplementation(() => mockQueryChain({ _id: helperId, name: 'Ananya' }));
    const notifySpy = jest.spyOn(NotificationsService, 'createAndEmit').mockResolvedValue({ _id: 'n1' });
    jest.spyOn(NeedsService, 'getNeedById').mockResolvedValue({
      _id: mockNeed._id,
      responses: [{ responder: helperId, message: 'Happy to lend mine!' }],
    });

    await expect(
      NeedsService.respondToNeed(mockNeed._id, seekerId, { message: 'Testing self reply' })
    ).rejects.toThrow(/own need request/i);

    const updated = await NeedsService.respondToNeed(mockNeed._id, helperId, {
      message: 'Happy to lend mine!',
    });

    expect(updated.responses).toHaveLength(1);
    expect(notifySpy).toHaveBeenCalledWith(
      null,
      expect.objectContaining({
        recipient: seekerId,
        sender: helperId,
        type: 'need_response',
      })
    );
  });
});

