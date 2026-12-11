import { NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '../../../src/db/index.ts';
import { products } from '../../../src/db/schema.ts';
import { getGeminiClient } from '../../../src/lib/gemini.ts';
import { sanitizeText } from '../../../src/lib/security.ts';

export const dynamic = 'force-dynamic';

const conciergeSchema = z.object({
  message: z.string().min(2).max(600),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(1200),
      }),
    )
    .max(10)
    .optional()
    .default([]),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = conciergeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Please enter a styling inquiry.' }, { status: 400 });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return NextResponse.json(
        { error: 'AI Concierge key (GEMINI_API_KEY) is not configured on the server.' },
        { status: 503 },
      );
    }

    let catalogSummary = 'Catalog currently syncing — offer bespoke Parisian haute couture & high-jewelry consultation.';
    try {
      const catalog = await db.select().from(products);
      if (catalog.length > 0) {
        catalogSummary = catalog
          .map(
            (p) =>
              `- ${p.name} by ${p.maison} (${p.category}, $${p.price.toLocaleString()}, ${p.material}, ${p.availability}, Cert: ${p.certificateId})`,
          )
          .join('\n');
      }
    } catch (dbErr) {
      console.warn('Concierge catalog lookup skipped (database unreachable):', dbErr);
    }

    const conversationContext = parsed.data.history
      .map((m) => `${m.role === 'user' ? 'Client' : 'AURA Concierge'}: ${sanitizeText(m.content, 600)}`)
      .join('\n');

    const prompt = `${conversationContext ? conversationContext + '\n' : ''}Client: ${sanitizeText(parsed.data.message, 600)}`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction: `You are the Head Private Client Concierge for AURA — Luxury Platform (Place Vendôme, Paris). Speak with understated Parisian haute couture refinement, warmth, and precision (2–4 concise sentences). Recommend specific pieces from the current AURA catalog below when relevant, mention provenance or bespoke styling pairings, and gently invite the client to book a Private Salon viewing.\n\nCURRENT AURA CATALOG:\n${catalogSummary}`,
      },
    });

    const reply = response.text?.trim();
    if (!reply) {
      return NextResponse.json({ error: 'Concierge was unable to compose a reply.' }, { status: 502 });
    }

    return NextResponse.json({ reply });
  } catch (error) {
    console.error('AI Concierge error:', error);
    return NextResponse.json(
      { error: 'Our Private Salon Concierge is momentarily unavailable. Please try again.' },
      { status: 500 },
    );
  }
}
