// ============================================================
// EcoVerta V4 — Export PDF synthèse 1 page
// Utilise jsPDF (chargé via CDN dans index.html)
// ============================================================

import { safeNum } from './calculator.js';

const GREEN  = [39, 110, 17];
const DARK   = [30,  30,  30];
const GRAY   = [120, 120, 120];
const LGRAY  = [240, 240, 240];
const WHITE  = [255, 255, 255];
const ORANGE = [186, 117,  23];
const RED    = [163,  45,  45];

function statusColor(status) {
  if (status === 'Conforme' || status === 'conforme')           return GREEN;
  if (status === 'Critique' || status === 'critique')           return RED;
  if (status === 'à risque' || status === 'Partiellement conforme') return ORANGE;
  return GRAY;
}

function scoreColor(score) {
  if (score >= 70) return GREEN;
  if (score >= 40) return ORANGE;
  return RED;
}

export function generatePdf({ portfolioMeta, portfolioResult, siteResults, topActions, timelineSummary, lead, payload }) {
  // jsPDF est exposé globalement via CDN
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });

  const W = 210, H = 297;
  const ML = 14, MR = 196, TW = MR - ML;
  let y = 0;

  // ── HEADER ──────────────────────────────────────────────────
  doc.setFillColor(...GREEN);
  doc.rect(0, 0, W, 28, 'F');

  doc.setTextColor(...WHITE);
  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  doc.text('EcoVerta — Rapport Décret Tertiaire', ML, 11);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  const dateStr = new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });
  doc.text(`Horizon ${portfolioMeta.horizon} · Généré le ${dateStr}`, ML, 18);

  const portefeuilleName = portfolioMeta.portfolioName || 'Portefeuille';
  doc.setFont('helvetica', 'bold');
  doc.text(portefeuilleName, MR, 18, { align: 'right' });

  y = 33;

  // ── CONTACT ─────────────────────────────────────────────────
  doc.setTextColor(...DARK);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  const contactLine = [lead.firstname, lead.lastname, lead.company, lead.email, lead.phone]
    .filter(Boolean).join(' · ');
  doc.text(contactLine, ML, y);
  y += 7;

  // ── BANDEAU SCORES ──────────────────────────────────────────
  const conformityScore = portfolioResult.siteCount
    ? Math.max(0, Math.min(100, Math.round(100 - safeNum(portfolioResult.weightedGap) * 1.2)))
    : 0;

  const boxes = [
    { label: 'Sites analysés',    value: String(portfolioResult.siteCount),            unit: '' },
    { label: 'Surface totale',    value: Math.round(safeNum(portfolioResult.totalSurface)).toLocaleString('fr-FR'), unit: 'm²' },
    { label: 'Gap pondéré',       value: safeNum(portfolioResult.weightedGap).toFixed(1), unit: 'kWh/m²' },
    { label: 'Score conformité',  value: String(conformityScore),                       unit: '/100' },
    { label: 'CAPEX total',       value: formatEur(portfolioResult.totalCapex),          unit: '' },
    { label: 'Économies / an',    value: formatEur(portfolioResult.totalSavings),        unit: '' }
  ];

  const bW = TW / boxes.length;
  boxes.forEach((b, i) => {
    const bx = ML + i * bW;
    doc.setFillColor(...LGRAY);
    doc.roundedRect(bx, y, bW - 1, 16, 2, 2, 'F');

    doc.setTextColor(...GRAY);
    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    doc.text(b.label, bx + bW / 2, y + 4.5, { align: 'center' });

    const col = b.label === 'Score conformité' ? scoreColor(conformityScore) : DARK;
    doc.setTextColor(...col);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text(b.value + (b.unit ? ' ' + b.unit : ''), bx + bW / 2, y + 11.5, { align: 'center' });
  });

  y += 22;

  // ── STATUT PORTEFEUILLE ─────────────────────────────────────
  doc.setFillColor(...statusColor(portfolioResult.status));
  doc.roundedRect(ML, y, TW, 8, 2, 2, 'F');
  doc.setTextColor(...WHITE);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.text(`Statut : ${portfolioResult.status} · Sites conformes : ${portfolioResult.compliantCount} / ${portfolioResult.siteCount}`, W / 2, y + 5.2, { align: 'center' });
  y += 13;

  // ── TOP 3 ACTIONS ────────────────────────────────────────────
  sectionTitle(doc, 'Top 3 actions recommandées', y, ML, MR, GREEN);
  y += 7;

  if (topActions && topActions.length) {
    topActions.forEach((a, i) => {
      doc.setFillColor(i === 0 ? 232 : 245, i === 0 ? 243 : 245, i === 0 ? 222 : 245);
      doc.roundedRect(ML, y, TW, 9, 1.5, 1.5, 'F');
      doc.setTextColor(...DARK);
      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      doc.text(`${i + 1}. ${a.label}`, ML + 3, y + 5.8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...GRAY);
      const info = [
        a.siteName ? `Site : ${a.siteName}` : '',
        `Phase ${a.phase}`,
        Number.isFinite(a.roi) ? `ROI ${a.roi.toFixed(1)} ans` : '',
        Number.isFinite(a.capex) ? `CAPEX ${formatEur(a.capex)}` : '',
        Number.isFinite(a.savings) ? `→ ${formatEur(a.savings)}/an` : ''
      ].filter(Boolean).join('  ·  ');
      doc.text(info, ML + 3, y + 8.8);
      y += 11;
    });
  } else {
    doc.setTextColor(...GRAY); doc.setFontSize(8);
    doc.text('Aucune action calculée.', ML + 3, y + 5);
    y += 10;
  }

  y += 3;

  // ── TIMELINE ────────────────────────────────────────────────
  if (timelineSummary) {
    sectionTitle(doc, 'Plan d\'actions par phase', y, ML, MR, GREEN);
    y += 7;
    const phases = [2030, 2040, 2050];
    const phW = TW / 3;
    phases.forEach((ph, i) => {
      const data = timelineSummary[ph] || { count: 0, capex: 0, savings: 0 };
      const px = ML + i * phW;
      doc.setFillColor(...LGRAY);
      doc.roundedRect(px, y, phW - 2, 18, 2, 2, 'F');
      doc.setFillColor(...GREEN);
      doc.roundedRect(px, y, phW - 2, 6, 2, 2, 'F');
      doc.rect(px, y + 3, phW - 2, 3, 'F');
      doc.setTextColor(...WHITE);
      doc.setFontSize(8); doc.setFont('helvetica', 'bold');
      doc.text(`Horizon ${ph}`, px + (phW - 2) / 2, y + 4.5, { align: 'center' });
      doc.setTextColor(...DARK); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5);
      doc.text(`${data.count} mesure(s)`, px + (phW - 2) / 2, y + 10.5, { align: 'center' });
      doc.text(`CAPEX ${formatEur(data.capex)}`, px + (phW - 2) / 2, y + 14.5, { align: 'center' });
      doc.text(`Économies ${formatEur(data.savings)}/an`, px + (phW - 2) / 2, y + 18, { align: 'center' });
    });
    y += 23;
  }

  // ── TABLEAU SITES ────────────────────────────────────────────
  if (siteResults && siteResults.length) {
    sectionTitle(doc, 'Détail par site', y, ML, MR, GREEN);
    y += 7;

    const cols = [
      { label: 'Site',          w: 38 },
      { label: 'Usage',         w: 22 },
      { label: 'Surface',       w: 20 },
      { label: 'Conso act.',    w: 20 },
      { label: 'Cible',         w: 20 },
      { label: 'Gap',           w: 16 },
      { label: 'Statut',        w: 24 },
      { label: 'CAPEX',         w: 22 }
    ];

    // Header
    doc.setFillColor(...GREEN);
    doc.rect(ML, y, TW, 6, 'F');
    doc.setTextColor(...WHITE);
    doc.setFontSize(7); doc.setFont('helvetica', 'bold');
    let cx = ML + 2;
    cols.forEach(c => { doc.text(c.label, cx, y + 4.2); cx += c.w; });
    y += 6;

    siteResults.forEach((r, idx) => {
      const rowH = 7;
      if (idx % 2 === 0) {
        doc.setFillColor(248, 248, 248);
        doc.rect(ML, y, TW, rowH, 'F');
      }
      doc.setTextColor(...DARK);
      doc.setFontSize(7); doc.setFont('helvetica', 'normal');
      const vals = [
        truncate(r.site.name || '—', 22),
        r.site.usage,
        `${Math.round(safeNum(r.surface)).toLocaleString('fr-FR')} m²`,
        Number.isFinite(r.site.cAct) ? `${r.site.cAct.toFixed(0)}` : '—',
        Number.isFinite(r.target)    ? `${r.target.toFixed(0)}`    : '—',
        Number.isFinite(r.gap)       ? `${r.gap.toFixed(0)}`       : '—',
        r.complianceStatus,
        formatEur(r.totalCapex)
      ];
      cx = ML + 2;
      vals.forEach((v, vi) => {
        if (vi === 6) {
          doc.setTextColor(...statusColor(r.complianceStatus));
          doc.setFont('helvetica', 'bold');
        } else {
          doc.setTextColor(...DARK);
          doc.setFont('helvetica', 'normal');
        }
        doc.text(String(v), cx, y + 4.8);
        cx += cols[vi].w;
      });
      y += rowH;
      if (y > H - 20) {
        doc.addPage();
        y = 14;
      }
    });
    y += 4;
  }

  // ── CO₂ ──────────────────────────────────────────────────────
  const totalCo2T = (safeNum(portfolioResult.totalCo2) / 1000).toFixed(1);
  doc.setFillColor(232, 243, 222);
  doc.roundedRect(ML, y, TW, 9, 2, 2, 'F');
  doc.setTextColor(...GREEN);
  doc.setFontSize(8); doc.setFont('helvetica', 'bold');
  doc.text(`Bilan carbone estimé : ${totalCo2T} tCO₂/an évitées sur le portefeuille`, W / 2, y + 5.5, { align: 'center' });
  y += 14;

  // ── FOOTER ───────────────────────────────────────────────────
  doc.setDrawColor(...LGRAY);
  doc.line(ML, H - 12, MR, H - 12);
  doc.setTextColor(...GRAY);
  doc.setFontSize(7); doc.setFont('helvetica', 'normal');
  doc.text('EcoVerta — contact@ecovertaconsult.com · www.ecovertaconsult.com', ML, H - 7);
  doc.text('Document généré automatiquement — non contractuel', MR, H - 7, { align: 'right' });

  doc.save(`EcoVerta-rapport-${portfolioMeta.portfolioName || 'portefeuille'}-${portfolioMeta.horizon}.pdf`);
}

// ── Helpers ──────────────────────────────────────────────────

function sectionTitle(doc, text, y, ml, mr, color) {
  doc.setFillColor(...color);
  doc.rect(ml, y, mr - ml, 0.5, 'F');
  doc.setTextColor(...color);
  doc.setFontSize(9); doc.setFont('helvetica', 'bold');
  doc.text(text, ml, y - 1);
}

function formatEur(val) {
  const n = safeNum(val);
  if (n === 0) return '—';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)} M€`;
  if (n >= 1_000)     return `${Math.round(n / 1_000)} k€`;
  return `${Math.round(n)} €`;
}

function truncate(str, max) {
  if (!str) return '';
  return str.length > max ? str.slice(0, max - 1) + '…' : str;
}
