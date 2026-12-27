import ExcelJS from 'exceljs';
import { NextResponse } from 'next/server';
import { route } from '@/lib/api';
import { requireRole } from '@/lib/auth';
import { ranking } from '@/lib/kpm';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function maskNik(nik: string): string {
  if (!nik || nik.length < 10) return '****************';
  return `${nik.slice(0, 6)}******${nik.slice(-4)}`;
}

function formatStatus(status: string): string {
  if (status === 'TERVERIFIKASI') return 'Terverifikasi';
  if (status === 'MENUNGGU') return 'Menunggu';
  if (status === 'DITOLAK') return 'Ditolak';
  return status;
}

function formatKategori(kategori: string): string {
  if (kategori === 'PRIORITAS_UTAMA') return 'Prioritas Utama';
  if (kategori === 'LAYAK') return 'Layak';
  if (kategori === 'PERLU_VERIFIKASI') return 'Rentan / Verifikasi';
  if (kategori === 'TIDAK_LAYAK') return 'Di Luar Ambang';
  return kategori;
}

export const GET = route(async () => {
  await requireRole('ADMIN');

  const rows = await ranking();
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'TepatBansos Dermayu · Dinas Sosial Kabupaten Indramayu';
  workbook.created = new Date();

  const printedAt = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(new Date());

  // ==================== SHEET 1: DAFTAR PRIORITAS BANSOS ====================
  const sheet = workbook.addWorksheet('Daftar Prioritas Bansos', {
    views: [{ state: 'frozen', ySplit: 4 }],
  });

  // Title Banner
  sheet.mergeCells('A1:M1');
  const titleCell = sheet.getCell('A1');
  titleCell.value = 'LAPORAN PRIORITAS PENERIMA BANSOS — KABUPATEN INDRAMAYU';
  titleCell.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF163A2B' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  sheet.getRow(1).height = 30;

  // Subtitle Metadata
  sheet.mergeCells('A2:M2');
  const subCell = sheet.getCell('A2');
  subCell.value = `Acuan DTSEN 2026 (Desil 1–10) · Metode SAW · Total ${rows.length} KK · NIK Disamarkan (UU PDP) · Dicetak: ${printedAt} WIB`;
  subCell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF57534C' } };
  subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF5F2EB' } };
  subCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  sheet.getRow(2).height = 22;

  sheet.getRow(3).height = 8;

  const headers = [
    'Peringkat',
    'NIK (Tersamarkan)',
    'Nama Kepala Keluarga',
    'Kecamatan',
    'Desa / Kelurahan',
    'Desil',
    'Kategori Prioritas',
    'Status Verifikasi',
    'Penghasilan / Bln',
    'Tanggungan',
    'Hunian (1–5)',
    'Pekerjaan (1–5)',
    'Skor SAW',
  ];

  const headerRow = sheet.getRow(4);
  headerRow.values = headers;
  headerRow.height = 26;
  headerRow.eachCell((cell) => {
    cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F4E3B' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FF163A2B' } },
      bottom: { style: 'medium', color: { argb: 'FF163A2B' } },
      left: { style: 'thin', color: { argb: 'FF2E634D' } },
      right: { style: 'thin', color: { argb: 'FF2E634D' } },
    };
  });

  // Auto-filter on header row
  sheet.autoFilter = {
    from: { row: 4, column: 1 },
    to: { row: 4 + rows.length, column: headers.length },
  };

  // Explicit generous column widths so zero text truncates on WPS / Excel Mobile
  const widths = [12, 22, 26, 20, 22, 10, 20, 18, 20, 14, 14, 16, 13];
  widths.forEach((w, idx) => {
    sheet.getColumn(idx + 1).width = w;
  });

  rows.forEach((r, idx) => {
    const excelRow = sheet.addRow([
      r.peringkat,
      maskNik(r.nik),
      r.namaKepalaKeluarga,
      r.kecamatan.nama,
      r.desa,
      `Desil ${r.desil}`,
      formatKategori(r.kategori),
      formatStatus(r.statusVerifikasi),
      r.penghasilanBulanan,
      r.jumlahTanggungan,
      r.skorHunian,
      r.skorPekerjaan,
      Number(r.skorAkhir.toFixed(2)),
    ]);

    excelRow.height = 22;
    const isZebra = idx % 2 === 1;

    excelRow.eachCell((cell, colNum) => {
      cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF171614' } };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: isZebra ? 'FFFAF8F4' : 'FFFFFFFF' },
      };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFDDD7CB' } },
        bottom: { style: 'thin', color: { argb: 'FFDDD7CB' } },
        left: { style: 'thin', color: { argb: 'FFEDE9DF' } },
        right: { style: 'thin', color: { argb: 'FFEDE9DF' } },
      };

      if ([1, 6, 10, 11, 12].includes(colNum)) {
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      } else if (colNum === 9) {
        cell.numFmt = '"Rp "#,##0';
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
      } else if (colNum === 13) {
        cell.numFmt = '0.00';
        cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF163A2B' } };
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
      } else if (colNum === 2) {
        cell.font = { name: 'Consolas', size: 9.5, color: { argb: 'FF57534C' } };
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      } else {
        cell.alignment = { vertical: 'middle', horizontal: 'left' };
      }
    });

    // Color-code Status Verifikasi cell (Col 8)
    const statusCell = excelRow.getCell(8);
    statusCell.alignment = { vertical: 'middle', horizontal: 'center' };
    if (r.statusVerifikasi === 'TERVERIFIKASI') {
      statusCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE8F4ED' } };
      statusCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF164A33' } };
    } else if (r.statusVerifikasi === 'MENUNGGU') {
      statusCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFBF4DF' } };
      statusCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF7A4B06' } };
    } else if (r.statusVerifikasi === 'DITOLAK') {
      statusCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFDF0ED' } };
      statusCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF8C2318' } };
    }
  });

  // ==================== SHEET 2: RINGKASAN PER KECAMATAN ====================
  const summarySheet = workbook.addWorksheet('Ringkasan per Kecamatan', {
    views: [{ state: 'frozen', ySplit: 4 }],
  });

  summarySheet.mergeCells('A1:G1');
  const sumTitle = summarySheet.getCell('A1');
  sumTitle.value = 'RINGKASAN DISTRIBUSI BANSOS PER KECAMATAN — INDRAMAYU';
  sumTitle.font = { name: 'Calibri', size: 13, bold: true, color: { argb: 'FFFFFFFF' } };
  sumTitle.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF163A2B' } };
  sumTitle.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  summarySheet.getRow(1).height = 28;

  summarySheet.mergeCells('A2:G2');
  const sumSub = summarySheet.getCell('A2');
  sumSub.value = `Rekapitulasi otomatis berdasarkan data terverifikasi · Dicetak: ${printedAt} WIB`;
  sumSub.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF57534C' } };
  sumSub.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF5F2EB' } };
  sumSub.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  summarySheet.getRow(2).height = 22;
  summarySheet.getRow(3).height = 8;

  const sumHeaders = [
    'Kecamatan',
    'Total KK',
    'Prioritas Utama',
    'Terverifikasi',
    'Menunggu',
    'Ditolak',
    'Rata-Rata Skor SAW',
  ];
  const sumHeaderRow = summarySheet.getRow(4);
  sumHeaderRow.values = sumHeaders;
  sumHeaderRow.height = 24;
  sumHeaderRow.eachCell((cell) => {
    cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F4E3B' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
  });

  [24, 13, 17, 15, 13, 12, 20].forEach((w, idx) => {
    summarySheet.getColumn(idx + 1).width = w;
  });

  const byKec = new Map<
    string,
    { total: number; prioritas: number; verif: number; tunggu: number; tolak: number; sumSkor: number }
  >();
  for (const r of rows) {
    const key = r.kecamatan.nama;
    const acc = byKec.get(key) ?? { total: 0, prioritas: 0, verif: 0, tunggu: 0, tolak: 0, sumSkor: 0 };
    acc.total += 1;
    if (r.kategori === 'PRIORITAS_UTAMA') acc.prioritas += 1;
    if (r.statusVerifikasi === 'TERVERIFIKASI') acc.verif += 1;
    else if (r.statusVerifikasi === 'MENUNGGU') acc.tunggu += 1;
    else if (r.statusVerifikasi === 'DITOLAK') acc.tolak += 1;
    acc.sumSkor += r.skorAkhir;
    byKec.set(key, acc);
  }

  const sortedKec = [...byKec.entries()].sort((a, b) => b[1].prioritas - a[1].prioritas || a[0].localeCompare(b[0]));
  sortedKec.forEach(([nama, stat], idx) => {
    const r = summarySheet.addRow([
      nama,
      stat.total,
      stat.prioritas,
      stat.verif,
      stat.tunggu,
      stat.tolak,
      Number((stat.sumSkor / stat.total).toFixed(2)),
    ]);
    r.height = 21;
    r.eachCell((cell, colNum) => {
      cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF171614' } };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: idx % 2 === 1 ? 'FFFAF8F4' : 'FFFFFFFF' },
      };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFDDD7CB' } },
        bottom: { style: 'thin', color: { argb: 'FFDDD7CB' } },
        left: { style: 'thin', color: { argb: 'FFEDE9DF' } },
        right: { style: 'thin', color: { argb: 'FFEDE9DF' } },
      };
      cell.alignment = { vertical: 'middle', horizontal: colNum === 1 ? 'left' : 'center' };
      if (colNum === 7) cell.numFmt = '0.00';
    });
  });

  // Grand Total row
  const totalVerif = rows.filter((r) => r.statusVerifikasi === 'TERVERIFIKASI').length;
  const totalTunggu = rows.filter((r) => r.statusVerifikasi === 'MENUNGGU').length;
  const totalTolak = rows.filter((r) => r.statusVerifikasi === 'DITOLAK').length;
  const totalPrioritas = rows.filter((r) => r.kategori === 'PRIORITAS_UTAMA').length;
  const avgAll = rows.length ? Number((rows.reduce((s, r) => s + r.skorAkhir, 0) / rows.length).toFixed(2)) : 0;

  const totalRow = summarySheet.addRow([
    'TOTAL KABUPATEN INDRAMAYU',
    rows.length,
    totalPrioritas,
    totalVerif,
    totalTunggu,
    totalTolak,
    avgAll,
  ]);
  totalRow.height = 24;
  totalRow.eachCell((cell, colNum) => {
    cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: 'FF163A2B' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE8F4ED' } };
    cell.border = {
      top: { style: 'medium', color: { argb: 'FF163A2B' } },
      bottom: { style: 'medium', color: { argb: 'FF163A2B' } },
    };
    cell.alignment = { vertical: 'middle', horizontal: colNum === 1 ? 'left' : 'center' };
    if (colNum === 7) cell.numFmt = '0.00';
  });

  const buffer = await workbook.xlsx.writeBuffer();

  return new NextResponse(Buffer.from(buffer), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="Laporan_Prioritas_Bansos_Indramayu_${new Date().toISOString().slice(0, 10)}.xlsx"`,
      'Cache-Control': 'no-store',
    },
  });
});
