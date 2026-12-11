'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Check,
  Gift,
  Minus,
  Plus,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { useAura } from './AuraProvider';
import { formatUsd } from '../lib/utils';
import { getFirebaseIdToken } from '../src/lib/firebase';

type CheckoutStep = 'bag' | 'client' | 'delivery' | 'payment' | 'confirmed';

export function LuxuryBagDrawer() {
  const {
    cart,
    cartTotal,
    isBagOpen,
    closeBag,
    updateCartQty,
    removeFromCart,
    clearCart,
    memberProfile,
    showToast,
  } = useAura();

  const [step, setStep] = useState<CheckoutStep>('bag');
  const [packagingOption, setPackagingOption] = useState<'Obsidian Velvet Box' | 'Heritage Walnut Trunk'>(
    'Obsidian Velvet Box',
  );
  const [waxSealNote, setWaxSealNote] = useState('');
  const [insuredCourier, setInsuredCourier] = useState<'Ferrari Group Armored' | 'Malca-Amit White Glove'>(
    'Malca-Amit White Glove',
  );
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<
    'Private Bank Wire' | 'Centurion Concierge' | 'Escrow Settlement'
  >('Private Bank Wire');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<{
    orderNumber: string;
    paymentReference: string;
    totalAmount: number;
    insuredCourier: string;
    packagingOption: string;
  } | null>(null);

  const resetAndClose = () => {
    closeBag();
    if (step === 'confirmed') {
      setStep('bag');
      setConfirmedOrder(null);
    }
    setErrorMsg(null);
  };

  const handleProceedToClient = () => {
    if (!clientName && memberProfile?.displayName) setClientName(memberProfile.displayName);
    if (!clientEmail && memberProfile?.email) setClientEmail(memberProfile.email);
    setErrorMsg(null);
    setStep('client');
  };

  const handleSubmitOrder = async () => {
    setErrorMsg(null);
    if (!clientName.trim() || !clientEmail.trim() || !clientPhone.trim() || !deliveryAddress.trim()) {
      setErrorMsg('Please complete all client and discreet delivery details.');
      return;
    }

    setSubmitting(true);
    try {
      const token = await getFirebaseIdToken();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          clientName,
          clientEmail,
          clientPhone,
          deliveryAddress,
          paymentMethod,
          packagingOption,
          waxSealNote,
          insuredCourier,
          items: cart.map((item) => ({
            productId: item.product.id,
            quantity: item.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Unable to verify acquisition.');
        return;
      }

      setConfirmedOrder(data.order);
      clearCart();
      setStep('confirmed');
      showToast(`Acquisition ${data.order.orderNumber} verified`);
    } catch {
      setErrorMsg('Network interruption during white-glove verification.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isBagOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[80] flex justify-end bg-black/75 backdrop-blur-sm"
          onClick={resetAndClose}
        >
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-lg flex-col border-l border-[#8C734B]/30 bg-[#141414] text-[#F5EFE6]"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#8C734B]/25 px-6 py-5">
              <div>
                <h2 className="font-editorial text-2xl tracking-[0.14em] text-[#F5EFE6]">
                  {step === 'bag'
                    ? 'AURA ACQUISITION BAG'
                    : step === 'confirmed'
                      ? 'ACQUISITION CONFIRMED'
                      : 'WHITE-GLOVE CHECKOUT'}
                </h2>
                <p className="mt-0.5 text-[11px] tracking-[0.14em] text-[#A39E93] uppercase">
                  {step === 'bag' && `${cart.length} ${cart.length === 1 ? 'Piece' : 'Pieces'} Selected`}
                  {step === 'client' && 'Step 1 of 3 · Client Credentials'}
                  {step === 'delivery' && 'Step 2 of 3 · Discreet Armored Delivery'}
                  {step === 'payment' && 'Step 3 of 3 · Wire & Settlement Verification'}
                  {step === 'confirmed' && 'Insured Atelier Dispatch Scheduled'}
                </p>
              </div>
              <button
                type="button"
                onClick={resetAndClose}
                className="p-2 text-[#A39E93] transition-colors hover:text-[#F5EFE6]"
                aria-label="Close bag drawer"
              >
                <X className="h-5 w-5" strokeWidth={1.25} />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-6 py-6">
              {errorMsg && (
                <div className="mb-5 border border-red-500/40 bg-red-950/30 px-4 py-3 text-xs text-red-200">
                  {errorMsg}
                </div>
              )}

              {step === 'bag' && (
                <>
                  {cart.length === 0 ? (
                    <div className="flex h-64 flex-col items-center justify-center text-center">
                      <p className="font-editorial text-2xl tracking-[0.12em] text-[#F5EFE6]">
                        YOUR SALON BAG IS EMPTY
                      </p>
                      <p className="mt-2 max-w-xs text-xs leading-relaxed text-[#A39E93]">
                        Explore The Winter Edit or Maison Archives to reserve a certified piece for private delivery.
                      </p>
                      <button
                        type="button"
                        onClick={resetAndClose}
                        className="mt-6 border border-[#D4AF37]/60 px-6 py-2.5 text-[11px] tracking-[0.18em] text-[#D4AF37] transition-colors hover:bg-[#D4AF37] hover:text-[#0E0E0E]"
                      >
                        RETURN TO COLLECTIONS
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-6">
                      {/* Items */}
                      <div className="space-y-4">
                        {cart.map(({ product, quantity }) => (
                          <div
                            key={product.id}
                            className="flex gap-4 border border-[#2A2A2A] bg-[#1A1A1A] p-4"
                          >
                            <div className="relative h-24 w-24 shrink-0 overflow-hidden bg-[#121212]">
                              <Image
                                src={product.imageUrl}
                                alt={product.name}
                                fill
                                sizes="96px"
                                referrerPolicy="no-referrer"
                                className="object-cover"
                              />
                            </div>
                            <div className="flex min-w-0 flex-1 flex-col justify-between">
                              <div>
                                <div className="flex items-start justify-between gap-2">
                                  <span className="text-[10px] tracking-[0.14em] text-[#8C734B] uppercase">
                                    {product.maison}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => removeFromCart(product.id)}
                                    className="text-[#A39E93] hover:text-[#F5EFE6]"
                                    aria-label={`Remove ${product.name}`}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.25} />
                                  </button>
                                </div>
                                <h3 className="font-editorial mt-0.5 truncate text-lg text-[#F5EFE6]">
                                  {product.name}
                                </h3>
                                <p className="font-luxury-mono text-[10px] text-[#A39E93]">
                                  {product.certificateId}
                                </p>
                              </div>
                              <div className="mt-3 flex items-center justify-between">
                                <div className="flex items-center border border-[#8C734B]/30">
                                  <button
                                    type="button"
                                    onClick={() => updateCartQty(product.id, -1)}
                                    className="px-2 py-1 text-[#A39E93] hover:text-[#F5EFE6]"
                                    aria-label="Decrease quantity"
                                  >
                                    <Minus className="h-3 w-3" strokeWidth={1.25} />
                                  </button>
                                  <span className="font-luxury-mono px-3 text-xs">{quantity}</span>
                                  <button
                                    type="button"
                                    onClick={() => updateCartQty(product.id, 1)}
                                    className="px-2 py-1 text-[#A39E93] hover:text-[#F5EFE6]"
                                    aria-label="Increase quantity"
                                  >
                                    <Plus className="h-3 w-3" strokeWidth={1.25} />
                                  </button>
                                </div>
                                <span className="font-luxury-mono text-sm text-[#D4AF37]">
                                  {formatUsd(product.price * quantity)}
                                </span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Complimentary Luxury Packaging */}
                      <div className="border-t border-[#8C734B]/20 pt-5">
                        <div className="flex items-center gap-2 text-[11px] tracking-[0.16em] text-[#D4AF37] uppercase">
                          <Gift className="h-3.5 w-3.5" strokeWidth={1.25} />
                          <span>Complimentary Atelier Presentation</span>
                        </div>
                        <div className="mt-3 grid grid-cols-2 gap-3">
                          {(['Obsidian Velvet Box', 'Heritage Walnut Trunk'] as const).map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => setPackagingOption(opt)}
                              className={`border p-3 text-left text-xs transition-colors ${
                                packagingOption === opt
                                  ? 'border-[#D4AF37] bg-[#D4AF37]/10 text-[#F5EFE6]'
                                  : 'border-[#2A2A2A] bg-[#1A1A1A] text-[#A39E93] hover:border-[#8C734B]/60'
                              }`}
                            >
                              <div className="font-medium">{opt}</div>
                              <div className="mt-1 text-[10px] text-[#8C734B]">Complimentary</div>
                            </button>
                          ))}
                        </div>

                        <label className="mt-4 block">
                          <span className="text-[11px] tracking-[0.12em] text-[#A39E93] uppercase">
                            Personalized Wax-Seal Note (Optional)
                          </span>
                          <textarea
                            rows={2}
                            maxLength={400}
                            value={waxSealNote}
                            onChange={(e) => setWaxSealNote(e.target.value)}
                            placeholder="Hand-inscribed on cream cotton card and sealed in antique gold wax..."
                            className="mt-2 w-full border border-[#2A2A2A] bg-[#1A1A1A] px-3.5 py-2.5 text-xs text-[#F5EFE6] placeholder-[#A39E93]/60 focus:border-[#D4AF37] focus:outline-none"
                          />
                        </label>
                      </div>

                      {/* Insured Courier Selection */}
                      <div className="border-t border-[#8C734B]/20 pt-5">
                        <div className="flex items-center gap-2 text-[11px] tracking-[0.16em] text-[#D4AF37] uppercase">
                          <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.25} />
                          <span>Insured White-Glove Courier</span>
                        </div>
                        <div className="mt-3 grid grid-cols-1 gap-2.5">
                          {(['Malca-Amit White Glove', 'Ferrari Group Armored'] as const).map((c) => (
                            <button
                              key={c}
                              type="button"
                              onClick={() => setInsuredCourier(c)}
                              className={`flex items-center justify-between border px-4 py-3 text-xs transition-colors ${
                                insuredCourier === c
                                  ? 'border-[#D4AF37] bg-[#D4AF37]/10 text-[#F5EFE6]'
                                  : 'border-[#2A2A2A] bg-[#1A1A1A] text-[#A39E93] hover:border-[#8C734B]/60'
                              }`}
                            >
                              <span>{c}</span>
                              <span className="text-[10px] tracking-[0.12em] text-[#D4AF37]">
                                FULL LLOYD&apos;S COVERAGE
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </>
              )}

              {step === 'client' && (
                <div className="space-y-4">
                  <label className="block">
                    <span className="text-[11px] tracking-[0.14em] text-[#A39E93] uppercase">
                      Full Legal Name
                    </span>
                    <input
                      type="text"
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      placeholder="Claire Montgomery"
                      className="mt-2 w-full border border-[#2A2A2A] bg-[#1A1A1A] px-4 py-3 text-sm text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] tracking-[0.14em] text-[#A39E93] uppercase">
                      Private Email Address
                    </span>
                    <input
                      type="email"
                      value={clientEmail}
                      onChange={(e) => setClientEmail(e.target.value)}
                      placeholder="claire@private-office.ch"
                      className="mt-2 w-full border border-[#2A2A2A] bg-[#1A1A1A] px-4 py-3 text-sm text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] tracking-[0.14em] text-[#A39E93] uppercase">
                      Direct Mobile / Concierge Line
                    </span>
                    <input
                      type="tel"
                      value={clientPhone}
                      onChange={(e) => setClientPhone(e.target.value)}
                      placeholder="+41 22 819 4892"
                      className="mt-2 w-full border border-[#2A2A2A] bg-[#1A1A1A] px-4 py-3 text-sm text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </label>
                </div>
              )}

              {step === 'delivery' && (
                <div className="space-y-4">
                  <label className="block">
                    <span className="text-[11px] tracking-[0.14em] text-[#A39E93] uppercase">
                      Discreet Delivery Residence or Vault Address
                    </span>
                    <textarea
                      rows={3}
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder="14 Place Vendôme, Suite 4B, 75001 Paris, France"
                      className="mt-2 w-full border border-[#2A2A2A] bg-[#1A1A1A] px-4 py-3 text-sm text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </label>
                  <div className="border border-[#8C734B]/30 bg-[#1A1A1A] p-4 text-xs leading-relaxed text-[#A39E93]">
                    <div className="text-[#D4AF37] tracking-[0.12em] uppercase">
                      Armored Chain-of-Custody Protocol
                    </div>
                    <p className="mt-1.5">
                      Your piece will be hand-delivered by <strong className="text-[#F5EFE6]">{insuredCourier}</strong> in an unmarked security case containing your <strong className="text-[#F5EFE6]">{packagingOption}</strong> and NFC authenticity dossier. Signature and photo ID verification are required upon handover.
                    </p>
                  </div>
                </div>
              )}

              {step === 'payment' && (
                <div className="space-y-4">
                  <div className="text-[11px] tracking-[0.14em] text-[#A39E93] uppercase">
                    Select Settlement Instrument
                  </div>
                  {(
                    [
                      {
                        id: 'Private Bank Wire',
                        desc: 'Direct IBAN / SWIFT settlement through Banque Privée de Paris',
                      },
                      {
                        id: 'Centurion Concierge',
                        desc: 'Verified private card authorization with concierge confirmation',
                      },
                      {
                        id: 'Escrow Settlement',
                        desc: 'Sotheby’s / Geneva Private Vault third-party escrow release',
                      },
                    ] as const
                  ).map((method) => (
                    <button
                      key={method.id}
                      type="button"
                      onClick={() => setPaymentMethod(method.id)}
                      className={`w-full border p-4 text-left transition-colors ${
                        paymentMethod === method.id
                          ? 'border-[#D4AF37] bg-[#D4AF37]/10'
                          : 'border-[#2A2A2A] bg-[#1A1A1A] hover:border-[#8C734B]/60'
                      }`}
                    >
                      <div className="text-xs font-medium tracking-[0.12em] text-[#F5EFE6] uppercase">
                        {method.id}
                      </div>
                      <div className="mt-1 text-xs text-[#A39E93]">{method.desc}</div>
                    </button>
                  ))}

                  <div className="mt-4 border-t border-[#8C734B]/20 pt-4 text-xs text-[#A39E93] space-y-2">
                    <div className="flex justify-between">
                      <span>Client</span>
                      <span className="text-[#F5EFE6]">{clientName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Presentation</span>
                      <span className="text-[#F5EFE6]">{packagingOption}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Courier</span>
                      <span className="text-[#F5EFE6]">{insuredCourier}</span>
                    </div>
                    <div className="flex justify-between border-t border-[#8C734B]/20 pt-2 text-sm text-[#F5EFE6]">
                      <span>Total Acquisition</span>
                      <span className="font-luxury-mono text-[#D4AF37]">
                        {formatUsd(cartTotal)}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {step === 'confirmed' && confirmedOrder && (
                <div className="py-6 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center border border-[#D4AF37] bg-[#D4AF37]/10 text-[#D4AF37]">
                    <Check className="h-6 w-6" strokeWidth={1.25} />
                  </div>
                  <h3 className="font-editorial mt-5 text-3xl tracking-[0.12em] text-[#F5EFE6]">
                    THANK YOU
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#A39E93]">
                    Your bespoke acquisition has been registered with our Place Vendôme concierge desk.
                  </p>
                  <div className="mt-6 space-y-3 border border-[#8C734B]/30 bg-[#1A1A1A] p-5 text-left text-xs">
                    <div className="flex justify-between">
                      <span className="text-[#A39E93]">Order Reference</span>
                      <span className="font-luxury-mono text-[#D4AF37]">
                        {confirmedOrder.orderNumber}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#A39E93]">Settlement Reference</span>
                      <span className="font-luxury-mono text-[#F5EFE6]">
                        {confirmedOrder.paymentReference}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#A39E93]">Presentation</span>
                      <span className="text-[#F5EFE6]">{confirmedOrder.packagingOption}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#A39E93]">Courier</span>
                      <span className="text-[#F5EFE6]">{confirmedOrder.insuredCourier}</span>
                    </div>
                    <div className="flex justify-between border-t border-[#8C734B]/20 pt-3 text-sm">
                      <span className="text-[#A39E93]">Verified Total</span>
                      <span className="font-luxury-mono text-[#D4AF37]">
                        {formatUsd(confirmedOrder.totalAmount)}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Footer Actions */}
            {cart.length > 0 && step !== 'confirmed' && (
              <div className="border-t border-[#8C734B]/25 bg-[#111111] px-6 py-5">
                <div className="mb-4 flex items-center justify-between text-sm">
                  <span className="text-xs tracking-[0.14em] text-[#A39E93] uppercase">
                    Estimated Total (Insured Delivery Included)
                  </span>
                  <span className="font-luxury-mono text-lg text-[#D4AF37]">
                    {formatUsd(cartTotal)}
                  </span>
                </div>

                {step === 'bag' && (
                  <button
                    type="button"
                    onClick={handleProceedToClient}
                    className="flex w-full items-center justify-center gap-2 bg-[#D4AF37] px-6 py-3.5 text-xs font-medium tracking-[0.18em] text-[#0E0E0E] transition-colors hover:bg-[#e1be4c]"
                  >
                    <span>PROCEED TO WHITE-GLOVE CHECKOUT</span>
                    <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                )}

                {step === 'client' && (
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => setStep('bag')}
                      className="border border-[#8C734B]/40 px-5 py-3 text-xs tracking-[0.14em] text-[#A39E93] hover:text-[#F5EFE6]"
                    >
                      BACK
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!clientName.trim() || !clientEmail.trim() || !clientPhone.trim()) {
                          setErrorMsg('Please complete your name, email, and phone number.');
                          return;
                        }
                        setErrorMsg(null);
                        setStep('delivery');
                      }}
                      className="flex-1 bg-[#D4AF37] px-6 py-3 text-xs font-medium tracking-[0.18em] text-[#0E0E0E] hover:bg-[#e1be4c]"
                    >
                      CONTINUE TO DELIVERY
                    </button>
                  </div>
                )}

                {step === 'delivery' && (
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => setStep('client')}
                      className="border border-[#8C734B]/40 px-5 py-3 text-xs tracking-[0.14em] text-[#A39E93] hover:text-[#F5EFE6]"
                    >
                      BACK
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (deliveryAddress.trim().length < 8) {
                          setErrorMsg('Please enter a full discreet delivery address.');
                          return;
                        }
                        setErrorMsg(null);
                        setStep('payment');
                      }}
                      className="flex-1 bg-[#D4AF37] px-6 py-3 text-xs font-medium tracking-[0.18em] text-[#0E0E0E] hover:bg-[#e1be4c]"
                    >
                      CONTINUE TO SETTLEMENT
                    </button>
                  </div>
                )}

                {step === 'payment' && (
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => setStep('delivery')}
                      disabled={submitting}
                      className="border border-[#8C734B]/40 px-5 py-3 text-xs tracking-[0.14em] text-[#A39E93] hover:text-[#F5EFE6]"
                    >
                      BACK
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleSubmitOrder}
                      className="flex-1 bg-[#D4AF37] px-6 py-3 text-xs font-medium tracking-[0.18em] text-[#0E0E0E] hover:bg-[#e1be4c] disabled:opacity-60"
                    >
                      {submitting ? 'VERIFYING ACQUISITION...' : 'CONFIRM ACQUISITION'}
                    </button>
                  </div>
                )}
              </div>
            )}

            {step === 'confirmed' && (
              <div className="border-t border-[#8C734B]/25 bg-[#111111] px-6 py-5">
                <button
                  type="button"
                  onClick={resetAndClose}
                  className="w-full border border-[#D4AF37] px-6 py-3 text-xs tracking-[0.18em] text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#0E0E0E]"
                >
                  RETURN TO AURA SALON
                </button>
              </div>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
