import { route } from '@/lib/api';
import { prisma } from '@/lib/prisma';
import { scrubPii, verifyLedgerChain } from '@/lib/ledger';
import { getRelayerStatus, verifyOnChainAnchor, type OnChainVerifyResult } from '@/lib/web3-anchor';

export const dynamic = 'force-dynamic';

type OnChainMatchStatus = 'MATCHED' | 'STALE' | 'UNANCHORED' | 'BROKEN' | 'RPC_ERROR';

export const GET = route(async () => {
  const [logs, anchors, relayer] = await Promise.all([
    prisma.auditLog.findMany({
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
        anchorTxHash: true,
      },
    }),
    prisma.onChainAnchor.findMany({
      orderBy: { createdAt: 'desc' },
      take: 8,
    }),
    getRelayerStatus(),
  ]);

  const chainCheck = verifyLedgerChain(logs);

  let latestOnChainVerification: OnChainVerifyResult | null = null;
  if (anchors.length > 0) {
    latestOnChainVerification = await verifyOnChainAnchor(anchors[0].txHash, chainCheck.merkleRoot);
  }

  let matchStatus: OnChainMatchStatus = 'UNANCHORED';
  let headline = 'Menunggu Penguncian Publik Pertama';
  let detail =
    'Catatan lokal sudah utuh dan siap dikunci ke jaringan publik Base Sepolia oleh Admin Dinas agar dapat dicek otomatis oleh auditor.';
  let newBlocksSinceAnchor = 0;

  if (!chainCheck.valid) {
    matchStatus = 'BROKEN';
    headline = 'TERINDIKASI MANIPULASI DATA';
    detail =
      chainCheck.reason ||
      `Urutan catatan audit terputus di nomor #${chainCheck.brokenAtSequence ?? '?'}. Segera periksa integritas database.`;
  } else if (anchors.length > 0 && latestOnChainVerification) {
    if (latestOnChainVerification.verified) {
      matchStatus = 'MATCHED';
      headline = 'COCOK 100% DENGAN BASE SEPOLIA';
      detail = `Sidik jari digital database (${chainCheck.totalBlocks} catatan) sama persis dengan transaksi permanen di Base Sepolia blok #${latestOnChainVerification.blockNumber ?? '-'}.`;
    } else if (latestOnChainVerification.status === 'RPC_ERROR') {
      matchStatus = 'RPC_ERROR';
      headline = 'Jaringan Base Sepolia Sedang Sibuk';
      detail = latestOnChainVerification.detail;
    } else if (
      latestOnChainVerification.onChainBlocks !== null &&
      chainCheck.totalBlocks > latestOnChainVerification.onChainBlocks
    ) {
      newBlocksSinceAnchor = chainCheck.totalBlocks - latestOnChainVerification.onChainBlocks;
      matchStatus = 'STALE';
      headline = `ADA ${newBlocksSinceAnchor} PERUBAHAN BARU`;
      detail = `Catatan lokal utuh (${chainCheck.totalBlocks} catatan), tetapi ada ${newBlocksSinceAnchor} aktivitas baru sejak penguncian terakhir (${latestOnChainVerification.onChainBlocks} catatan). Admin Dinas perlu menekan tombol Kunci Bukti Ulang.`;
    } else {
      matchStatus = 'BROKEN';
      headline = 'TERINDIKASI MANIPULASI · HASH TIDAK COCOK';
      detail =
        'Sidik jari digital database saat ini berbeda dari bukti permanen yang tercatat di Base Sepolia untuk jumlah catatan yang sama.';
    }
  }

  const onChainMatch = {
    status: matchStatus,
    headline,
    detail,
    newBlocksSinceAnchor,
    dbMerkleRoot: chainCheck.merkleRoot,
    dbTotalBlocks: chainCheck.totalBlocks,
    onChainMerkleRoot: latestOnChainVerification?.onChainMerkleRoot ?? null,
    onChainBlocks: latestOnChainVerification?.onChainBlocks ?? null,
    txHash: latestOnChainVerification?.txHash ?? anchors[0]?.txHash ?? null,
    blockNumber: latestOnChainVerification?.blockNumber ?? anchors[0]?.blockNumber ?? null,
    explorerUrl: latestOnChainVerification?.explorerUrl ?? anchors[0]?.explorerUrl ?? null,
  };

  const recentBlocks = [...logs]
    .reverse()
    .slice(0, 12)
    .map((b) => ({
      id: b.id,
      sequence: b.sequence,
      createdAt: b.createdAt,
      actorRole: b.actorRole,
      aksi: b.aksi,
      isAnomali: b.isAnomali,
      alasan: scrubPii(b.alasan),
      blockHash: b.blockHash,
      prevHash: b.prevHash,
      anchorTxHash: b.anchorTxHash,
    }));

  return Response.json({
    chain: chainCheck,
    anchors,
    latestOnChainVerification,
    onChainMatch,
    relayer: {
      configured: relayer.configured,
      address: relayer.address,
      funded: relayer.funded,
      network: relayer.network,
      chainId: relayer.chainId,
    },
    recentBlocks,
    checkedAt: new Date().toISOString(),
  });
});
