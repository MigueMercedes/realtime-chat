import { messageRepository, MessageFilters } from '../repositories/message.repository.js';
import { participantRepository } from '../repositories/participant.repository.js';
import { conversationRepository } from '../repositories/conversation.repository.js';
import { Message } from '@prisma/client';
import { logger } from '../utils/logger.util.js';

export class MessageService {
  async createMessage(data: {
    conversationId: string;
    senderId: string;
    content: string;
    messageType?: string;
    replyToId?: string;
  }): Promise<Message> {
    // Validate participant
    const isParticipant = await participantRepository.isParticipant(data.conversationId, data.senderId);
    if (!isParticipant) {
      throw new Error('Permission denied: not a participant');
    }

    // Validate reply if exists
    if (data.replyToId) {
      const replyMessage = await messageRepository.findById(data.replyToId);
      if (!replyMessage || replyMessage.conversation_id !== data.conversationId) {
        throw new Error('Invalid reply: message not found or in different conversation');
      }
    }

    const message = await messageRepository.create({
      conversation_id: data.conversationId,
      sender_id: data.senderId,
      content: data.content,
      message_type: data.messageType || 'text',
      reply_to_id: data.replyToId,
    });

    // Update conversation updated_at
    await conversationRepository.update(data.conversationId, {});

    return message;
  }

  async getMessages(filters: MessageFilters, userId: string): Promise<Message[]> {
    // Validate participant
    const isParticipant = await participantRepository.isParticipant(filters.conversationId, userId);
    if (!isParticipant) {
      throw new Error('Permission denied: not a participant');
    }

    return messageRepository.findByConversationId(filters);
  }

  async updateMessage(messageId: string, userId: string, content: string): Promise<Message> {
    const message = await messageRepository.findById(messageId);
    
    if (!message) {
      throw new Error('Message not found');
    }

    if (message.sender_id !== userId) {
      throw new Error('Permission denied: not the sender');
    }

    if (message.is_deleted) {
      throw new Error('Cannot edit deleted message');
    }

    // Validate 15-minute edit limit
    const now = new Date();
    const messageAge = now.getTime() - message.created_at.getTime();
    const fifteenMinutes = 15 * 60 * 1000; // 15 minutes in milliseconds

    if (messageAge > fifteenMinutes) {
      throw new Error('Message cannot be edited after 15 minutes');
    }

    return messageRepository.update(messageId, { content });
  }

  async deleteMessage(messageId: string, userId: string): Promise<Message> {
    const message = await messageRepository.findById(messageId);
    
    if (!message) {
      throw new Error('Message not found');
    }

    if (message.sender_id !== userId) {
      throw new Error('Permission denied: not the sender');
    }

    await messageRepository.softDelete(messageId);
    
    // Return the deleted message for broadcasting
    return { ...message, is_deleted: true };
  }

  async markAsRead(conversationId: string, userId: string, messageId?: string): Promise<void> {
    const isParticipant = await participantRepository.isParticipant(conversationId, userId);
    if (!isParticipant) {
      throw new Error('Permission denied: not a participant');
    }

    await participantRepository.updateLastRead(conversationId, userId);
  }
}

export const messageService = new MessageService();
