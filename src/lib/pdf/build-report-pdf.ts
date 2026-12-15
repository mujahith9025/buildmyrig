import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { PC_BUILD_PURPOSE_LABELS, type PcBuildPurpose } from "@/lib/builder/selection-rules";
import { evaluateHardwareCompatibility, type BuilderSelectedSlotItem } from "@/lib/compatibility";
import { getBrandVisualProfile } from "@/lib/catalogue/brand-registry";
import { formatCompactCardSpecs } from "@/lib/catalogue/spec-sections";
import { assertCustomerPricePrivacy } from "@/lib/validation/price-guard";
import type { PublicShopDetailDto } from "@/services/public-shop.service";

export interface BrandedBuildPdfInput {
  buildName: string;
  referenceCode: string;
  purpose: PcBuildPurpose | null;
  purposeNotes?: string | null;
  customer: {
    fullName: string;
    email: string;
    phone: string;
    location?: string | null;
    timeline?: string | null;
    notes?: string | null;
  };
  selectedShop?: Pick<
    PublicShopDetailDto,
    "name" | "city" | "state" | "whatsappNumber" | "contactPhone" | "contactEmail"
  > | null;
  items: BuilderSelectedSlotItem[];
}

function toPdfSafeText(value: string | null | undefined, maxLen = 280): string {
  if (!value) return "";
  return value
    .replace(/[\u2014\u2013]/g, "-")
    .replace(/[\u2192]/g, "->")
    .replace(/[\u2022\u00B7]/g, "|")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

function hexToRgbColor(hex: string) {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return rgb(1, 0.415, 0.239);
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return rgb(
    Number.isFinite(r) ? r : 1,
    Number.isFinite(g) ? g : 0.415,
    Number.isFinite(b) ? b : 0.239,
  );
}

function wrapLines(text: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  const safe = toPdfSafeText(text, 600);
  if (!safe) return [];
  const words = safe.split(" ");
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

const C_OBSIDIAN = rgb(0.043, 0.043, 0.047); // #0B0B0C
const C_OBSIDIAN_CARD = rgb(0.086, 0.09, 0.11); // #16171C
const C_EMBER = rgb(1, 0.416, 0.239); // #FF6A3D
const C_EMBER_DARK = rgb(0.84, 0.29, 0.14);
const C_EMBER_TINT = rgb(1, 0.955, 0.935);
const C_FROST = rgb(0.98, 0.969, 0.961); // #FAF7F5
const C_WHITE = rgb(1, 1, 1);
const C_BORDER = rgb(0.88, 0.85, 0.83);
const C_INK = rgb(0.11, 0.11, 0.13);
const C_MUTED = rgb(0.38, 0.39, 0.43);
const C_GREEN = rgb(0.086, 0.502, 0.239);
const C_GREEN_BG = rgb(0.91, 0.976, 0.937);
const C_AMBER = rgb(0.706, 0.325, 0.035);
const C_AMBER_BG = rgb(0.996, 0.953, 0.78);
const C_RED = rgb(0.725, 0.11, 0.11);
const C_RED_BG = rgb(0.996, 0.886, 0.886);

export async function generatePremiumBuildReportPdf(
  rawInput: BrandedBuildPdfInput,
): Promise<Uint8Array> {
  const input = assertCustomerPricePrivacy(rawInput);
  const evaluation = evaluateHardwareCompatibility(input.items, input.purpose);

  const doc = await PDFDocument.create();
  doc.setTitle(`BuildMyRig Custom PC Report - ${toPdfSafeText(input.buildName, 80)}`);
  doc.setAuthor("BuildMyRig Hardware Studio");
  doc.setSubject("Verified Custom PC Hardware Specification & Compatibility Report");

  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontMono = await doc.embedFont(StandardFonts.CourierBold);

  const pageWidth = 595.28; // A4 pt
  const pageHeight = 841.89;
  const margin = 34;
  const contentWidth = pageWidth - margin * 2;

  const pages: PDFPage[] = [];
  const addPage = (isFirst: boolean): { page: PDFPage; y: number } => {
    const page = doc.addPage([pageWidth, pageHeight]);
    pages.push(page);

    if (isFirst) {
      // Full-bleed dark Obsidian Hero Banner
      const bannerH = 114;
      page.drawRectangle({
        x: 0,
        y: pageHeight - bannerH,
        width: pageWidth,
        height: bannerH,
        color: C_OBSIDIAN,
      });
      // Geometric ember accent strip on bottom & left edge
      page.drawRectangle({
        x: 0,
        y: pageHeight - bannerH,
        width: pageWidth,
        height: 4,
        color: C_EMBER,
      });
      page.drawRectangle({
        x: margin,
        y: pageHeight - 78,
        width: 34,
        height: 34,
        color: C_EMBER,
      });
      page.drawRectangle({
        x: margin + 5,
        y: pageHeight - 73,
        width: 24,
        height: 24,
        color: C_OBSIDIAN,
      });
      page.drawText("BMR", {
        x: margin + 7.5,
        y: pageHeight - 64.5,
        size: 9.5,
        font: fontBold,
        color: C_EMBER,
      });

      page.drawText("BUILDMYRIG STUDIO", {
        x: margin + 46,
        y: pageHeight - 54,
        size: 18,
        font: fontBold,
        color: C_WHITE,
      });
      page.drawText("CUSTOM PC CONFIGURATION & COMPATIBILITY SPECIFICATION REPORT", {
        x: margin + 46,
        y: pageHeight - 71,
        size: 8.5,
        font: fontBold,
        color: C_EMBER,
      });
      page.drawText("Zero Commercial Markup Disclosure | Verified Hardware Specs Only", {
        x: margin + 46,
        y: pageHeight - 86,
        size: 8,
        font: fontRegular,
        color: rgb(0.76, 0.77, 0.8),
      });

      // Right-hand Reference Pill
      const refW = 152;
      page.drawRectangle({
        x: pageWidth - margin - refW,
        y: pageHeight - 86,
        width: refW,
        height: 44,
        color: C_OBSIDIAN_CARD,
        borderColor: C_EMBER,
        borderWidth: 1,
      });
      page.drawText("REPORT REFERENCE", {
        x: pageWidth - margin - refW + 10,
        y: pageHeight - 55,
        size: 7,
        font: fontBold,
        color: C_EMBER,
      });
      page.drawText(toPdfSafeText(input.referenceCode, 22), {
        x: pageWidth - margin - refW + 10,
        y: pageHeight - 69,
        size: 10.5,
        font: fontMono,
        color: C_WHITE,
      });
      page.drawText(new Date().toISOString().slice(0, 10), {
        x: pageWidth - margin - refW + 10,
        y: pageHeight - 80,
        size: 7.5,
        font: fontRegular,
        color: rgb(0.74, 0.75, 0.78),
      });

      return { page, y: pageHeight - bannerH - 18 };
    }

    // Continuation header on subsequent pages
    page.drawRectangle({
      x: 0,
      y: pageHeight - 44,
      width: pageWidth,
      height: 44,
      color: C_OBSIDIAN,
    });
    page.drawRectangle({
      x: 0,
      y: pageHeight - 44,
      width: pageWidth,
      height: 2.5,
      color: C_EMBER,
    });
    page.drawText(`BUILDMYRIG SPECIFICATION  |  ${toPdfSafeText(input.buildName, 45)}`, {
      x: margin,
      y: pageHeight - 27,
      size: 9.5,
      font: fontBold,
      color: C_WHITE,
    });
    page.drawText(`REF: ${toPdfSafeText(input.referenceCode, 22)}`, {
      x: pageWidth - margin - 135,
      y: pageHeight - 27,
      size: 9,
      font: fontMono,
      color: C_EMBER,
    });
    return { page, y: pageHeight - 64 };
  };

  let { page, y } = addPage(true);

  // Two-column Overview Cards: Customer Brief (Left) + Build & Power Brief (Right)
  const cardGap = 12;
  const cardW = (contentWidth - cardGap) / 2;
  const cardH = 122;

  // Left card: Customer Details
  page.drawRectangle({
    x: margin,
    y: y - cardH,
    width: cardW,
    height: cardH,
    color: C_FROST,
    borderColor: C_BORDER,
    borderWidth: 1,
  });
  page.drawRectangle({
    x: margin,
    y: y - 22,
    width: cardW,
    height: 22,
    color: C_OBSIDIAN_CARD,
  });
  page.drawText("CUSTOMER BRIEF & CONTACT", {
    x: margin + 10,
    y: y - 14.5,
    size: 8.5,
    font: fontBold,
    color: C_WHITE,
  });

  const custRows: Array<[string, string]> = [
    ["Name", toPdfSafeText(input.customer.fullName, 36)],
    ["Phone", toPdfSafeText(input.customer.phone, 24)],
    ["Email", toPdfSafeText(input.customer.email, 38)],
    ["Location", toPdfSafeText(input.customer.location || "Not specified", 32)],
    ["Timeline", toPdfSafeText(input.customer.timeline || "Ready to enquire", 32)],
  ];
  let cy = y - 38;
  for (const [k, v] of custRows) {
    page.drawText(`${k}:`, { x: margin + 10, y: cy, size: 8.5, font: fontBold, color: C_MUTED });
    page.drawText(v, { x: margin + 64, y: cy, size: 8.5, font: fontRegular, color: C_INK });
    cy -= 16;
  }

  // Right card: Build Purpose & Compatibility Summary
  const rx = margin + cardW + cardGap;
  page.drawRectangle({
    x: rx,
    y: y - cardH,
    width: cardW,
    height: cardH,
    color: C_EMBER_TINT,
    borderColor: C_EMBER,
    borderWidth: 1,
  });
  page.drawRectangle({
    x: rx,
    y: y - 22,
    width: cardW,
    height: 22,
    color: C_EMBER,
  });
  page.drawText("BUILD TARGET & POWER PROFILE", {
    x: rx + 10,
    y: y - 14.5,
    size: 8.5,
    font: fontBold,
    color: C_WHITE,
  });

  const purposeText = input.purpose
    ? PC_BUILD_PURPOSE_LABELS[input.purpose]
    : "Custom PC Configuration";
  const shopText = input.selectedShop
    ? `${input.selectedShop.name} (${input.selectedShop.city})`
    : "Master Catalogue Specification";

  page.drawText(toPdfSafeText(input.buildName, 34), {
    x: rx + 10,
    y: y - 38,
    size: 10.5,
    font: fontBold,
    color: C_INK,
  });
  page.drawText(`Purpose: ${toPdfSafeText(purposeText, 32)}`, {
    x: rx + 10,
    y: y - 53,
    size: 8.5,
    font: fontBold,
    color: C_EMBER_DARK,
  });
  page.drawText(`Shop: ${toPdfSafeText(shopText, 38)}`, {
    x: rx + 10,
    y: y - 67,
    size: 8,
    font: fontRegular,
    color: C_MUTED,
  });

  // Compatibility Badge + PSU Wattage Visual Meter
  const statusPalette =
    evaluation.overallOutcome === "COMPATIBLE"
      ? { bg: C_GREEN_BG, fg: C_GREEN, label: "VERIFIED COMPATIBLE" }
      : evaluation.overallOutcome === "INCOMPATIBLE"
        ? { bg: C_RED_BG, fg: C_RED, label: "CONFLICT DETECTED" }
        : { bg: C_AMBER_BG, fg: C_AMBER, label: "NEEDS MANUAL REVIEW" };

  page.drawRectangle({
    x: rx + 10,
    y: y - 91,
    width: 122,
    height: 16,
    color: statusPalette.bg,
    borderColor: statusPalette.fg,
    borderWidth: 0.75,
  });
  page.drawText(statusPalette.label, {
    x: rx + 16,
    y: y - 86,
    size: 7.5,
    font: fontBold,
    color: statusPalette.fg,
  });

  const peakWatts = evaluation.estimatedLoadWatts;
  const recWatts = evaluation.recommendedPsuWatts;
  page.drawText(`Load: ${peakWatts}W  |  PSU Rec: ${recWatts}W`, {
    x: rx + 10,
    y: y - 104,
    size: 8,
    font: fontBold,
    color: C_INK,
  });

  // Progress bar for load vs recommended PSU
  const barW = cardW - 20;
  const fillRatio = recWatts > 0 ? Math.min(1, Math.max(0.12, peakWatts / recWatts)) : 0.25;
  page.drawRectangle({
    x: rx + 10,
    y: y - 114,
    width: barW,
    height: 6,
    color: rgb(0.92, 0.87, 0.85),
  });
  page.drawRectangle({
    x: rx + 10,
    y: y - 114,
    width: barW * fillRatio,
    height: 6,
    color: C_EMBER,
  });

  y -= cardH + 16;

  // Optional Workload / Customer Notes Strip
  const combinedNotes = [input.purposeNotes, input.customer.notes].filter(Boolean).join(" | ");
  if (combinedNotes) {
    const noteLines = wrapLines(
      `Customer Requirements & Notes: ${combinedNotes}`,
      fontRegular,
      8.5,
      contentWidth - 20,
    );
    const boxH = Math.max(28, noteLines.length * 12 + 14);
    page.drawRectangle({
      x: margin,
      y: y - boxH,
      width: contentWidth,
      height: boxH,
      color: C_FROST,
      borderColor: C_BORDER,
      borderWidth: 0.8,
    });
    let ny = y - 14;
    for (const line of noteLines) {
      page.drawText(line, { x: margin + 10, y: ny, size: 8.5, font: fontRegular, color: C_INK });
      ny -= 12;
    }
    y -= boxH + 14;
  }

  // Section Header: Selected Hardware Bill of Materials
  const drawBomTableHeader = (targetPage: PDFPage, startY: number): number => {
    targetPage.drawText("SELECTED HARDWARE CONFIGURATION (BRAND & TECHNICAL SPECS)", {
      x: margin,
      y: startY,
      size: 10,
      font: fontBold,
      color: C_INK,
    });
    const tableHeaderY = startY - 22;
    targetPage.drawRectangle({
      x: margin,
      y: tableHeaderY,
      width: contentWidth,
      height: 18,
      color: C_OBSIDIAN_CARD,
    });
    targetPage.drawRectangle({
      x: margin,
      y: tableHeaderY,
      width: contentWidth,
      height: 2,
      color: C_EMBER,
    });
    targetPage.drawText("CATEGORY & BRAND", {
      x: margin + 8,
      y: tableHeaderY + 5.5,
      size: 7.5,
      font: fontBold,
      color: C_WHITE,
    });
    targetPage.drawText("MODEL & SPECIFICATIONS", {
      x: margin + 150,
      y: tableHeaderY + 5.5,
      size: 7.5,
      font: fontBold,
      color: C_WHITE,
    });
    targetPage.drawText("QTY", {
      x: pageWidth - margin - 102,
      y: tableHeaderY + 5.5,
      size: 7.5,
      font: fontBold,
      color: C_WHITE,
    });
    targetPage.drawText("STOCK", {
      x: pageWidth - margin - 68,
      y: tableHeaderY + 5.5,
      size: 7.5,
      font: fontBold,
      color: C_WHITE,
    });
    return tableHeaderY - 4;
  };

  y = drawBomTableHeader(page, y);

  input.items.forEach((entry, idx) => {
    const comp = entry.component;
    const profile = getBrandVisualProfile(comp.brand);
    const accent = hexToRgbColor(profile.accentHex);
    const specsLine = toPdfSafeText(
      formatCompactCardSpecs(comp).join(" | ") || comp.shortSpecSummary || comp.skuCode,
      95,
    );
    const modelLines = wrapLines(
      `${profile.displayName} ${comp.modelName}`,
      fontBold,
      9,
      255,
    ).slice(0, 2);
    const specLines = wrapLines(specsLine, fontRegular, 7.5, 255).slice(0, 2);
    const rowH = Math.max(36, modelLines.length * 11 + specLines.length * 10 + 12);

    if (y - rowH < 72) {
      const next = addPage(false);
      page = next.page;
      y = drawBomTableHeader(page, next.y);
    }

    const rowBg = idx % 2 === 0 ? C_WHITE : C_FROST;
    page.drawRectangle({
      x: margin,
      y: y - rowH,
      width: contentWidth,
      height: rowH,
      color: rowBg,
      borderColor: C_BORDER,
      borderWidth: 0.5,
    });
    // Left vertical brand color accent bar
    page.drawRectangle({
      x: margin,
      y: y - rowH,
      width: 4,
      height: rowH,
      color: accent,
    });

    // Category pill + Brand name badge
    page.drawText(toPdfSafeText(comp.category.name.toUpperCase(), 20), {
      x: margin + 10,
      y: y - 13,
      size: 7.5,
      font: fontBold,
      color: C_EMBER_DARK,
    });
    page.drawRectangle({
      x: margin + 10,
      y: y - 28,
      width: 42,
      height: 12,
      color: accent,
    });
    page.drawText(toPdfSafeText(profile.monogram.slice(0, 5), 5), {
      x: margin + 14,
      y: y - 24.5,
      size: 7,
      font: fontBold,
      color: C_WHITE,
    });
    page.drawText(toPdfSafeText(profile.displayName, 16), {
      x: margin + 56,
      y: y - 24.5,
      size: 8,
      font: fontBold,
      color: C_INK,
    });

    // Model + specs
    let my = y - 12;
    for (const ml of modelLines) {
      page.drawText(ml, { x: margin + 150, y: my, size: 9, font: fontBold, color: C_INK });
      my -= 11;
    }
    for (const sl of specLines) {
      page.drawText(sl, { x: margin + 150, y: my, size: 7.5, font: fontRegular, color: C_MUTED });
      my -= 9.5;
    }

    // Qty & Stock status
    page.drawText(`x${entry.quantity}`, {
      x: pageWidth - margin - 98,
      y: y - 18,
      size: 9,
      font: fontMono,
      color: C_INK,
    });
    const avail = comp.shopAvailability?.status ?? "CATALOG";
    const availColor = avail === "AVAILABLE" ? C_GREEN : avail === "LIMITED" ? C_AMBER : C_MUTED;
    page.drawText(toPdfSafeText(avail.replace(/_/g, " "), 12), {
      x: pageWidth - margin - 68,
      y: y - 18,
      size: 7,
      font: fontBold,
      color: availColor,
    });

    y -= rowH;
  });

  // Compatibility Key Checks + Shop Handoff Callout at end
  y -= 16;
  if (y < 120) {
    const next = addPage(false);
    page = next.page;
    y = next.y;
  }

  const keyChecks = evaluation.findings.slice(0, 4);
  if (keyChecks.length > 0) {
    const checkBoxH = 26 + keyChecks.length * 14;
    page.drawRectangle({
      x: margin,
      y: y - checkBoxH,
      width: contentWidth,
      height: checkBoxH,
      color: C_FROST,
      borderColor: C_BORDER,
      borderWidth: 0.8,
    });
    page.drawText("AUTOMATED HARDWARE COMPATIBILITY SUMMARY", {
      x: margin + 10,
      y: y - 14,
      size: 8.5,
      font: fontBold,
      color: C_INK,
    });
    let ky = y - 28;
    for (const f of keyChecks) {
      const fColor =
        f.status === "COMPATIBLE" ? C_GREEN : f.status === "INCOMPATIBLE" ? C_RED : C_AMBER;
      page.drawText(`[${f.status}]`, {
        x: margin + 10,
        y: ky,
        size: 7.5,
        font: fontBold,
        color: fColor,
      });
      page.drawText(toPdfSafeText(`${f.ruleName}: ${f.explanation}`, 92), {
        x: margin + 96,
        y: ky,
        size: 7.5,
        font: fontRegular,
        color: C_INK,
      });
      ky -= 14;
    }
    y -= checkBoxH + 14;
  }

  // Shop Contact / WhatsApp Handoff Card
  if (y < 76) {
    const next = addPage(false);
    page = next.page;
    y = next.y;
  }
  const ctaH = 54;
  page.drawRectangle({
    x: margin,
    y: y - ctaH,
    width: contentWidth,
    height: ctaH,
    color: C_OBSIDIAN,
    borderColor: C_EMBER,
    borderWidth: 1,
  });
  page.drawText(
    input.selectedShop
      ? `READY FOR SHOP QUOTATION: ${toPdfSafeText(input.selectedShop.name.toUpperCase(), 38)}`
      : "READY TO SHARE WITH ANY BUILDMYRIG APPROVED SHOP",
    {
      x: margin + 12,
      y: y - 18,
      size: 9,
      font: fontBold,
      color: C_EMBER,
    },
  );
  const contactLine = input.selectedShop
    ? `WhatsApp: ${toPdfSafeText(input.selectedShop.whatsappNumber, 24)}  |  Phone: ${toPdfSafeText(input.selectedShop.contactPhone, 22)}  |  ${toPdfSafeText(input.selectedShop.contactEmail, 36)}`
    : "Select any approved local shop on BuildMyRig to send this exact build specification directly over WhatsApp.";
  page.drawText(contactLine, {
    x: margin + 12,
    y: y - 34,
    size: 8,
    font: fontRegular,
    color: C_WHITE,
  });

  // Page Footer Stamp on every page
  pages.forEach((p, idx) => {
    p.drawText(
      `BuildMyRig Custom PC Report  |  No Commercial Prices Disclosed  |  Page ${idx + 1} of ${pages.length}`,
      {
        x: margin,
        y: 22,
        size: 7.5,
        font: fontRegular,
        color: C_MUTED,
      },
    );
  });

  return doc.save();
}
