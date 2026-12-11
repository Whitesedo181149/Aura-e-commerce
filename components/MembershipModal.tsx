'use client';

import React from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import { Award, KeyRound, LogOut, ShieldCheck, X } from 'lucide-react';
import { useAura } from './AuraProvider';
import { formatUsd } from '../lib/utils';

export function MembershipModal() {
  const {
    isMembershipOpen,
    closeMembership,
    firebaseUser,
    memberProfile,
    memberOrders,
    handleGoogleSignIn,
    handleSignOut,
  } = useAura();

  return (
    <AnimatePresence>
      {isMembershipOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[85] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={closeMembership}
        >
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 18 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg border border-[#8C734B]/40 bg-[#1A1A1A] text-[#F5EFE6] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#8C734B]/25 bg-[#141414] px-6 py-5">
              <div>
                <div className="text-[10px] tracking-[0.24em] text-[#D4AF37] uppercase">
                  PRIVATE CLIENTELE
                </div>
                <h2 className="font-editorial mt-1 text-2xl tracking-[0.14em]">
                  AURA PRIVÉ MEMBERSHIP
                </h2>
              </div>
              <button
                type="button"
                onClick={closeMembership}
                className="p-2 text-[#A39E93] hover:text-[#F5EFE6]"
                aria-label="Close membership modal"
              >
                <X className="h-5 w-5" strokeWidth={1.25} />
              </button>
            </div>

            <div className="p-6">
              {!firebaseUser ? (
                <div className="space-y-6 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center border border-[#D4AF37]/50 bg-[#141414] text-[#D4AF37]">
                    <Award className="h-5 w-5" strokeWidth={1.25} />
                  </div>
                  <div>
                    <h3 className="font-editorial text-2xl tracking-[0.1em]">
                      ENTER THE PRIVÉ CIRCLE
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-[#A39E93]">
                      Sign in with your verified Google identity to access private vault allocations, track bespoke atelier orders, and synchronize with your dedicated stylist.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    className="w-full bg-[#D4AF37] px-6 py-3.5 text-xs font-medium tracking-[0.18em] text-[#0E0E0E] transition-colors hover:bg-[#e1be4c]"
                  >
                    SIGN IN WITH GOOGLE
                  </button>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="border border-[#D4AF37]/40 bg-[#141414] p-5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] tracking-[0.22em] text-[#D4AF37] uppercase">
                        {memberProfile?.vipTier || 'Privé Gold'}
                      </span>
                      <span className="font-luxury-mono text-[11px] text-[#A39E93]">
                        Spend: {formatUsd(memberProfile?.totalSpend ?? 0)}
                      </span>
                    </div>
                    <div className="font-editorial mt-2 text-2xl tracking-[0.06em]">
                      {memberProfile?.displayName || firebaseUser.displayName || 'Aura Member'}
                    </div>
                    <div className="mt-0.5 text-xs text-[#A39E93]">
                      {firebaseUser.email}
                    </div>
                    <div className="mt-4 border-t border-[#8C734B]/20 pt-3 text-[11px] text-[#A39E93]">
                      Assigned Stylist:{' '}
                      <span className="text-[#F5EFE6]">
                        {memberProfile?.assignedStylist || 'Camille Laurent'}
                      </span>
                    </div>
                  </div>

                  {memberOrders.length > 0 && (
                    <div>
                      <div className="text-[10px] tracking-[0.18em] text-[#8C734B] uppercase">
                        Recent Acquisitions
                      </div>
                      <div className="mt-2 space-y-2">
                        {memberOrders.slice(0, 3).map((ord) => (
                          <div
                            key={ord.orderNumber}
                            className="flex items-center justify-between border border-[#2A2A2A] bg-[#141414] px-3.5 py-2.5 text-xs"
                          >
                            <div>
                              <span className="font-luxury-mono text-[#D4AF37]">
                                {ord.orderNumber}
                              </span>
                              <span className="mx-2 text-[#8C734B]">·</span>
                              <span className="text-[#A39E93]">{ord.status}</span>
                            </div>
                            <span className="font-luxury-mono text-[#F5EFE6]">
                              {formatUsd(ord.totalAmount)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="flex w-full items-center justify-center gap-2 border border-[#8C734B]/40 py-2.5 text-[11px] tracking-[0.16em] text-[#A39E93] transition-colors hover:border-[#F5EFE6]/50 hover:text-[#F5EFE6]"
                  >
                    <LogOut className="h-3.5 w-3.5" strokeWidth={1.25} />
                    <span>SIGN OUT</span>
                  </button>
                </div>
              )}

              <div className="mt-6 grid grid-cols-2 gap-3 border-t border-[#8C734B]/20 pt-5">
                <Link
                  href="/verify"
                  onClick={closeMembership}
                  className="flex items-center justify-center gap-2 border border-[#2A2A2A] bg-[#141414] py-2.5 text-[10px] tracking-[0.16em] text-[#A39E93] transition-colors hover:border-[#D4AF37]/50 hover:text-[#D4AF37]"
                >
                  <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.25} />
                  <span>VERIFY CERTIFICATE</span>
                </Link>
                <Link
                  href="/admin"
                  onClick={closeMembership}
                  className="flex items-center justify-center gap-2 border border-[#2A2A2A] bg-[#141414] py-2.5 text-[10px] tracking-[0.16em] text-[#A39E93] transition-colors hover:border-[#D4AF37]/50 hover:text-[#D4AF37]"
                >
                  <KeyRound className="h-3.5 w-3.5" strokeWidth={1.25} />
                  <span>EXECUTIVE CONSOLE</span>
                </Link>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
