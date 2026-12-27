import { z } from 'zod';
import { ApiError, json, route } from '@/lib/api';
import { requireRole } from '@/lib/auth';
import {
  anchorMerkleRoot,
  computeBlockHash,
  computePayloadHash,
  GENESIS_HASH,
  verifyLedgerChain,
} from '@/lib/ledger';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

const actionSchema = z.strictObject({
  action: z.enum(['anchor', 'tamper_demo', 'restore_demo']),
});

export const GET = route(async (_req: Request) => {
  await requireRole('ADMIN');
  const blocks = await prisma.auditLog.findMany({ orderBy: { sequence: 'asc' } });
  const verification = verifyLedgerChain(blocks);
  return Response.json({ data: verification });
});

export const POST = route(async (req: Request) => {
  await requireRole('ADMIN');
  const { action } = actionSchema.parse(await json(req));

  if (action === 'anchor') {
    const blocks = await prisma.auditLog.findMany({ orderBy: { sequence: 'asc' } });
    const verification = verifyLedgerChain(blocks);
    if (!verification.valid) {
      throw new ApiError(409, 'Rantai audit sedang rusak. Pulihkan atau investigasi sebelum melakukan Anchor.');
    }
    const receipt = await anchorMerkleRoot(verification.merkleRoot);
    const latest = blocks[blocks.length - 1];
    if (latest) {
      await prisma.auditLog.update({
        where: { id: latest.id },
        data: { anchorTxHash: receipt.txHash },
      });
    }
    return Response.json({ data: { verification, receipt } });
  }

  const demoAllowed = process.env.NODE_ENV === 'development' || process.env.DEMO_MODE === 'true';
  if ((action === 'tamper_demo' || action === 'restore_demo') && !demoAllowed) {
    throw new ApiError(403, 'Simulasi tamper demo hanya aktif pada mode demo atau pengembangan.');
  }

  if (action === 'tamper_demo') {
    const target = await prisma.auditLog.findFirst({ orderBy: { sequence: 'asc' } });
    if (!target) throw new ApiError(404, 'Belum ada blok audit untuk disimulasikan.');
    // Simulasi oknum mengubah langsung 1 kolom di DB tanpa memperbarui segel blockHash.
    await prisma.auditLog.update({
      where: { id: target.id },
      data: {
        alasan: `${target.alasan} [DIUBAH DIAM-DIAM OLEH OKNUM]`,
      },
    });
    const blocks = await prisma.auditLog.findMany({ orderBy: { sequence: 'asc' } });
    return Response.json({ data: verifyLedgerChain(blocks) });
  }

  // restore_demo: bersihkan teks tamper demo dan rekonstruksi hash valid
  // Gunakan array batch $transaction (bukan interactive loop) agar tidak pernah timeout 5 detik di serverless Postgres.
  const blocks = await prisma.auditLog.findMany({ orderBy: { sequence: 'asc' } });
  let prevHash = GENESIS_HASH;
  const ops = blocks.map((block) => {
    const cleanAlasan = block.alasan.replace(/\s*\[DIUBAH DIAM-DIAM OLEH OKNUM\]/g, '');
    const payloadHash = computePayloadHash({
      actorName: block.actorName,
      actorRole: block.actorRole,
      aksi: block.aksi,
      nilaiSebelum: block.nilaiSebelum,
      nilaiSesudah: block.nilaiSesudah,
      alasan: cleanAlasan,
      isAnomali: block.isAnomali,
    });
    const blockHash = computeBlockHash({
      prevHash,
      createdAtIso: block.createdAt.toISOString(),
      actorRole: block.actorRole,
      aksi: block.aksi,
      payloadHash,
    });
    const op = prisma.auditLog.update({
      where: { id: block.id },
      data: { alasan: cleanAlasan, payloadHash, prevHash, blockHash },
    });
    prevHash = blockHash;
    return op;
  });

  if (ops.length > 0) {
    await prisma.$transaction(ops);
  }

  const restored = await prisma.auditLog.findMany({ orderBy: { sequence: 'asc' } });
  return Response.json({ data: verifyLedgerChain(restored) });
});
