import { AppDataSource } from '../config/database';
import { Friendship, FriendshipStatus } from '../entities/Friendship.entity';
import { User } from '../entities/User.entity';
import { ILike, In } from 'typeorm';

export interface FriendDTO {
  id: string;
  friendshipId: string;
  username: string;
  avatarUrl: string | null;
  eloRating: number;
  status: FriendshipStatus;
  createdAt: Date;
}

export interface FriendRequestDTO {
  id: string;
  friendshipId: string;
  username: string;
  avatarUrl: string | null;
  eloRating: number;
  createdAt: Date;
  direction: 'incoming' | 'outgoing';
}

export interface UserSearchResult {
  id: string;
  username: string;
  avatarUrl: string | null;
  eloRating: number;
  friendshipStatus: FriendshipStatus | null;
}

class FriendService {
  private friendshipRepository = AppDataSource.getRepository(Friendship);
  private userRepository = AppDataSource.getRepository(User);

  /**
   * Get all accepted friends for a user
   */
  async getFriends(userId: string): Promise<FriendDTO[]> {
    // Get friendships where user is either the requester or the friend
    const friendships = await this.friendshipRepository.find({
      where: [
        { userId, status: FriendshipStatus.ACCEPTED },
        { friendId: userId, status: FriendshipStatus.ACCEPTED }
      ],
      relations: ['user', 'friend']
    });

    return friendships.map(friendship => {
      // Determine which user is the friend (not the current user)
      const friend = friendship.userId === userId ? friendship.friend : friendship.user;
      return {
        id: friend.id,
        friendshipId: friendship.id,
        username: friend.username,
        avatarUrl: friend.avatarUrl,
        eloRating: friend.eloRating,
        status: friendship.status,
        createdAt: friendship.createdAt
      };
    });
  }

  /**
   * Get pending friend requests (both incoming and outgoing)
   */
  async getFriendRequests(userId: string): Promise<{ incoming: FriendRequestDTO[]; outgoing: FriendRequestDTO[] }> {
    // Incoming requests: where current user is the friend (recipient)
    const incomingFriendships = await this.friendshipRepository.find({
      where: { friendId: userId, status: FriendshipStatus.PENDING },
      relations: ['user']
    });

    // Outgoing requests: where current user is the user (requester)
    const outgoingFriendships = await this.friendshipRepository.find({
      where: { userId, status: FriendshipStatus.PENDING },
      relations: ['friend']
    });

    const incoming: FriendRequestDTO[] = incomingFriendships.map(f => ({
      id: f.user.id,
      friendshipId: f.id,
      username: f.user.username,
      avatarUrl: f.user.avatarUrl,
      eloRating: f.user.eloRating,
      createdAt: f.createdAt,
      direction: 'incoming' as const
    }));

    const outgoing: FriendRequestDTO[] = outgoingFriendships.map(f => ({
      id: f.friend.id,
      friendshipId: f.id,
      username: f.friend.username,
      avatarUrl: f.friend.avatarUrl,
      eloRating: f.friend.eloRating,
      createdAt: f.createdAt,
      direction: 'outgoing' as const
    }));

    return { incoming, outgoing };
  }

  /**
   * Send a friend request by username
   */
  async addFriend(userId: string, friendUsername: string): Promise<Friendship> {
    // Find the friend by username
    const friend = await this.userRepository.findOne({
      where: { username: friendUsername }
    });

    if (!friend) {
      throw new Error('User not found');
    }

    if (friend.id === userId) {
      throw new Error('Cannot add yourself as a friend');
    }

    // Check if friendship already exists in either direction
    const existingFriendship = await this.friendshipRepository.findOne({
      where: [
        { userId, friendId: friend.id },
        { userId: friend.id, friendId: userId }
      ]
    });

    if (existingFriendship) {
      if (existingFriendship.status === FriendshipStatus.ACCEPTED) {
        throw new Error('Already friends with this user');
      }
      if (existingFriendship.status === FriendshipStatus.PENDING) {
        // If the other user already sent a request, auto-accept
        if (existingFriendship.userId === friend.id) {
          existingFriendship.status = FriendshipStatus.ACCEPTED;
          return await this.friendshipRepository.save(existingFriendship);
        }
        throw new Error('Friend request already sent');
      }
      if (existingFriendship.status === FriendshipStatus.REJECTED) {
        // Allow re-sending after rejection
        existingFriendship.status = FriendshipStatus.PENDING;
        existingFriendship.userId = userId;
        existingFriendship.friendId = friend.id;
        return await this.friendshipRepository.save(existingFriendship);
      }
    }

    // Create new friendship request
    const friendship = this.friendshipRepository.create({
      userId,
      friendId: friend.id,
      status: FriendshipStatus.PENDING
    });

    return await this.friendshipRepository.save(friendship);
  }

