import { createPublicClient, createWalletClient, fallback, http, stringToHex, hexToString, formatEther, type Hex } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { baseSepolia } from 'viem/chains';

export const ANCHOR_CHAIN_ID = 84532;
export const ANCHOR_NETWORK_NAME = 'Base Sepolia';
export const ANCHOR_RPC_URL = process.env.BASE_SEPOLIA_RPC_URL || 'https://sepolia.base.org';
export const ANCHOR_EXPLORER_BASE = 'https://sepolia.basescan.org';

const publicClient = createPublicClient({
  chain: baseSepolia,
  transport: fallback([
    http(ANCHOR_RPC_URL, { timeout: 10_000, retryCount: 1 }),
    http('https://base-sepolia-rpc.publicnode.com', { timeout: 10_000, retryCount: 1 }),
  ]),
});

/** Encode Merkle Root + block count into human-readable UTF-8 hex calldata verifiable directly on BaseScan. */
export function encodeAnchorCalldata(merkleRoot: string, totalBlocks: number): Hex {
  return stringToHex(`TBV2|${merkleRoot.toLowerCase()}|${totalBlocks}`);
}

export function decodeAnchorCalldata(inputHex: Hex): { merkleRoot: string; totalBlocks: number } | null {
  try {
    const text = hexToString(inputHex);
    const parts = text.split('|');
    if (parts.length !== 3 || parts[0] !== 'TBV2') return null;
    const totalBlocks = Number.parseInt(parts[2], 10);
    if (!/^[0-9a-f]{64}$/i.test(parts[1]) || !Number.isFinite(totalBlocks)) return null;
    return { merkleRoot: parts[1].toLowerCase(), totalBlocks };
  } catch {
    return null;
  }
}

export function getRelayerAccount() {
  const raw = process.env.RELAYER_PRIVATE_KEY?.trim();
  if (!raw) return null;
  const hexKey = (raw.startsWith('0x') ? raw : `0x${raw}`) as Hex;
  if (!/^0x[0-9a-fA-F]{64}$/.test(hexKey)) return null;
  return privateKeyToAccount(hexKey);
}

export async function getRelayerStatus() {
  const account = getRelayerAccount();
  if (!account) {
    return {
      configured: false,
      address: null as string | null,
      balanceEth: '0',
      funded: false,
      network: ANCHOR_NETWORK_NAME,
      chainId: ANCHOR_CHAIN_ID,
      faucetUrl: 'https://www.alchemy.com/faucets/base-sepolia',
    };
  }
  try {
    const balanceWei = await publicClient.getBalance({ address: account.address });
    return {
      configured: true,
      address: account.address,
      balanceEth: formatEther(balanceWei),
      funded: balanceWei > BigInt(50_000_000_000_000), // > 0.00005 ETH
      network: ANCHOR_NETWORK_NAME,
      chainId: ANCHOR_CHAIN_ID,
      faucetUrl: 'https://www.alchemy.com/faucets/base-sepolia',
    };
  } catch {
    return {
      configured: true,
      address: account.address,
      balanceEth: '0',
      funded: false,
      network: ANCHOR_NETWORK_NAME,
      chainId: ANCHOR_CHAIN_ID,
      faucetUrl: 'https://www.alchemy.com/faucets/base-sepolia',
    };
  }
}

export type AnchorResult =
  | {
      anchored: true;
      txHash: string;
      blockNumber: string;
      relayerAddress: string;
      explorerUrl: string;
      networkName: string;
      chainId: number;
    }
  | {
      anchored: false;
      reason: 'NOT_CONFIGURED' | 'UNFUNDED_RELAYER' | 'RPC_ERROR';
      message: string;
      relayerAddress: string | null;
      balanceEth?: string;
      faucetUrl: string;
    };

/**
 * Invisible Web3 Relayer: sends a 0-ETH self-transfer with UTF-8 Merkle Root calldata
 * to Base Sepolia so end-users & admins never touch wallets or gas fees.
 */
