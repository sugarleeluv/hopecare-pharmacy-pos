"use client";

import React from "react";
import {
  User,
  Receipt,
  MessageSquareText,
  PackageCheck,
  LogOut,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

export type CustomerProfileTab =
  | "biodata"
  | "transactions"
  | "chat"
  | "orders";

interface CustomerAccountSidebarProps {
  userName: string;
  userEmail: string;
  avatarUrl?: string | null;
  initials: string;
  activeTab: CustomerProfileTab;
  onSelectTab: (tab: CustomerProfileTab) => void;
  onLogoutClick: () => void;
}

const NAV_ITEMS: Array<{
  id: CustomerProfileTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "biodata", label: "Profil Saya", icon: User },
  { id: "transactions", label: "Daftar Transaksi", icon: Receipt },
  { id: "chat", label: "Chat & Resep Apoteker", icon: MessageSquareText },
  { id: "orders", label: "Lacak Pesanan", icon: PackageCheck },
];

export function CustomerAccountSidebar({
  userName,
  userEmail,
  avatarUrl,
  initials,
  activeTab,
  onSelectTab,
  onLogoutClick,
}: CustomerAccountSidebarProps) {
  return (
    <aside className="w-full lg:w-[260px] lg:sticky lg:top-24 lg:self-start shrink-0 z-20">
      <Card className="rounded-2xl border-slate-200/90 bg-white shadow-xs overflow-hidden">
        <CardContent className="p-4 space-y-4">
          {/* Account Summary */}
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-[#0B57D0] text-white font-bold text-sm flex items-center justify-center overflow-hidden border border-blue-100 shrink-0">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={userName}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                initials
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-slate-900 truncate">
                {userName}
              </p>
              <p className="text-[11px] text-slate-500 truncate">{userEmail}</p>
            </div>
          </div>

          <Separator />

          {/* Persistent Navigation */}
          <nav aria-label="Menu Profil Akun" className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs transition-colors cursor-pointer text-left ${
                    isActive
                      ? "bg-[#EFF6FF] text-[#0B57D0] font-semibold border border-[#BFDBFE]"
                      : "text-slate-600 font-medium border border-transparent hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}

            <Separator className="my-2" />

            <button
              type="button"
              onClick={onLogoutClick}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer text-left"
            >
              <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Keluar (Logout)</span>
            </button>
          </nav>
        </CardContent>
      </Card>
    </aside>
  );
}
