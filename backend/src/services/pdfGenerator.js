function escapePdfText(text) {
  return String(text || '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function formatInrPlain(amount) {
  const num = Number(amount || 0);
  const abs = Math.abs(num);
  const formatted = abs.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${num < 0 ? '-' : ''}INR ${formatted}`;
}

function truncateText(text, maxLen) {
  const s = String(text || '').replace(/[^\x20-\x7E]/g, ' ').trim();
  if (s.length <= maxLen) return s;
  return `${s.slice(0, Math.max(0, maxLen - 2))}..`;
}

function buildStatementPdf({ user, rows, filters = {} }) {
  const pageWidth = 595;
  const pageHeight = 842;
  const marginX = 36;
  const contentWidth = pageWidth - marginX * 2;

  const totalCredit = rows
    .filter((r) => r.type === 'credit')
    .reduce((sum, r) => sum + Number(r.amount || 0), 0);
  const totalDebit = rows
    .filter((r) => r.type === 'debit')
    .reduce((sum, r) => sum + Number(r.amount || 0), 0);
  const netFlow = totalCredit - totalDebit;

  const firstPageRows = 19;
  const nextPageRows = 26;
  const pagesData = [];

  if (rows.length === 0) {
    pagesData.push([]);
  } else {
    pagesData.push(rows.slice(0, firstPageRows));
    let idx = firstPageRows;
    while (idx < rows.length) {
      pagesData.push(rows.slice(idx, idx + nextPageRows));
      idx += nextPageRows;
    }
  }

  const totalPages = pagesData.length;
  const streams = pagesData.map((pageRows, pageIndex) => {
    const cmds = [];
    const isFirst = pageIndex === 0;

    // Header Banner
    cmds.push('0.04 0.07 0.11 rg');
    cmds.push(`0 ${pageHeight - 88} ${pageWidth} 88 re f`);

    // Emerald Accent Strip
    cmds.push('0.06 0.72 0.51 rg');
    cmds.push(`0 ${pageHeight - 92} ${pageWidth} 4 re f`);

    // Header Title
    cmds.push('1 1 1 rg');
    cmds.push(`BT /F2 20 Tf ${marginX} ${pageHeight - 40} Td (CashCue Statement) Tj ET`);
    cmds.push('0.65 0.95 0.82 rg');
    cmds.push(
      `BT /F1 9 Tf ${marginX} ${pageHeight - 58} Td (${escapePdfText(
        `Account Holder: ${user?.fullName || 'User'} (${user?.email || ''})`
      )}) Tj ET`
    );

    const periodText =
      filters.startDate || filters.endDate
        ? `Range: ${filters.startDate || 'Start'} to ${filters.endDate || 'Today'}`
        : `Generated: ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`;
    cmds.push(
      `BT /F1 9 Tf ${marginX} ${pageHeight - 72} Td (${escapePdfText(periodText)}) Tj ET`
    );

    let cursorY = pageHeight - 114;

    if (isFirst) {
      // KPI Boxes
      const gap = 10;
      const boxW = (contentWidth - gap * 3) / 4;
      const boxH = 48;
      const boxY = cursorY - boxH;
      const kpis = [
        { label: 'TOTAL INFLOW', val: formatInrPlain(totalCredit), color: '0.02 0.59 0.41' },
        { label: 'TOTAL OUTFLOW', val: formatInrPlain(totalDebit), color: '0.88 0.11 0.28' },
        {
          label: 'NET BALANCE',
          val: formatInrPlain(netFlow),
          color: netFlow >= 0 ? '0.02 0.59 0.41' : '0.88 0.11 0.28',
        },
        { label: 'TRANSACTIONS', val: `${rows.length} Records`, color: '0.12 0.16 0.23' },
      ];

      kpis.forEach((k, i) => {
        const bx = marginX + i * (boxW + gap);
        cmds.push('0.95 0.97 0.98 rg');
        cmds.push(`${bx} ${boxY} ${boxW} ${boxH} re f`);
        cmds.push('0.84 0.88 0.92 RG 0.8 w');
        cmds.push(`${bx} ${boxY} ${boxW} ${boxH} re S`);

        cmds.push('0.36 0.42 0.52 rg');
        cmds.push(`BT /F2 7 Tf ${bx + 10} ${boxY + 32} Td (${escapePdfText(k.label)}) Tj ET`);
        cmds.push(`${k.color} rg`);
        cmds.push(`BT /F2 10 Tf ${bx + 10} ${boxY + 14} Td (${escapePdfText(k.val)}) Tj ET`);
      });

      cursorY = boxY - 22;
    }

    // Table Header
    const rowH = 24;
    cmds.push('0.08 0.12 0.18 rg');
    cmds.push(`${marginX} ${cursorY - rowH} ${contentWidth} ${rowH} re f`);
    cmds.push('1 1 1 rg');
    cmds.push(`BT /F2 8 Tf ${marginX + 8} ${cursorY - 15} Td (DATE) Tj ET`);
    cmds.push(`BT /F2 8 Tf ${marginX + 94} ${cursorY - 15} Td (COUNTERPARTY) Tj ET`);
    cmds.push(`BT /F2 8 Tf ${marginX + 238} ${cursorY - 15} Td (BANK) Tj ET`);
    cmds.push(`BT /F2 8 Tf ${marginX + 344} ${cursorY - 15} Td (CATEGORY) Tj ET`);
    cmds.push(`BT /F2 8 Tf ${marginX + 438} ${cursorY - 15} Td (AMOUNT) Tj ET`);

    cursorY -= rowH;

    if (pageRows.length === 0) {
      cmds.push('0.38 0.44 0.54 rg');
      cmds.push(
        `BT /F1 10 Tf ${marginX + 10} ${cursorY - 26} Td (No transactions found for the selected filter criteria.) Tj ET`
      );
    } else {
      pageRows.forEach((r, idx) => {
        const y = cursorY - rowH;
        if (idx % 2 === 0) {
          cmds.push('0.98 0.99 1 rg');
        } else {
          cmds.push('0.95 0.96 0.98 rg');
        }
        cmds.push(`${marginX} ${y} ${contentWidth} ${rowH} re f`);
        cmds.push('0.89 0.91 0.95 RG 0.5 w');
        cmds.push(`${marginX} ${y} m ${marginX + contentWidth} ${y} l S`);

        const dt = new Date(r.transaction_date).toISOString().slice(0, 16).replace('T', ' ');
        const party = truncateText(r.counterparty || r.bank_name || '-', 24);
        const bank = truncateText(
          `${r.bank_name || ''} ${r.account_number_masked || ''}`.trim(),
          18
        );
        const cat = truncateText(r.category_name || 'Others', 15);
        const isCredit = r.type === 'credit';
        const amtText = `${isCredit ? '+' : '-'}${formatInrPlain(r.amount)}`;

        cmds.push('0.25 0.31 0.41 rg');
        cmds.push(`BT /F1 8 Tf ${marginX + 8} ${y + 8} Td (${escapePdfText(dt)}) Tj ET`);

        cmds.push('0.06 0.09 0.16 rg');
        cmds.push(`BT /F2 8.5 Tf ${marginX + 94} ${y + 8} Td (${escapePdfText(party)}) Tj ET`);

        cmds.push('0.35 0.41 0.51 rg');
        cmds.push(`BT /F1 8 Tf ${marginX + 238} ${y + 8} Td (${escapePdfText(bank)}) Tj ET`);
        cmds.push(`BT /F1 8 Tf ${marginX + 344} ${y + 8} Td (${escapePdfText(cat)}) Tj ET`);

        cmds.push(isCredit ? '0.02 0.59 0.41 rg' : '0.88 0.11 0.28 rg');
        cmds.push(`BT /F2 8.5 Tf ${marginX + 438} ${y + 8} Td (${escapePdfText(amtText)}) Tj ET`);

        cursorY = y;
      });
    }

    // Footer
    cmds.push('0.45 0.52 0.62 rg');
    cmds.push(
      `BT /F1 8 Tf ${marginX} 26 Td (CashCue Financial Ledger Export) Tj ET`
    );
    cmds.push(
      `BT /F1 8 Tf ${pageWidth - marginX - 65} 26 Td (Page ${pageIndex + 1} of ${totalPages}) Tj ET`
    );

    return cmds.join('\n');
  });

  // Assemble PDF 1.4 objects
  // Object 1: Catalog
  // Object 2: Pages
  // Object 3: Font Helvetica (/F1)
  // Object 4: Font Helvetica-Bold (/F2)
  // Objects 5..(5 + 2*N - 1): Page + Content pairs
  const objects = [];
  const pageObjIds = [];

  for (let i = 0; i < totalPages; i++) {
    pageObjIds.push(5 + i * 2);
  }

  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[2] = `<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${totalPages} >>`;
  objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
  objects[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>';

  for (let i = 0; i < totalPages; i++) {
    const pageId = 5 + i * 2;
    const contentId = pageId + 1;
    const streamStr = streams[i];
    const streamLen = Buffer.byteLength(streamStr, 'latin1');

    objects[pageId] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] ` +
      `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>`;
    objects[contentId] = `<< /Length ${streamLen} >>\nstream\n${streamStr}\nendstream`;
  }

  let pdf = '%PDF-1.4\n';
  const offsets = [0];

  for (let id = 1; id < objects.length; id++) {
    offsets[id] = Buffer.byteLength(pdf, 'latin1');
    pdf += `${id} 0 obj\n${objects[id]}\nendobj\n`;
  }

  const xrefOffset = Buffer.byteLength(pdf, 'latin1');
  pdf += `xref\n0 ${objects.length}\n`;
  pdf += '0000000000 65535 f \n';
  for (let id = 1; id < objects.length; id++) {
    pdf += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
  }

  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return Buffer.from(pdf, 'latin1');
}

module.exports = { buildStatementPdf };
