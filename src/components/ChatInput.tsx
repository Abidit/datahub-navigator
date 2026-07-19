'use client';

import { motion } from 'framer-motion';
import { type FormEvent, useState } from 'react';

interface ChatInputProps {
  onSubmit: (query: string) => void;
  isLoading: boolean;
}

function PulseDots() {
  return (
    <span className="flex items-center gap-1">
      {[0, 1, 2].map((dot) => (
        <motion.span
          key={dot}
          className="h-1.5 w-1.5 rounded-full bg-white"
          animate={{ opacity: [0.2, 1, 0.2] }}
          transition={{
            duration: 1,
            repeat: Number.POSITIVE_INFINITY,
            delay: dot * 0.2,
          }}
        />
      ))}
    </span>
  );
}

function SendIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M22 2 11 13" />
      <path d="M22 2 15 22 11 13 2 9z" />
    </svg>
  );
}

export function ChatInput({ onSubmit, isLoading }: ChatInputProps) {
  const [value, setValue] = useState('');

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const query = value.trim();
    if (!query || isLoading) return;
    setValue('');
    onSubmit(query);
  };

  return (
    <form onSubmit={handleSubmit} className="w-full">
      <div className="flex items-center gap-2 rounded-lg border border-[#333] bg-[#111] px-3 py-2 focus-within:border-[#555]">
        <input
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="Ask about your data stack..."
          className="min-w-0 flex-1 bg-transparent text-[13px] text-white placeholder-[#555] outline-none"
        />
        <button
          type="submit"
          disabled={isLoading}
          aria-label="Send"
          className="shrink-0 text-white transition-opacity disabled:opacity-60"
        >
          {isLoading ? <PulseDots /> : <SendIcon />}
        </button>
      </div>
    </form>
  );
}
