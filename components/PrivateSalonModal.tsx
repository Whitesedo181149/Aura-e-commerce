'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Calendar,
  Check,
  MapPin,
  MessageSquare,
  Send,
  Video,
  X,
} from 'lucide-react';
import { useAura } from './AuraProvider';
import { getFirebaseIdToken } from '../src/lib/firebase';

const BOUTIQUES = [
  'Place Vendôme, Paris',
  'Via Montenapoleone, Milan',
  'Mayfair, London',
  'Fifth Avenue, New York',
];

const TIME_SLOTS = ['10:30 CET', '13:00 CET', '15:30 CET', '18:00 CET'];

export function PrivateSalonModal() {
  const {
    isSalonOpen,
    closeSalon,
    salonPresetProduct,
    salonInitialTab,
    memberProfile,
    showToast,
  } = useAura();

  return (
    <AnimatePresence>
      {isSalonOpen && (
        <PrivateSalonModalBody
          key={`${salonInitialTab}-${salonPresetProduct || 'default'}-${memberProfile?.email || 'guest'}`}
          closeSalon={closeSalon}
          salonPresetProduct={salonPresetProduct}
          salonInitialTab={salonInitialTab}
          memberDisplayName={memberProfile?.displayName || ''}
          memberEmail={memberProfile?.email || ''}
          showToast={showToast}
        />
      )}
    </AnimatePresence>
  );
}

