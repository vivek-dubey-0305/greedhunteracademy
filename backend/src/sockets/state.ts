/**
 * Socket State Management
 * Tracks connected users and their socket connections
 */

import { logger } from '../utils/logger';

interface UserConnection {
  socketId: string;
  connectedAt: Date;
  rooms: Set<string>;
}

/**
 * Socket State Manager
 * Maintains mapping between users and their socket connections
 */
class SocketStateManager {
  // Map of userId -> Set of socket connections
  private users: Map<string, Map<string, UserConnection>> = new Map();
  
  // Map of socketId -> userId (for reverse lookup)
  private sockets: Map<string, string> = new Map();

  /**
   * Register a user connection
   */
  addConnection(userId: string, socketId: string): void {
    // Add to users map
    if (!this.users.has(userId)) {
      this.users.set(userId, new Map());
    }
    
    this.users.get(userId)?.set(socketId, {
      socketId,
      connectedAt: new Date(),
      rooms: new Set(),
    });
    
    // Add reverse lookup
    this.sockets.set(socketId, userId);
    
    logger.debug(`[SocketState] User ${userId} connected with socket ${socketId}`);
  }

  /**
   * Remove a connection
   */
  removeConnection(socketId: string): string | undefined {
    const userId = this.sockets.get(socketId);
    
    if (userId) {
      const userConnections = this.users.get(userId);
      userConnections?.delete(socketId);
      
      // Remove user entry if no more connections
      if (userConnections?.size === 0) {
        this.users.delete(userId);
      }
      
      this.sockets.delete(socketId);
      logger.debug(`[SocketState] Socket ${socketId} disconnected (user: ${userId})`);
    }
    
    return userId;
  }

  /**
   * Get all socket IDs for a user
   */
  getUserSockets(userId: string): string[] {
    const connections = this.users.get(userId);
    return connections ? Array.from(connections.keys()) : [];
  }

  /**
   * Get user ID from socket ID
   */
  getSocketUser(socketId: string): string | undefined {
    return this.sockets.get(socketId);
  }

  /**
   * Check if user is online
   */
  isUserOnline(userId: string): boolean {
    const connections = this.users.get(userId);
    return (connections?.size ?? 0) > 0;
  }

  /**
   * Get count of connections for a user
   */
  getUserConnectionCount(userId: string): number {
    return this.users.get(userId)?.size ?? 0;
  }

  /**
   * Add room to socket connection
   */
  addRoom(socketId: string, room: string): void {
    const userId = this.sockets.get(socketId);
    if (userId) {
      const connection = this.users.get(userId)?.get(socketId);
      connection?.rooms.add(room);
    }
  }

  /**
   * Remove room from socket connection
   */
  removeRoom(socketId: string, room: string): void {
    const userId = this.sockets.get(socketId);
    if (userId) {
      const connection = this.users.get(userId)?.get(socketId);
      connection?.rooms.delete(room);
    }
  }

  /**
   * Get rooms for a socket
   */
  getSocketRooms(socketId: string): string[] {
    const userId = this.sockets.get(socketId);
    if (userId) {
      const connection = this.users.get(userId)?.get(socketId);
      return Array.from(connection?.rooms ?? []);
    }
    return [];
  }

  /**
   * Get total online users count
   */
  getOnlineUsersCount(): number {
    return this.users.size;
  }

  /**
   * Get total connections count
   */
  getTotalConnectionsCount(): number {
    return this.sockets.size;
  }

  /**
   * Get all online user IDs
   */
  getOnlineUserIds(): string[] {
    return Array.from(this.users.keys());
  }

  /**
   * Get stats for monitoring
   */
  getStats(): {
    onlineUsers: number;
    totalConnections: number;
    averageConnectionsPerUser: number;
  } {
    const onlineUsers = this.users.size;
    const totalConnections = this.sockets.size;
    
    return {
      onlineUsers,
      totalConnections,
      averageConnectionsPerUser: onlineUsers > 0 
        ? Math.round((totalConnections / onlineUsers) * 100) / 100 
        : 0,
    };
  }

  /**
   * Clear all state (for testing or shutdown)
   */
  clear(): void {
    this.users.clear();
    this.sockets.clear();
    logger.info('[SocketState] State cleared');
  }
}

// Singleton instance
export const socketState = new SocketStateManager();
