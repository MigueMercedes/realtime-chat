import { conversationRepository, ConversationWithParticipants } from '../repositories/conversation.repository.js';
import { participantRepository } from '../repositories/participant.repository.js';
import { presenceService } from './presence.service.js';

export class ConversationService {
  async createConversation(data: {
    type: 'direct' | 'group';
    name?: string;
    created_by: string;
    participantIds: string[];
  }): Promise<ConversationWithParticipants> {
    // Validate participants
    if (data.participantIds.length < 2) {
      throw new Error('Conversation must have at least 2 participants');
    }
  
    if (data.type === 'direct' && data.participantIds.length !== 2) {
      throw new Error('Direct conversation must have exactly 2 participants');
    }
  
    if (data.type === 'group' && !data.name) {
      throw new Error('Group conversation must have a name');
    }
  
    // Ensure creator is in participants
    if (!data.participantIds.includes(data.created_by)) {
      data.participantIds.push(data.created_by);
    }
  
    // Validate that all participants exist (check if they have presence records)
    const uniqueParticipantIds = [...new Set(data.participantIds)]; // Remove duplicates
    for (const participantId of uniqueParticipantIds) {
      const userPresence = await presenceService.getPresence(participantId);
      if (!userPresence) {
        throw new Error(`User ${participantId} does not exist`);
      }
    }
  
    return conversationRepository.create({
      type: data.type,
      name: data.name,
      created_by: data.created_by,
      participantIds: uniqueParticipantIds,
    });
  }

  async getConversation(conversationId: string, userId: string): Promise<ConversationWithParticipants> {
    const conversation = await conversationRepository.findById(conversationId);
    
    if (!conversation) {
      throw new Error('Conversation not found');
    }

    // Check if user is participant
    const isParticipant = await participantRepository.isParticipant(conversationId, userId);
    if (!isParticipant) {
      throw new Error('Permission denied: not a participant');
    }

    return conversation;
  }

  async getUserConversations(userId: string): Promise<ConversationWithParticipants[]> {
    const conversations = await conversationRepository.findByUserId(userId);
    
    // Get all unique participant IDs from all conversations
    const allParticipantIds = new Set<string>();
    conversations.forEach(conv => {
      conv.participants.forEach(p => allParticipantIds.add(p.user_id));
    });
    
    // Get presence for all participants
    const presences = await presenceService.getPresencesForUsers(Array.from(allParticipantIds));
    
    // Attach presence to conversations (we'll add it as metadata, not modify the DB structure)
    // For now, we'll return conversations as-is and handle presence separately in the controller
    return conversations;
  }

 
async addParticipant(conversationId: string, userId: string, addedBy: string): Promise<void> {
  // Check if adder is participant
  const isParticipant = await participantRepository.isParticipant(conversationId, addedBy);
  if (!isParticipant) {
    throw new Error('Permission denied: not a participant');
  }

  // Validate that the user exists (check if they have presence record)
  const userPresence = await presenceService.getPresence(userId);
  if (!userPresence) {
    throw new Error('User does not exist');
  }

  // Check if user is already participant
  const exists = await participantRepository.isParticipant(conversationId, userId);
  if (exists) {
    throw new Error('User is already a participant');
  }

  await participantRepository.create({
    conversation_id: conversationId,
    user_id: userId,
    role: 'member',
  });
}

  async removeParticipant(conversationId: string, userId: string, removedBy: string): Promise<void> {
    // Check permissions (owner/admin can remove, or user can remove themselves)
    const removerParticipant = await participantRepository.findByUserIdAndConversationId(removedBy, conversationId);
    if (!removerParticipant) {
      throw new Error('Permission denied: not a participant');
    }

    const targetParticipant = await participantRepository.findByUserIdAndConversationId(userId, conversationId);
    if (!targetParticipant) {
      throw new Error('User is not a participant');
    }

    // Allow if remover is owner/admin or removing themselves
    if (removedBy !== userId && removerParticipant.role !== 'owner' && removerParticipant.role !== 'admin') {
      throw new Error('Permission denied: insufficient role');
    }

    await participantRepository.delete(conversationId, userId);
  }

  async updateConversation(conversationId: string, userId: string, data: { name?: string }): Promise<void> {
    const participant = await participantRepository.findByUserIdAndConversationId(userId, conversationId);
    
    if (!participant) {
      throw new Error('Permission denied: not a participant');
    }

    if (participant.role !== 'owner' && participant.role !== 'admin') {
      throw new Error('Permission denied: insufficient role');
    }

    await conversationRepository.update(conversationId, data);
  }

  async deleteConversation(conversationId: string, userId: string): Promise<void> {
    const conversation = await conversationRepository.findById(conversationId);
    
    if (!conversation) {
      throw new Error('Conversation not found');
    }

    // Only owner can delete conversation
    const participant = await participantRepository.findByUserIdAndConversationId(userId, conversationId);
    if (!participant) {
      throw new Error('Permission denied: not a participant');
    }

    if (participant.role !== 'owner') {
      throw new Error('Permission denied: only owner can delete conversation');
    }

    await conversationRepository.delete(conversationId);
  }
}

export const conversationService = new ConversationService();
