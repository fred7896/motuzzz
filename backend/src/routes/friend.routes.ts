import { Router } from 'express';
import friendController from '../controllers/friend.controller';
import { authenticate } from '../middleware/auth.middleware';

const router = Router();

// All friend routes require authentication
router.use(authenticate);

// GET /api/friends - Get list of friends
router.get('/', friendController.getFriends);

// GET /api/friends/requests - Get pending friend requests
router.get('/requests', friendController.getFriendRequests);

// GET /api/friends/search - Search users by username
router.get('/search', friendController.searchUsers);

// GET /api/friends/count - Get friends and pending requests count
router.get('/count', friendController.getCounts);

// POST /api/friends/add - Send friend request
router.post('/add', friendController.addFriend);

// PUT /api/friends/:id/accept - Accept friend request
router.put('/:id/accept', friendController.acceptFriendRequest);

// DELETE /api/friends/:id - Remove friendship or reject request
router.delete('/:id', friendController.removeFriendship);

export default router;