  /**
   * Accept a friend request
   */
  async acceptFriendRequest(userId: string, friendshipId: string): Promise<Friendship> {
    const friendship = await this.friendshipRepository.findOne({
      where: { id: friendshipId }
    });

    if (!friendship) {
      throw new Error('Friend request not found');
    }

    // Only the recipient can accept the request
    if (friendship.friendId !== userId) {
      throw new Error('Not authorized to accept this request');
    }

    if (friendship.status !== FriendshipStatus.PENDING) {
      throw new Error('Friend request is no longer pending');
    }

    friendship.status = FriendshipStatus.ACCEPTED;
    return await this.friendshipRepository.save(friendship);
  }

  /**
   * Delete or reject a friendship/request
   */
  async removeFriendship(userId: string, friendshipId: string): Promise<void> {
    const friendship = await this.friendshipRepository.findOne({
      where: { id: friendshipId }
    });

    if (!friendship) {
      throw new Error('Friendship not found');
    }

    // User must be part of the friendship
    if (friendship.userId !== userId && friendship.friendId !== userId) {
      throw new Error('Not authorized to remove this friendship');
    }

    await this.friendshipRepository.remove(friendship);
  }

  /**
   * Search users by username (excluding current user and existing friends)
   */
  async searchUsers(userId: string, query: string, limit: number = 10): Promise<UserSearchResult[]> {
    if (!query || query.trim().length < 2) {
      return [];
    }

    // Find users matching the query
    const users = await this.userRepository.find({
      where: {
        username: ILike(`%${query}%`)
      },
      take: limit + 1, // Get one extra to potentially include current user
      select: ['id', 'username', 'avatarUrl', 'eloRating']
    });

    // Filter out the current user
    const filteredUsers = users.filter(u => u.id !== userId).slice(0, limit);

    if (filteredUsers.length === 0) {
      return [];
    }

    // Get existing friendships for these users
    const userIds = filteredUsers.map(u => u.id);
    const friendships = await this.friendshipRepository.find({
      where: [
        { userId, friendId: In(userIds) },
        { userId: In(userIds), friendId: userId }
      ]
    });

    // Map friendships to user IDs
    const friendshipMap = new Map<string, FriendshipStatus>();
    friendships.forEach(f => {
      const otherId = f.userId === userId ? f.friendId : f.userId;
      friendshipMap.set(otherId, f.status);
    });

    return filteredUsers.map(user => ({
      id: user.id,
      username: user.username,
      avatarUrl: user.avatarUrl,
      eloRating: user.eloRating,
      friendshipStatus: friendshipMap.get(user.id) || null
    }));
  }

  /**
   * Get friendship status between two users
   */
  async getFriendshipStatus(userId: string, otherUserId: string): Promise<FriendshipStatus | null> {
    const friendship = await this.friendshipRepository.findOne({
      where: [
        { userId, friendId: otherUserId },
        { userId: otherUserId, friendId: userId }
      ]
    });

    return friendship?.status || null;
  }

  /**
   * Get friends count for a user
   */
  async getFriendsCount(userId: string): Promise<number> {
    const count = await this.friendshipRepository.count({
      where: [
        { userId, status: FriendshipStatus.ACCEPTED },
        { friendId: userId, status: FriendshipStatus.ACCEPTED }
      ]
    });

    return count;
  }

  /**
   * Get pending requests count for notifications
   */
  async getPendingRequestsCount(userId: string): Promise<number> {
    const count = await this.friendshipRepository.count({
      where: { friendId: userId, status: FriendshipStatus.PENDING }
    });

    return count;
  }
}

export default new FriendService();