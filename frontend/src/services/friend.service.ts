import { apiMethods, parseApiError } from './api';
// TODO: remove unused import
// import type { 
//   Friend, 
//   FriendRequest, 
//   FriendRequestsResponse, 
//   UserSearchResult, 
//   FriendCounts 
// } from '@/types';
import type { 
  Friend, 
  FriendRequestsResponse, 
  UserSearchResult, 
  FriendCounts 
} from '@/types';

// Response types
interface FriendsResponse {
  friends: Friend[];
}

interface RequestsResponse {
  requests: FriendRequestsResponse;
}

interface SearchResponse {
  users: UserSearchResult[];
}

interface AddFriendResponse {
  message: string;
  friendship: {
    id: string;
    status: string;
    createdAt: string;
  };
}

interface AcceptFriendResponse {
  message: string;
  friendship: {
    id: string;
    status: string;
  };
}

interface RemoveFriendResponse {
  message: string;
}

/**
 * Friend Service - API methods for friend management
 */
export const friendService = {
  /**
   * Get list of accepted friends
   */
  async getFriends(): Promise<Friend[]> {
    try {
      const response = await apiMethods.get<FriendsResponse>('/friends');
      return response.friends;
    } catch (error) {
      const apiError = parseApiError(error);
      throw new Error(apiError.message);
    }
  },

  /**
   * Get pending friend requests (incoming and outgoing)
   */
  async getFriendRequests(): Promise<FriendRequestsResponse> {
    try {
      const response = await apiMethods.get<RequestsResponse>('/friends/requests');
      return response.requests;
    } catch (error) {
      const apiError = parseApiError(error);
      throw new Error(apiError.message);
    }
  },

  /**
   * Search for users by username
   */
  async searchUsers(query: string, limit: number = 10): Promise<UserSearchResult[]> {
    try {
      const response = await apiMethods.get<SearchResponse>(
        `/friends/search?q=${encodeURIComponent(query)}&limit=${limit}`
      );
      return response.users;
    } catch (error) {
      const apiError = parseApiError(error);
      throw new Error(apiError.message);
    }
  },

  /**
   * Send friend request to user by username
   */
  async addFriend(username: string): Promise<AddFriendResponse> {
    try {
      const response = await apiMethods.post<AddFriendResponse>('/friends/add', { username });
      return response;
    } catch (error) {
      const apiError = parseApiError(error);
      throw new Error(apiError.message);
    }
  },

  /**
   * Accept a friend request
   */
  async acceptFriendRequest(friendshipId: string): Promise<AcceptFriendResponse> {
    try {
      const response = await apiMethods.put<AcceptFriendResponse>(`/friends/${friendshipId}/accept`);
      return response;
    } catch (error) {
      const apiError = parseApiError(error);
      throw new Error(apiError.message);
    }
  },

  /**
   * Remove friendship or reject friend request
   */
  async removeFriendship(friendshipId: string): Promise<void> {
    try {
      await apiMethods.delete<RemoveFriendResponse>(`/friends/${friendshipId}`);
    } catch (error) {
      const apiError = parseApiError(error);
      throw new Error(apiError.message);
    }
  },

  /**
   * Get friend counts (for badges/notifications)
   */
  async getCounts(): Promise<FriendCounts> {
    try {
      const response = await apiMethods.get<FriendCounts>('/friends/count');
      return response;
    } catch (error) {
      const apiError = parseApiError(error);
      throw new Error(apiError.message);
    }
  }
};

export default friendService;