import type { ChatAttachment, ChatMessage, ChatSession, ScriptTemplate, VideoSuggestion, ViralVideo } from "@prisma/client";

export type ChatMessageWithAttachments = ChatMessage & {
  attachments: ChatAttachment[];
};

export type ChatSessionWithMessages = ChatSession & {
  template: ScriptTemplate | null;
  suggestion?: (VideoSuggestion & { viralVideo: ViralVideo | null }) | null;
  messages: ChatMessageWithAttachments[];
};

export type ViralVideoWithSuggestions = ViralVideo & {
  suggestions: VideoSuggestion[];
};

export type VideoSuggestionWithVideo = VideoSuggestion & {
  viralVideo: ViralVideo | null;
};

export type ActionState = {
  ok: boolean;
  message: string;
};