export async function anchorMerkleRootOnChain(merkleRoot: string, totalBlocks: number): Promise<AnchorResult> {
  const account = getRelayerAccount();
  const faucetUrl = 'https://www.alchemy.com/faucets/base-sepolia';
  if (!account) {
    return {
      anchored: false,
      reason: 'NOT_CONFIGURED',
      message: 'RELAYER_PRIVATE_KEY belum dikonfigurasi di environment server.',
      relayerAddress: null,
      faucetUrl,
    };
  }

  try {
    const balanceWei = await publicClient.getBalance({ address: account.address });
    if (balanceWei < BigInt(50_000_000_000_000)) {
      return {
        anchored: false,
        reason: 'UNFUNDED_RELAYER',
        message: `Saldo gas testnet relayer (${formatEther(balanceWei)} ETH) belum cukup. Isi gratis via faucet Base Sepolia ke alamat relayer.`,
        relayerAddress: account.address,
        balanceEth: formatEther(balanceWei),
        faucetUrl,
      };
    }

    const walletClient = createWalletClient({
      account,
      chain: baseSepolia,
      transport: http(ANCHOR_RPC_URL, { timeout: 20_000 }),
    });

    const data = encodeAnchorCalldata(merkleRoot, totalBlocks);
    const txHash = await walletClient.sendTransaction({
      to: account.address,
      value: BigInt(0),
      data,
    });

    const receipt = await publicClient.waitForTransactionReceipt({
      hash: txHash,
      timeout: 30_000,
    });

    return {
      anchored: true,
      txHash,
      blockNumber: receipt.blockNumber.toString(),
      relayerAddress: account.address,
      explorerUrl: `${ANCHOR_EXPLORER_BASE}/tx/${txHash}`,
      networkName: ANCHOR_NETWORK_NAME,
      chainId: ANCHOR_CHAIN_ID,
    };
  } catch (err) {
    return {
      anchored: false,
      reason: 'RPC_ERROR',
      message: err instanceof Error ? err.message : 'Gagal mengirim transaksi ke Base Sepolia RPC.',
      relayerAddress: account.address,
      faucetUrl,
    };
  }
}

export interface OnChainVerifyResult {
  status: 'MATCH' | 'MISMATCH' | 'NOT_FOUND' | 'RPC_ERROR';
  verified: boolean;
  txHash: string;
  explorerUrl: string;
  onChainMerkleRoot: string | null;
  onChainBlocks: number | null;
  blockNumber: string | null;
  from: string | null;
  detail: string;
}

/** Independently queries Base Sepolia public RPC to verify the on-chain calldata against the DB Merkle Root. */
export async function verifyOnChainAnchor(txHash: string, currentDbMerkleRoot: string): Promise<OnChainVerifyResult> {
  const explorerUrl = `${ANCHOR_EXPLORER_BASE}/tx/${txHash}`;
  if (!/^0x[0-9a-fA-F]{64}$/.test(txHash)) {
    return {
      status: 'NOT_FOUND',
      verified: false,
      txHash,
      explorerUrl,
      onChainMerkleRoot: null,
      onChainBlocks: null,
      blockNumber: null,
      from: null,
      detail: 'Format txHash tidak valid.',
    };
  }

  try {
    const tx = await publicClient.getTransaction({ hash: txHash as Hex });
    const decoded = decodeAnchorCalldata(tx.input);
    if (!decoded) {
      return {
        status: 'MISMATCH',
        verified: false,
        txHash,
        explorerUrl,
        onChainMerkleRoot: null,
        onChainBlocks: null,
        blockNumber: tx.blockNumber?.toString() ?? null,
        from: tx.from,
        detail: 'Calldata transaksi on-chain tidak sesuai format TBV2.',
      };
    }

    const matches = decoded.merkleRoot === currentDbMerkleRoot.toLowerCase();
    return {
      status: matches ? 'MATCH' : 'MISMATCH',
      verified: matches,
      txHash,
      explorerUrl,
      onChainMerkleRoot: decoded.merkleRoot,
      onChainBlocks: decoded.totalBlocks,
      blockNumber: tx.blockNumber?.toString() ?? null,
      from: tx.from,
      detail: matches
        ? `Merkle Root database cocok 100% dengan catatan permanen di Base Sepolia blok #${tx.blockNumber?.toString() ?? '-'}.`
        : 'PERINGATAN: Merkle Root database berbeda dari catatan permanen on-chain (ada blok baru belum di-anchor atau indikasi manipulasi DB).',
    };
  } catch (err) {
    return {
      status: 'RPC_ERROR',
      verified: false,
      txHash,
      explorerUrl,
      onChainMerkleRoot: null,
      onChainBlocks: null,
      blockNumber: null,
      from: null,
      detail: err instanceof Error ? err.message : 'Gagal menghubungi RPC publik Base Sepolia.',
    };
  }
}
