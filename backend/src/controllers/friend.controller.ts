import { Request, Response } from 'express';
import friendService from '../services/friend.service';
import { validateUsername } from '../utils/validators';

class FriendController {
  /**
   * GET /api/friends
   * Get list of accepted friends
   */
  async getFriends(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const friends = await friendService.getFriends(req.user.id);
      
      res.json({ friends });
    } catch (error: any) {
      console.error('Get friends error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  /**
   * GET /api/friends/requests
   * Get pending friend requests (incoming and outgoing)
   */
  async getFriendRequests(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const requests = await friendService.getFriendRequests(req.user.id);
      
      res.json({ requests });
    } catch (error: any) {
      console.error('Get friend requests error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  /**
   * POST /api/friends/add
   * Send a friend request by username
   */
  async addFriend(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const { username } = req.body;

      if (!username || typeof username !== 'string') {
        return res.status(400).json({ error: 'Username is required' });
      }

      const trimmedUsername = username.trim();

      if (!validateUsername(trimmedUsername)) {
        return res.status(400).json({ error: 'Invalid username format' });
      }

      const friendship = await friendService.addFriend(req.user.id, trimmedUsername);
      
      res.status(201).json({
        message: 'Friend request sent successfully',
        friendship: {
          id: friendship.id,
          status: friendship.status,
          createdAt: friendship.createdAt
        }
      });
    } catch (error: any) {
      if (error.message === 'User not found') {
        return res.status(404).json({ error: 'User not found' });
      }
      if (error.message === 'Cannot add yourself as a friend') {
        return res.status(400).json({ error: error.message });
      }
      if (error.message === 'Already friends with this user') {
        return res.status(409).json({ error: error.message });
      }
      if (error.message === 'Friend request already sent') {
        return res.status(409).json({ error: error.message });
      }
      console.error('Add friend error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  /**
   * PUT /api/friends/:id/accept
   * Accept a friend request
   */
  async acceptFriendRequest(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const { id } = req.params;

      if (!id) {
        return res.status(400).json({ error: 'Friendship ID is required' });
      }

      const friendship = await friendService.acceptFriendRequest(req.user.id, id);
      
      res.json({
        message: 'Friend request accepted',
        friendship: {
          id: friendship.id,
          status: friendship.status
        }
      });
    } catch (error: any) {
      if (error.message === 'Friend request not found') {
        return res.status(404).json({ error: error.message });
      }
      if (error.message === 'Not authorized to accept this request') {
        return res.status(403).json({ error: error.message });
      }
      if (error.message === 'Friend request is no longer pending') {
        return res.status(400).json({ error: error.message });
      }
      console.error('Accept friend request error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  /**
   * DELETE /api/friends/:id
   * Delete friendship or reject friend request
   */
  async removeFriendship(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const { id } = req.params;

      if (!id) {
        return res.status(400).json({ error: 'Friendship ID is required' });
      }

      await friendService.removeFriendship(req.user.id, id);
      
      res.json({ message: 'Friendship removed successfully' });
    } catch (error: any) {
      if (error.message === 'Friendship not found') {
        return res.status(404).json({ error: error.message });
      }
      if (error.message === 'Not authorized to remove this friendship') {
        return res.status(403).json({ error: error.message });
      }
      console.error('Remove friendship error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  /**
   * GET /api/friends/search
   * Search users by username
   */
  async searchUsers(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const query = req.query.q as string;
      const limit = parseInt(req.query.limit as string) || 10;

      if (!query || query.trim().length < 2) {
        return res.json({ users: [] });
      }

      // Limit the maximum results
      const maxLimit = Math.min(limit, 20);

      const users = await friendService.searchUsers(req.user.id, query.trim(), maxLimit);
      
      res.json({ users });
    } catch (error: any) {
      console.error('Search users error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  /**
   * GET /api/friends/count
   * Get friends count and pending requests count
   */
  async getCounts(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const [friendsCount, pendingCount] = await Promise.all([
        friendService.getFriendsCount(req.user.id),
        friendService.getPendingRequestsCount(req.user.id)
      ]);
      
      res.json({
        friendsCount,
        pendingRequestsCount: pendingCount
      });
    } catch (error: any) {
      console.error('Get counts error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
}

export default new FriendController();