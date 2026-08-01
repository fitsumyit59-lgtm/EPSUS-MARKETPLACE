import React, { useState, useRef } from 'react';
import { Send, Image as ImageIcon, Paperclip, Mic, Smile, Sparkles, X, Plus, ShoppingBag, FolderGit2, Vote, CornerDownRight, Square, Play, Trash2, Wand2 } from 'lucide-react';
import { ChatMessage } from '../../types';

interface ChatMessageComposerProps {
  inputMessage: string;
  setInputMessage: (val: string) => void;
  onSendMessage: (e: React.FormEvent) => void;
  selectedImage: string | null;
  setSelectedImage: (img: string | null) => void;
  onImageUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  fileInputRef: React.RefObject<HTMLInputElement>;
  isTyping: boolean;
  onTyping: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  replyingToMsg: ChatMessage | null;
  onCancelReply: () => void;
  onOpenPollModal: () => void;
  onOpenAiModal: () => void;
}

export const ChatMessageComposer: React.FC<ChatMessageComposerProps> = ({
  inputMessage,
  setInputMessage,
  onSendMessage,
  selectedImage,
  setSelectedImage,
  onImageUpload,
  fileInputRef,
  onTyping,
  replyingToMsg,
  onCancelReply,
  onOpenPollModal,
  onOpenAiModal,
}) => {
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const recordingTimerRef = useRef<any>(null);

  const popularEmojis = ['👍', '❤️', '🔥', '😂', '🎉', '🙌', '💯', '😊', '🙏', '👏', '🚀', '✨'];

  const handleStartVoiceRecord = () => {
    setIsRecordingVoice(true);
    setRecordingSeconds(0);
    recordingTimerRef.current = setInterval(() => {
      setRecordingSeconds((prev) => prev + 1);
    }, 1000);
  };

  const handleStopVoiceRecord = (send: boolean) => {
    clearInterval(recordingTimerRef.current);
    setIsRecordingVoice(false);
    if (send) {
      setInputMessage(`[Voice Note: ${recordingSeconds}s] 🎙️`);
    }
    setRecordingSeconds(0);
  };

  const handleSmartReply = (text: string) => {
    setInputMessage(text);
  };

  return (
    <div className="bg-zinc-950 border-t border-zinc-800/80 sticky bottom-0 z-20">
      {/* Smart Reply Suggestions Bar */}
      <div className="px-4 pt-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-400 flex items-center gap-1 shrink-0">
          <Sparkles className="w-3 h-3" /> Smart Suggestions:
        </span>
        {['Sounds good!', 'Can you share details?', 'I will check now', 'Thanks! 🙏', 'Send the file'].map((chip) => (
          <button
            key={chip}
            type="button"
            onClick={() => handleSmartReply(chip)}
            className="px-2.5 py-1 rounded-full bg-zinc-900 border border-zinc-800/80 text-zinc-300 hover:text-white hover:border-emerald-500/40 text-[11px] font-medium transition-all shrink-0"
          >
            {chip}
          </button>
        ))}
      </div>

      {/* Replying Banner */}
      {replyingToMsg && (
        <div className="px-4 pt-2.5 flex items-center justify-between bg-zinc-900/40 border-b border-zinc-800/60">
          <div className="flex items-center gap-2 text-xs text-zinc-300 min-w-0">
            <CornerDownRight className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="font-bold text-emerald-400">Replying to {replyingToMsg.senderName || 'Message'}:</span>
            <span className="truncate text-zinc-400">{replyingToMsg.text}</span>
          </div>
          <button onClick={onCancelReply} className="p-1 text-zinc-400 hover:text-white rounded-lg">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Selected Image Thumbnail Preview */}
      {selectedImage && (
        <div className="px-4 pt-2.5 flex items-center gap-3">
          <div className="relative">
            <img src={selectedImage} className="w-16 h-16 rounded-xl object-cover border border-emerald-500 shadow-md" alt="Preview" />
            <button
              onClick={() => setSelectedImage(null)}
              className="absolute -top-2 -right-2 bg-rose-500 text-white rounded-full p-0.5 shadow-md hover:scale-110 transition-transform"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <span className="text-xs text-zinc-400 font-medium">Photo attached. Ready to send.</span>
        </div>
      )}

      {/* Voice Recorder Mode Banner */}
      {isRecordingVoice ? (
        <div className="p-4 flex items-center justify-between bg-zinc-900/90 border-t border-zinc-800">
          <div className="flex items-center gap-3">
            <div className="w-3 h-3 bg-rose-500 rounded-full animate-ping"></div>
            <span className="text-xs font-bold text-white font-mono">
              Recording Voice Note: 0:{recordingSeconds < 10 ? `0${recordingSeconds}` : recordingSeconds}
            </span>
            <div className="flex items-center gap-1 h-4">
              {[40, 80, 50, 100, 70, 30, 90].map((h, i) => (
                <div key={i} style={{ height: `${h}%` }} className="w-1 bg-emerald-400 rounded-full animate-bounce" />
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => handleStopVoiceRecord(false)}
              className="p-2.5 bg-zinc-800 text-rose-400 hover:bg-rose-500/20 rounded-xl transition-colors text-xs font-bold flex items-center gap-1"
            >
              <Trash2 className="w-4 h-4" /> Cancel
            </button>
            <button
              onClick={() => handleStopVoiceRecord(true)}
              className="px-4 py-2.5 bg-emerald-500 text-zinc-950 font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-md shadow-emerald-500/20"
            >
              <Send className="w-4 h-4" /> Send Voice Note
            </button>
          </div>
        </div>
      ) : (
        /* Main Composer Area */
        <div className="p-3 sm:p-4 relative">
          {/* Emoji Popover */}
          {showEmojiPicker && (
            <div className="absolute bottom-16 left-4 bg-zinc-950 border border-zinc-800 rounded-2xl p-3 shadow-2xl z-30 w-64 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-bold text-zinc-400 border-b border-zinc-800/80 pb-1.5">
                <span>Quick Emojis</span>
                <button onClick={() => setShowEmojiPicker(false)}>✕</button>
              </div>
              <div className="grid grid-cols-6 gap-2">
                {popularEmojis.map((e) => (
                  <button
                    key={e}
                    type="button"
                    onClick={() => {
                      setInputMessage(inputMessage + e);
                      setShowEmojiPicker(false);
                    }}
                    className="p-1.5 text-lg hover:bg-zinc-900 rounded-xl transition-transform hover:scale-125 text-center"
                  >
                    {e}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Attachment Quick Menu */}
          {showAttachMenu && (
            <div className="absolute bottom-16 left-12 bg-zinc-950 border border-zinc-800 rounded-2xl p-2 shadow-2xl z-30 min-w-[180px] space-y-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  fileInputRef.current?.click();
                  setShowAttachMenu(false);
                }}
                className="w-full text-left px-3 py-2 hover:bg-zinc-900 rounded-xl text-zinc-200 flex items-center gap-2"
              >
                <ImageIcon className="w-4 h-4 text-emerald-400" />
                <span>Photo & Video Gallery</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  fileInputRef.current?.click();
                  setShowAttachMenu(false);
                }}
                className="w-full text-left px-3 py-2 hover:bg-zinc-900 rounded-xl text-zinc-200 flex items-center gap-2"
              >
                <Paperclip className="w-4 h-4 text-indigo-400" />
                <span>Document File</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onOpenPollModal();
                  setShowAttachMenu(false);
                }}
                className="w-full text-left px-3 py-2 hover:bg-zinc-900 rounded-xl text-zinc-200 flex items-center gap-2"
              >
                <Vote className="w-4 h-4 text-amber-400" />
                <span>Group Poll</span>
              </button>
            </div>
          )}

          <form onSubmit={onSendMessage} className="flex items-end gap-2 bg-zinc-900/90 border border-zinc-800 rounded-2xl p-2 focus-within:border-emerald-500/50 transition-colors shadow-inner">
            <input
              type="file"
              ref={fileInputRef}
              accept="image/*,.pdf,.doc,.docx"
              onChange={onImageUpload}
              className="hidden"
            />

            {/* Attach Plus Button */}
            <button
              type="button"
              onClick={() => setShowAttachMenu(!showAttachMenu)}
              className="p-2 text-zinc-400 hover:text-emerald-400 rounded-xl transition-colors hover:bg-zinc-800 shrink-0"
              title="Add attachment"
            >
              <Plus className="w-5 h-5" />
            </button>

            {/* Emoji Button */}
            <button
              type="button"
              onClick={() => setShowEmojiPicker(!showEmojiPicker)}
              className="p-2 text-zinc-400 hover:text-amber-400 rounded-xl transition-colors hover:bg-zinc-800 shrink-0"
              title="Emojis"
            >
              <Smile className="w-5 h-5" />
            </button>

            {/* Multiline Text Area */}
            <textarea
              rows={1}
              placeholder="Write a message... (Shift + Enter for new line)"
              value={inputMessage}
              onChange={onTyping}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  onSendMessage(e as any);
                }
              }}
              className="flex-1 bg-transparent border-none text-white focus:outline-none py-2.5 px-2 text-xs sm:text-sm resize-none max-h-32 placeholder-zinc-500"
            />

            {/* Voice Recording Button */}
            <button
              type="button"
              onClick={handleStartVoiceRecord}
              className="p-2 text-zinc-400 hover:text-rose-400 rounded-xl transition-colors hover:bg-zinc-800 shrink-0"
              title="Hold to Record Voice Note"
            >
              <Mic className="w-5 h-5" />
            </button>

            {/* AI Write Helper Button */}
            <button
              type="button"
              onClick={onOpenAiModal}
              className="p-2 text-emerald-400 hover:bg-emerald-500/10 rounded-xl transition-colors shrink-0"
              title="AI Assistant"
            >
              <Wand2 className="w-5 h-5" />
            </button>

            {/* Send Button */}
            {inputMessage?.trim() || selectedImage ? (
              <button
                type="submit"
                className="p-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl transition-all shadow-lg shadow-emerald-500/20 shrink-0 hover:scale-105"
              >
                <Send className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                className="p-2.5 bg-zinc-800 text-zinc-600 rounded-xl shrink-0 cursor-not-allowed"
              >
                <Send className="w-4 h-4 opacity-40" />
              </button>
            )}
          </form>
        </div>
      )}
    </div>
  );
};
