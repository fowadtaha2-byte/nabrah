"use client";

import React from "react";
import { Home, MessageCircle, Users, User } from "lucide-react";

export type NavTab = "feed" | "friends" | "chats" | "profile";

const ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "feed", label: "الصفحة", icon: Home },
  { id: "friends", label: "أصدقاء", icon: Users },
  { id: "chats", label: "محادثات", icon: MessageCircle },
  { id: "profile", label: "ملفي", icon: User },
];

export interface BottomNavProps {
  active: NavTab | "search";
  onChange: React.Dispatch<React.SetStateAction<NavTab | "search">> | ((tab: NavTab) => void);
  unreadChats?: number;
  pendingRequests?: number;
}

export default function BottomNav({
  active,
  onChange,
  unreadChats = 0,
  pendingRequests = 0,
}: BottomNavProps) {
  return (
    <nav
      dir="rtl"
      className="fixed bottom-0 inset-x-0 z-40 border-t border-white/10 bg-[#120b1f]/95 backdrop-blur-md"
    >
      <div className="mx-auto flex max-w-xl items-center justify-around px-2 py-2">
        {ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = active === id;
          const badge =
            id === "chats" ? unreadChats : id === "friends" ? pendingRequests : 0;

          return (
            <button
              key={id}
              type="button"
              onClick={() => onChange(id)}
              className={`relative flex flex-col items-center gap-1 rounded-2xl px-4 py-1.5 text-xs transition ${
                isActive
                  ? "bg-purple-600/25 text-purple-200 font-semibold"
                  : "text-white/65 hover:text-white"
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{label}</span>
              {badge > 0 && (
                <span className="absolute -top-0.5 left-2 min-w-[18px] rounded-full bg-purple-500 px-1 text-[10px] font-bold text-white">
                  {badge > 99 ? "99+" : badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
