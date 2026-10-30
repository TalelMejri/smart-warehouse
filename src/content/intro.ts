/** Opening sequence shown before the simulation: site photos, the problem, and the ERP location list. */
import type { AppLocale } from '@/i18n'

type Text = Record<AppLocale, string>

export interface ErpLocation { code: string; description: string; status: string }

/** Transcribed from the printed QAD location table photographed on site (15 locations, site PB). */
export const ERP_LOCATIONS: ErpLocation[] = [
  { code: 'PB999', description: 'Stock ATELIER MP', status: 'PROD' },
  { code: 'PBAT01', description: 'ATELIER PB PF', status: 'ATELIER' },
  { code: 'PBIN01', description: 'INSPECTION PB', status: 'QUALITE' },
  { code: 'PBIN02', description: 'LABORATOIRE PB', status: 'QUALITE' },
  { code: 'PBMP01', description: 'MAGASIN MP PB', status: 'CONFORME' },
  { code: 'PBMP80', description: 'CONSOMMABLE PB', status: 'PROD' },
  { code: 'PBMP90', description: 'SORTIE PRÊT MP PB', status: 'PRET' },
  { code: 'PBMPBK', description: 'MAGASIN MP PB SITE BK', status: 'CONFORME' },
  { code: 'PBMPPB', description: 'MAGASIN MP PB SITE PB', status: 'CONFORME' },
  { code: 'PBMPPN', description: 'MAGASIN MP PB SITE PN', status: 'CONFORME' },
  { code: 'PBNC01', description: 'ZONE NON CONFORME PB', status: 'NON-CONF' },
  { code: 'PBPF01', description: 'PF LOCAL PB', status: 'CONFORME' },
  { code: 'PBPF02', description: 'PF EXPORT PB', status: 'EXPORT' },
  { code: 'PBREJET', description: 'REJET PB', status: 'REJET' },
  { code: 'PBRETOUR', description: 'RETOUR PB', status: 'RETOUR' },
]

/**
 * Simulated mapping used by the prototype: which ERP location a demo lot would be booked under,
 * from its warehouse zone and QC status. This is an illustration, not an extract from QAD.
 */
export function erpLocationFor(zone: string, qc: string): string {
  if (zone === 'QCQ' || zone === 'RET') {
    if (qc === 'REJECTED') return zone === 'RET' ? 'PBREJET' : 'PBNC01'
    if (qc === 'EXPIRED') return 'PBNC01'
  }
  const map: Record<string, string> = { REC: 'PBIN01', INS: 'PBIN01', QCQ: 'PBIN02', RM: 'PBMP01', SF: 'PBAT01', FG: 'PBPF01', RET: 'PBRETOUR', PCK: 'PBMP90' }
  return map[zone] ?? 'PB999'
}

export const INTRO_PHOTOS: { id: string; src: string; tag: Text; line: Text }[] = [
  {
    id: 'indoor', src: 'site/warehouse-indoor.jpg',
    tag: { en: 'The plant', fr: "L'usine", ar: 'المصنع' },
    line: {
      en: 'Big bags, pallets and opened bags share one floor. No shelf position, no lot label at pallet level.',
      fr: "Big bags, palettes et sacs ouverts sur le même sol. Pas de position d'étagère ni d'étiquette lot au niveau palette.",
      ar: 'أكياس كبيرة ومنصّات وأكياس مفتوحة على أرضية واحدة. لا موضع رف ولا ملصق دفعة على المنصّة.',
    },
  },
  {
    id: 'outdoor', src: 'site/yard-outdoor.jpg',
    tag: { en: 'Our problem', fr: 'Notre problème', ar: 'مشكلتنا' },
    line: {
      en: 'Stock waiting outdoors under black plastic: product, status and location are invisible.',
      fr: 'Stock en attente dehors sous bâche noire : produit, statut et emplacement invisibles.',
      ar: 'مخزون ينتظر في الخارج تحت غطاء أسود: المنتج وحالته وموقعه غير مرئية.',
    },
  },
  {
    id: 'extracol', src: 'site/extracol-pallet.jpg',
    tag: { en: 'Our problem', fr: 'Notre problème', ar: 'مشكلتنا' },
    line: {
      en: 'The bag names the product, not the lot, the QC decision or the expiry. A white tape is the only QC mark.',
      fr: "Le sac nomme le produit, pas le lot, la décision CQ ni la péremption. Un ruban blanc est le seul repère CQ.",
      ar: 'الكيس يذكر المنتج لا الدفعة ولا قرار الجودة ولا الصلاحية. الشريط الأبيض هو العلامة الوحيدة.',
    },
  },
]