function PrivateSalonModalBody({
  closeSalon,
  salonPresetProduct,
  salonInitialTab,
  memberDisplayName,
  memberEmail,
  showToast,
}: {
  closeSalon: () => void;
  salonPresetProduct: string | null;
  salonInitialTab: 'booking' | 'concierge';
  memberDisplayName: string;
  memberEmail: string;
  showToast: (msg: string) => void;
}) {
  const [activeTab, setActiveTab] = useState<'booking' | 'concierge'>(salonInitialTab);
  const [salonType, setSalonType] = useState<'In-Person Boutique Viewing' | 'Virtual Video Salon'>(
    'In-Person Boutique Viewing',
  );
  const [boutiqueLocation, setBoutiqueLocation] = useState(BOUTIQUES[0]);
  const [preferredDate, setPreferredDate] = useState('2026-12-22');
  const [preferredTime, setPreferredTime] = useState(TIME_SLOTS[1]);
  const [clientName, setClientName] = useState(memberDisplayName);
  const [clientEmail, setClientEmail] = useState(memberEmail);
  const [clientPhone, setClientPhone] = useState('');
  const [productName, setProductName] = useState(
    salonPresetProduct || 'The Winter Edit — Curated Private Viewing',
  );
  const [stylingNotes, setStylingNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [confirmedRef, setConfirmedRef] = useState<string | null>(null);

  // AI Concierge state
  const [chatMessages, setChatMessages] = useState<Array<{ role: 'user' | 'assistant'; content: string }>>([
    {
      role: 'assistant',
      content:
        'Bienvenue à l’Atelier AURA. I am your Private Client Concierge. Whether you are seeking a Place Vendôme emerald masterpiece, archival evening tailoring, or a private viewing itinerary, how may I assist you today?',
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);

  const handleBookAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    setBookingError(null);
    if (!clientName.trim() || !clientEmail.trim() || !clientPhone.trim()) {
      setBookingError('Please enter your name, email, and direct concierge line.');
      return;
    }

    setSubmitting(true);
    try {
      const token = await getFirebaseIdToken();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch('/api/appointments', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          clientName,
          clientEmail,
          clientPhone,
          salonType,
          boutiqueLocation:
            salonType === 'Virtual Video Salon' ? 'Private Encrypted Video' : boutiqueLocation,
          preferredDate,
          preferredTime,
          productName: productName || 'General Winter Edit Private Viewing',
          stylingNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBookingError(data.error || 'Unable to confirm salon reservation.');
        return;
      }

      setConfirmedRef(data.appointment.referenceCode);
      showToast(`Private Salon reserved (${data.appointment.referenceCode})`);
    } catch {
      setBookingError('Network error while reserving your appointment.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendConcierge = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text || chatLoading) return;

    const nextHistory = [...chatMessages, { role: 'user' as const, content: text }];
    setChatMessages(nextHistory);
    setChatInput('');
    setChatLoading(true);

    try {
      const res = await fetch('/api/concierge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history: chatMessages.slice(-6),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setChatMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            content:
              data.error ||
              'Our Concierge desk is temporarily attending a private viewing. Please schedule an appointment directly via the Salon Reservation tab.',
          },
        ]);
        return;
      }
      setChatMessages((prev) => [...prev, { role: 'assistant', content: data.reply }]);
    } catch {
      setChatMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: 'Connection interrupted. Please try sending your styling inquiry again.',
        },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[85] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={closeSalon}
    >
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden border border-[#8C734B]/40 bg-[#1A1A1A] text-[#F5EFE6] shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#8C734B]/25 bg-[#141414] px-6 py-5">
              <div>
                <div className="text-[10px] tracking-[0.24em] text-[#D4AF37] uppercase">
                  AURA PRIVÉ · GLOBAL CONCIERGE
                </div>
                <h2 className="font-editorial mt-1 text-2xl tracking-[0.12em] text-[#F5EFE6] sm:text-3xl">
                  PRIVATE SALON & STYLING DESK
                </h2>
              </div>
              <button
                type="button"
                onClick={closeSalon}
                className="p-2 text-[#A39E93] transition-colors hover:text-[#F5EFE6]"
                aria-label="Close private salon modal"
              >
                <X className="h-5 w-5" strokeWidth={1.25} />
              </button>
            </div>

            {/* Segmented Mode Switch */}
            <div className="flex border-b border-[#8C734B]/20 bg-[#141414] px-6">
              <button
                type="button"
                onClick={() => setActiveTab('booking')}
                className={`flex items-center gap-2 border-b-2 px-4 py-3.5 text-[11px] tracking-[0.16em] uppercase transition-colors ${
                  activeTab === 'booking'
                    ? 'border-[#D4AF37] text-[#D4AF37]'
                    : 'border-transparent text-[#A39E93] hover:text-[#F5EFE6]'
                }`}
              >
                <Calendar className="h-3.5 w-3.5" strokeWidth={1.25} />
                <span>Book Private Viewing</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('concierge')}
                className={`flex items-center gap-2 border-b-2 px-4 py-3.5 text-[11px] tracking-[0.16em] uppercase transition-colors ${
                  activeTab === 'concierge'
                    ? 'border-[#D4AF37] text-[#D4AF37]'
                    : 'border-transparent text-[#A39E93] hover:text-[#F5EFE6]'
                }`}
              >
                <MessageSquare className="h-3.5 w-3.5" strokeWidth={1.25} />
                <span>AI Styling Concierge</span>
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-6">
              {activeTab === 'booking' && (
                <>
                  {confirmedRef ? (
                    <div className="py-10 text-center">
                      <div className="mx-auto flex h-14 w-14 items-center justify-center border border-[#D4AF37] bg-[#D4AF37]/10 text-[#D4AF37]">
                        <Check className="h-6 w-6" strokeWidth={1.25} />
                      </div>
                      <h3 className="font-editorial mt-5 text-3xl tracking-[0.12em]">
                        INVITATION REGISTERED
                      </h3>
                      <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-[#A39E93]">
                        Your dedicated Head Stylist will confirm private security clearance and dossier preparation shortly.
                      </p>
                      <div className="mx-auto mt-6 max-w-sm border border-[#8C734B]/30 bg-[#141414] p-4 text-xs space-y-2">
                        <div className="flex justify-between">
                          <span className="text-[#A39E93]">Reference Code</span>
                          <span className="font-luxury-mono text-[#D4AF37]">{confirmedRef}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#A39E93]">Format</span>
                          <span>{salonType}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#A39E93]">Date & Time</span>
                          <span className="font-luxury-mono">
                            {preferredDate} · {preferredTime}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={closeSalon}
                        className="mt-8 border border-[#D4AF37] px-8 py-3 text-[11px] tracking-[0.18em] text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#0E0E0E]"
                      >
                        RETURN TO STOREFRONT
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleBookAppointment} className="space-y-5">
                      {bookingError && (
                        <div className="border border-red-500/40 bg-red-950/30 px-4 py-3 text-xs text-red-200">
                          {bookingError}
                        </div>
                      )}

                      {/* Salon Format */}
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <button
                          type="button"
                          onClick={() => setSalonType('In-Person Boutique Viewing')}
                          className={`flex items-start gap-3 border p-4 text-left transition-colors ${
                            salonType === 'In-Person Boutique Viewing'
                              ? 'border-[#D4AF37] bg-[#D4AF37]/10'
                              : 'border-[#2A2A2A] bg-[#141414] hover:border-[#8C734B]/60'
                          }`}
                        >
                          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#D4AF37]" strokeWidth={1.25} />
                          <div>
                            <div className="text-xs font-medium tracking-[0.1em] uppercase">
                              In-Person Boutique
                            </div>
                            <div className="mt-1 text-[11px] text-[#A39E93]">
                              Private suite with champagne service & gemologist
                            </div>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSalonType('Virtual Video Salon')}
                          className={`flex items-start gap-3 border p-4 text-left transition-colors ${
                            salonType === 'Virtual Video Salon'
                              ? 'border-[#D4AF37] bg-[#D4AF37]/10'
                              : 'border-[#2A2A2A] bg-[#141414] hover:border-[#8C734B]/60'
                          }`}
                        >
                          <Video className="mt-0.5 h-4 w-4 shrink-0 text-[#D4AF37]" strokeWidth={1.25} />
                          <div>
                            <div className="text-xs font-medium tracking-[0.1em] uppercase">
                              Virtual Video Salon
                            </div>
                            <div className="mt-1 text-[11px] text-[#A39E93]">
                              Encrypted 4K macro showcase from Place Vendôme
                            </div>
                          </div>
                        </button>
                      </div>

                      {salonType === 'In-Person Boutique Viewing' && (
                        <div>
                          <label className="text-[11px] tracking-[0.14em] text-[#A39E93] uppercase">
                            Select Private Maison Location
                          </label>
                          <div className="mt-2 grid grid-cols-2 gap-2">
                            {BOUTIQUES.map((loc) => (
                              <button
                                key={loc}
                                type="button"
                                onClick={() => setBoutiqueLocation(loc)}
                                className={`border px-3 py-2 text-xs transition-colors ${
                                  boutiqueLocation === loc
                                    ? 'border-[#D4AF37] bg-[#D4AF37]/10 text-[#F5EFE6]'
                                    : 'border-[#2A2A2A] bg-[#141414] text-[#A39E93]'
                                }`}
                              >
                                {loc}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <label className="block">
                          <span className="text-[11px] tracking-[0.14em] text-[#A39E93] uppercase">
                            Preferred Date
                          </span>
                          <input
                            type="date"
                            required
                            value={preferredDate}
                            onChange={(e) => setPreferredDate(e.target.value)}
                            className="font-luxury-mono mt-2 w-full border border-[#2A2A2A] bg-[#141414] px-3.5 py-2.5 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                          />
                        </label>
                        <div>
                          <span className="text-[11px] tracking-[0.14em] text-[#A39E93] uppercase">
                            Preferred Time Slot
                          </span>
                          <div className="mt-2 grid grid-cols-2 gap-2">
                            {TIME_SLOTS.map((slot) => (
                              <button
                                key={slot}
                                type="button"
                                onClick={() => setPreferredTime(slot)}
                                className={`font-luxury-mono border py-2 text-[11px] transition-colors ${
                                  preferredTime === slot
                                    ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#D4AF37]'
                                    : 'border-[#2A2A2A] bg-[#141414] text-[#A39E93]'
                                }`}
                              >
                                {slot}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <label className="block">
                          <span className="text-[11px] tracking-[0.14em] text-[#A39E93] uppercase">
                            Your Name
                          </span>
                          <input
                            type="text"
                            required
                            value={clientName}
                            onChange={(e) => setClientName(e.target.value)}
                            placeholder="Lady Victoria K."
                            className="mt-2 w-full border border-[#2A2A2A] bg-[#141414] px-3.5 py-2.5 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                          />
                        </label>
                        <label className="block">
                          <span className="text-[11px] tracking-[0.14em] text-[#A39E93] uppercase">
                            Email
                          </span>
                          <input
                            type="email"
                            required
                            value={clientEmail}
                            onChange={(e) => setClientEmail(e.target.value)}
                            placeholder="client@office.com"
                            className="mt-2 w-full border border-[#2A2A2A] bg-[#141414] px-3.5 py-2.5 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                          />
                        </label>
                        <label className="block">
                          <span className="text-[11px] tracking-[0.14em] text-[#A39E93] uppercase">
                            Direct Phone
                          </span>
                          <input
                            type="tel"
                            required
                            value={clientPhone}
                            onChange={(e) => setClientPhone(e.target.value)}
                            placeholder="+33 6 12 34 56 78"
                            className="mt-2 w-full border border-[#2A2A2A] bg-[#141414] px-3.5 py-2.5 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                          />
                        </label>
                      </div>

                      <label className="block">
                        <span className="text-[11px] tracking-[0.14em] text-[#A39E93] uppercase">
                          Piece(s) of Interest
                        </span>
                        <input
                          type="text"
                          value={productName}
                          onChange={(e) => setProductName(e.target.value)}
                          className="mt-2 w-full border border-[#2A2A2A] bg-[#141414] px-3.5 py-2.5 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                        />
                      </label>

                      <label className="block">
                        <span className="text-[11px] tracking-[0.14em] text-[#A39E93] uppercase">
                          Styling Preferences & Hospitality Notes
                        </span>
                        <textarea
                          rows={2}
                          value={stylingNotes}
                          onChange={(e) => setStylingNotes(e.target.value)}
                          placeholder="Sizing preferences, occasion details, gemstone interests, or hospitality requests..."
                          className="mt-2 w-full border border-[#2A2A2A] bg-[#141414] px-3.5 py-2.5 text-xs text-[#F5EFE6] placeholder-[#A39E93]/60 focus:border-[#D4AF37] focus:outline-none"
                        />
                      </label>

                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full bg-[#D4AF37] py-3.5 text-xs font-medium tracking-[0.2em] text-[#0E0E0E] transition-colors hover:bg-[#e1be4c] disabled:opacity-60"
                      >
                        {submitting ? 'RESERVING PRIVATE SUITE...' : 'REQUEST PRIVATE SALON APPOINTMENT'}
                      </button>
                    </form>
                  )}
                </>
              )}

              {activeTab === 'concierge' && (
                <div className="flex h-[420px] flex-col">
                  <div className="flex-1 space-y-4 overflow-y-auto pr-1">
                    {chatMessages.map((msg, idx) => (
                      <div
                        key={idx}
                        className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[85%] px-4 py-3 text-xs leading-relaxed ${
                            msg.role === 'user'
                              ? 'border border-[#D4AF37]/40 bg-[#D4AF37]/15 text-[#F5EFE6]'
                              : 'border border-[#2A2A2A] bg-[#141414] text-[#F5EFE6]/90'
                          }`}
                        >
                          <div className="mb-1 text-[9px] tracking-[0.18em] text-[#8C734B] uppercase">
                            {msg.role === 'user' ? 'Client' : 'AURA Head Concierge'}
                          </div>
                          <p>{msg.content}</p>
                        </div>
                      </div>
                    ))}
                    {chatLoading && (
                      <div className="flex justify-start">
                        <div className="border border-[#2A2A2A] bg-[#141414] px-4 py-3 text-xs text-[#A39E93]">
                          Consulting the Place Vendôme archive...
                        </div>
                      </div>
                    )}
                  </div>

                  <form
                    onSubmit={handleSendConcierge}
                    className="mt-4 flex items-center gap-2 border-t border-[#8C734B]/20 pt-4"
                  >
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="Ask about Winter Edit pairings, emerald provenance, or bespoke tailoring..."
                      className="flex-1 border border-[#2A2A2A] bg-[#141414] px-4 py-3 text-xs text-[#F5EFE6] placeholder-[#A39E93]/60 focus:border-[#D4AF37] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={chatLoading || !chatInput.trim()}
                      className="flex items-center gap-2 bg-[#D4AF37] px-5 py-3 text-xs font-medium tracking-[0.14em] text-[#0E0E0E] hover:bg-[#e1be4c] disabled:opacity-50"
                      aria-label="Send message to AI Concierge"
                    >
                      <Send className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>SEND</span>
                    </button>
                  </form>
                </div>
              )}
            </div>
      </motion.div>
    </motion.div>
  );
}
