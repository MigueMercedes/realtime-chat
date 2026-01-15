import { conversationRepository, ConversationWithParticipants } from '../repositories/conversation.repository.js';
import { participantRepository } from '../repositories/participant.repository.js';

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

    return conversationRepository.create({
      type: data.type,
      name: data.name,
      created_by: data.created_by,
      participantIds: data.participantIds,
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
    return conversationRepository.findByUserId(userId);
  }

  async addParticipant(conversationId: string, userId: string, addedBy: string): Promise<void> {
    // Check if adder is participant
    const isParticipant = await participantRepository.isParticipant(conversationId, addedBy);
    if (!isParticipant) {
      throw new Error('Permission denied: not a participant');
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
}

export const conversationService = new ConversationService();
