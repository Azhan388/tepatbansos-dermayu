import { ApiError, route } from '@/lib/api';
import { requireRole } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { verifyLedgerChain } from '@/lib/ledger';
import { anchorMerkleRootOnChain, getRelayerStatus } from '@/lib/web3-anchor';

export const dynamic = 'force-dynamic';

export const GET = route(async () => {
  await requireRole('ADMIN');
  const [anchors, relayer] = await Promise.all([
    prisma.onChainAnchor.findMany({ orderBy: { createdAt: 'desc' }, take: 10 }),
    getRelayerStatus(),
  ]);
  return Response.json({ anchors, relayer });
});

export const POST = route(async () => {
  const admin = await requireRole('ADMIN');

  const logs = await prisma.auditLog.findMany({
    orderBy: { sequence: 'asc' },
    select: {
      id: true,
      sequence: true,
      createdAt: true,
      actorName: true,
      actorRole: true,
      aksi: true,
      nilaiSebelum: true,
      nilaiSesudah: true,
      alasan: true,
      isAnomali: true,
      payloadHash: true,
      prevHash: true,
      blockHash: true,
    },
  });

  if (!logs.length) {
    throw new ApiError(400, 'Belum ada blok audit untuk di-anchor ke blockchain.');
  }

  const verification = verifyLedgerChain(logs);
  if (!verification.valid) {
    throw new ApiError(
      409,
      'Rantai hash audit lokal tidak valid. Pulihkan integritas ledger terlebih dahulu sebelum anchoring on-chain.',
    );
  }

  const existing = await prisma.onChainAnchor.findFirst({
    where: { merkleRoot: verification.merkleRoot },
    orderBy: { createdAt: 'desc' },
  });
  if (existing) {
    return Response.json({
      anchored: true,
      alreadyAnchored: true,
      anchor: existing,
      message: 'Merkle Root terbaru sudah tercatat secara permanen di Base Sepolia.',
    });
  }

  const result = await anchorMerkleRootOnChain(verification.merkleRoot, verification.totalBlocks);
  if (!result.anchored) {
    return Response.json(
      {
        anchored: false,
        reason: result.reason,
        message: result.message,
        relayerAddress: result.relayerAddress,
        balanceEth: result.balanceEth ?? '0',
        faucetUrl: result.faucetUrl,
      },
      { status: result.reason === 'RPC_ERROR' ? 502 : 200 },
    );
  }

  const anchor = await prisma.onChainAnchor.create({
    data: {
      merkleRoot: verification.merkleRoot,
      totalBlocks: verification.totalBlocks,
      chainId: result.chainId,
      networkName: result.networkName,
      txHash: result.txHash,
      relayerAddress: result.relayerAddress,
      blockNumber: result.blockNumber,
      explorerUrl: result.explorerUrl,
      anchoredBy: admin.name,
    },
  });

  await prisma.auditLog.updateMany({
    where: { anchorTxHash: null },
    data: { anchorTxHash: result.txHash },
  });

  return Response.json({
    anchored: true,
    alreadyAnchored: false,
    anchor,
    message: `Merkle Root (${verification.totalBlocks} blok) berhasil di-anchor ke ${result.networkName} blok #${result.blockNumber}.`,
  });
});