export const INTRO_UI: Record<string, Text> = {
  boot: { en: 'Initialising the Smart Warehouse simulation', fr: 'Initialisation de la simulation Smart Warehouse', ar: 'تهيئة محاكاة Smart Warehouse' },
  bootSub: { en: 'From paper-based operations to intelligent traceability', fr: "Des opérations papier à la traçabilité intelligente", ar: 'من العمليات الورقية إلى التتبّع الذكي' },
  photosTitle: { en: 'Step 1 · What we saw on site', fr: "Étape 1 · Ce que nous avons vu sur site", ar: 'الخطوة 1 · ما رأيناه في الموقع' },
  erpTitle: { en: 'Step 2 · What the ERP knows', fr: "Étape 2 · Ce que l'ERP connaît", ar: 'الخطوة 2 · ما يعرفه نظام ERP' },
  erpSub: {
    en: 'One entry per zone, with a status. Updated from paper slips, so it is not a live picture of the floor (reported).',
    fr: "Une entrée par zone, avec un statut. Mise à jour à partir de bons papier : ce n'est pas une image en temps réel du terrain (rapporté).",
    ar: 'مدخل لكل منطقة مع حالة. يُحدَّث من وصولات ورقية فليس صورة آنية للأرضية (مُبلَّغ عنه).',
  },
  colLoc: { en: 'Location', fr: 'Emplacement', ar: 'الموقع' },
  colDesc: { en: 'Description', fr: 'Description', ar: 'الوصف' },
  colStatus: { en: 'ERP status', fr: 'Statut ERP', ar: 'حالة النظام' },
  colProducts: { en: 'Products booked here (demo)', fr: 'Produits rattachés (démo)', ar: 'المنتجات المسجّلة هنا (تجريبي)' },
  none: { en: 'none in demo', fr: 'aucun en démo', ar: 'لا شيء في العرض' },
  colLot: { en: 'Lot / shelf', fr: 'Lot / étagère', ar: 'الدفعة / الرف' },
  colSync: { en: 'Live', fr: 'Temps réel', ar: 'آني' },
  notTracked: { en: 'not tracked', fr: 'non suivi', ar: 'غير متتبَّع' },
  notLive: { en: 'not real-time', fr: 'pas en temps réel', ar: 'غير آني' },
  gap: {
    en: 'The ERP says which zone. It does not say which lot is on which shelf, right now.',
    fr: "L'ERP dit quelle zone. Il ne dit pas quel lot est sur quelle étagère, maintenant.",
    ar: 'النظام يحدد المنطقة. لكنه لا يحدد أي دفعة على أي رف الآن.',
  },
  launchTitle: { en: 'Step 3 · The Smart Warehouse layer', fr: 'Étape 3 · La couche Smart Warehouse', ar: 'الخطوة 3 · طبقة Smart Warehouse' },
  launchSub: { en: 'QR lots · live locations · QC gate · FIFO · audit trail', fr: 'Lots QR · emplacements en direct · verrou CQ · FIFO · audit', ar: 'دفعات QR · مواقع مباشرة · بوابة جودة · FIFO · تدقيق' },
  launching: { en: 'Launching simulation…', fr: 'Lancement de la simulation…', ar: 'جارٍ تشغيل المحاكاة…' },
  skip: { en: 'Skip', fr: 'Passer', ar: 'تخطي' },
  enter: { en: 'Enter now', fr: 'Entrer maintenant', ar: 'ادخل الآن' },
  note: {
    en: 'Observations and reported issues from our industrial visit. Prototype only, not connected to QAD.',
    fr: "Observations et problèmes rapportés lors de notre visite. Prototype, non connecté à QAD.",
    ar: 'ملاحظات ومشاكل مُبلَّغ عنها من زيارتنا الصناعية. نموذج أولي غير متصل بـ QAD.',
  },
}
