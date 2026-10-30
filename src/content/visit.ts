/** Site-visit story: photos taken on site, each tied to the reported problem it illustrates. */
import type { AppLocale } from '@/i18n'

type Text = Record<AppLocale, string>

export interface VisitChapter {
  id: string
  image: string
  tone: 'warn' | 'crit' | 'info'
  kicker: Text
  title: Text
  caption: Text
  points: Record<AppLocale, string[]>
  answer: Text
}

export const VISIT_INTRO: { title: Text; text: Text; company: Record<AppLocale, string[]> } = {
  title: { en: 'The industrial visit', fr: 'La visite industrielle', ar: 'الزيارة الصناعية' },
  text: {
    en: 'Before the dashboard: what we saw on site. These are observations and reported issues, not measured statistics.',
    fr: 'Avant le tableau de bord : ce que nous avons vu sur site. Ce sont des observations et des problèmes rapportés, pas des statistiques mesurées.',
    ar: 'قبل لوحة القيادة: ما شاهدناه في الموقع. هذه ملاحظات ومشاكل مُبلَّغ عنها وليست إحصاءات مقاسة.',
  },
  company: {
    en: ['Manufacturer of construction products (tile adhesives CERACOL and EXTRACOL seen on site)', 'Uses QAD ERP and GPAO, FIFO rotation', 'Paper entry, exit and transfer slips; physical inventory about every six months'],
    fr: ['Fabricant de produits de construction (colles CERACOL et EXTRACOL vues sur site)', 'Utilise QAD ERP et GPAO, rotation FIFO', "Bons d'entrée, de sortie et de transfert papier ; inventaire physique environ tous les six mois"],
    ar: ['مُصنّع لمواد البناء (لواصق البلاط CERACOL وEXTRACOL شوهدت في الموقع)', 'يستخدم QAD ERP وGPAO وتدوير FIFO', 'وصولات ورقية للدخول والخروج والنقل؛ جرد مادي كل ستة أشهر تقريباً'],
  },
}

const base = import.meta.env.BASE_URL
export const VISIT_LOGO = `${base}site/derbigum-logo.png`

export const VISIT_CHAPTERS: VisitChapter[] = [
  {
    id: 'indoor', image: `${base}site/warehouse-indoor.jpg`, tone: 'warn',
    kicker: { en: 'Photo 1 · Indoor storage', fr: 'Photo 1 · Stockage intérieur', ar: 'صورة 1 · التخزين الداخلي' },
    title: { en: 'Products side by side, no clear zones', fr: 'Produits côte à côte, sans zones claires', ar: 'منتجات متجاورة دون مناطق واضحة' },
    caption: {
      en: 'Big bags, wrapped pallets of CERACOL and opened or loose bags share the same floor space.',
      fr: 'Big bags, palettes filmées de CERACOL et sacs ouverts ou en vrac occupent le même espace.',
      ar: 'أكياس كبيرة ومنصّات CERACOL ملفوفة وأكياس مفتوحة تتقاسم المساحة نفسها.',
    },
    points: {
      en: ['Raw, semi-finished and finished products can sit together', 'No visible shelf position or lot label at pallet level', 'Hard to tell which pallet is older, so FIFO depends on memory', 'Opened bags on top of pallets: unclear stock quantity'],
      fr: ['Matières premières, semi-finis et finis peuvent être mélangés', "Pas de position d'étagère ni d'étiquette lot visible au niveau palette", 'Difficile de savoir quelle palette est la plus ancienne : le FIFO repose sur la mémoire', 'Sacs ouverts sur les palettes : quantité en stock incertaine'],
      ar: ['قد تتجاور المواد الأولية ونصف المصنّعة والنهائية', 'لا موضع رف ولا ملصق دفعة ظاهر على مستوى المنصّة', 'يصعب معرفة المنصّة الأقدم فيعتمد FIFO على الذاكرة', 'أكياس مفتوحة فوق المنصّات: كمية المخزون غير واضحة'],
    },
    answer: {
      en: 'Digital map with shelf positions and zone rules, plus a FIFO pick recommendation.',
      fr: "Carte numérique avec positions d'étagère et règles de zones, plus recommandation de prélèvement FIFO.",
      ar: 'خريطة رقمية بمواضع الرفوف وقواعد المناطق مع توصية سحب FIFO.',
    },
  },
  {
    id: 'outdoor', image: `${base}site/yard-outdoor.jpg`, tone: 'crit',
    kicker: { en: 'Photo 2 · Outdoor yard', fr: 'Photo 2 · Cour extérieure', ar: 'صورة 2 · الساحة الخارجية' },
    title: { en: 'Stock stored outside under black plastic', fr: 'Stock entreposé dehors sous bâche noire', ar: 'مخزون خارجي تحت غطاء بلاستيكي أسود' },
    caption: {
      en: 'A pallet of product waits in the yard, covered by a black sheet, outside any storage zone.',
      fr: "Une palette attend dans la cour, recouverte d'une bâche noire, hors de toute zone de stockage.",
      ar: 'منصّة منتجات تنتظر في الساحة مغطاة بغطاء أسود خارج أي منطقة تخزين.',
    },
    points: {
      en: ['A cover hides the labels, so the product and its status are not visible', 'Location is known only by whoever placed it', 'Exposure to weather and heat is not recorded', 'No QC state or expiry date can be read from the pallet'],
      fr: ["La bâche masque les étiquettes : produit et statut non visibles", "L'emplacement n'est connu que de celui qui l'a posé", "L'exposition à la météo et à la chaleur n'est pas enregistrée", 'Ni statut CQ ni date de péremption lisibles sur la palette'],
      ar: ['الغطاء يخفي الملصقات فلا يظهر المنتج ولا حالته', 'الموقع معروف لمن وضعه فقط', 'التعرّض للطقس والحرارة غير مسجّل', 'لا يمكن قراءة حالة الجودة أو الصلاحية من المنصّة'],
    },
    answer: {
      en: 'Every lot carries a QR code and a recorded location, including temporary or outdoor areas.',
      fr: 'Chaque lot porte un QR code et un emplacement enregistré, y compris en zone temporaire ou extérieure.',
      ar: 'كل دفعة تحمل رمز QR وموقعاً مسجّلاً بما في ذلك المناطق المؤقتة أو الخارجية.',
    },
  },
  {
    id: 'extracol', image: `${base}site/extracol-pallet.jpg`, tone: 'info',
    kicker: { en: 'Photo 3 · Finished product', fr: 'Photo 3 · Produit fini', ar: 'صورة 3 · المنتج النهائي' },
    title: { en: 'EXTRACOL CB 200: well stacked, but only the bag is identified', fr: 'EXTRACOL CB 200 : bien empilé, mais seul le sac est identifié', ar: 'EXTRACOL CB 200: تكديس جيد لكن التعريف على الكيس فقط' },
    caption: {
      en: '25 kg powder bags, stretch-wrapped. The product name is clear; the lot, QC state and expiry are not visible at pallet level.',
      fr: 'Sacs de poudre de 25 kg filmés. Le nom du produit est clair ; lot, statut CQ et péremption ne sont pas visibles au niveau palette.',
      ar: 'أكياس مسحوق 25 كغ ملفوفة. اسم المنتج واضح بينما الدفعة وحالة الجودة والصلاحية غير ظاهرة على المنصّة.',
    },
    points: {
      en: ['The bag shows the product, not the lot or its quality decision', 'A white tape is the only sign of a product waiting for QC', 'Pallets of different dates look identical from the aisle'],
      fr: ['Le sac indique le produit, pas le lot ni la décision qualité', "Un ruban blanc est le seul signe d'un produit en attente de CQ", "Des palettes de dates différentes se ressemblent depuis l'allée"],
      ar: ['الكيس يُظهر المنتج لا الدفعة ولا قرار الجودة', 'الشريط الأبيض هو العلامة الوحيدة لمنتج ينتظر المراقبة', 'منصّات بتواريخ مختلفة تبدو متطابقة من الممر'],
    },
    answer: {
      en: 'A QR label per lot, and a QC gate that blocks dispatch of anything not approved.',
      fr: 'Une étiquette QR par lot et un verrou qualité qui bloque toute expédition non approuvée.',
      ar: 'ملصقة QR لكل دفعة وبوابة جودة تمنع شحن أي شيء غير معتمد.',
    },
  },
  {
    id: 'qad', image: `${base}site/qad-locations.jpg`, tone: 'info',
    kicker: { en: 'Photo 4 · ERP location list', fr: "Photo 4 · Liste d'emplacements ERP", ar: 'صورة 4 · قائمة مواقع النظام' },
    title: { en: 'The ERP knows zones, not shelf positions', fr: "L'ERP connaît les zones, pas les positions d'étagère", ar: 'النظام يعرف المناطق لا مواضع الرفوف' },
    caption: {
      en: 'A printed QAD location table: 15 locations (PB999, PBIN01, PBMP01, PBNC01, PBPF01, PBREJET, PBRETOUR...) with a status for each.',
      fr: 'Table QAD imprimée : 15 emplacements (PB999, PBIN01, PBMP01, PBNC01, PBPF01, PBREJET, PBRETOUR...) avec un statut chacun.',
      ar: 'جدول مواقع QAD مطبوع: 15 موقعاً (PB999 وPBIN01 وPBMP01 وPBNC01 وPBPF01 وPBREJET وPBRETOUR...) لكل منها حالة.',
    },
    points: {
      en: ['Statuses exist (CONFORME, NON-CONF, QUALITE, REJET, RETOUR) but only per zone', 'Nothing says where a given lot sits on the floor', 'The list itself circulates on paper', 'Our digital zones are mapped on these locations'],
      fr: ['Les statuts existent (CONFORME, NON-CONF, QUALITE, REJET, RETOUR) mais par zone seulement', "Rien n'indique où se trouve un lot précis au sol", 'La liste elle-même circule sur papier', 'Nos zones numériques sont alignées sur ces emplacements'],
      ar: ['الحالات موجودة (CONFORME وNON-CONF وQUALITE وREJET وRETOUR) لكن لكل منطقة فقط', 'لا شيء يحدد مكان دفعة معينة على الأرض', 'القائمة نفسها تتداول ورقياً', 'مناطقنا الرقمية مطابقة لهذه المواقع'],
    },
    answer: {
      en: 'A lot-level layer on top of the ERP zones. The prototype simulates this link and is not connected to QAD.',
      fr: "Une couche au niveau du lot au-dessus des zones ERP. Le prototype simule ce lien et n'est pas connecté à QAD.",
      ar: 'طبقة على مستوى الدفعة فوق مناطق النظام. النموذج يحاكي هذا الربط وليس متصلاً بـ QAD.',
    },
  },
]

export const VISIT_UI: Record<string, Text> = {
  scroll: { en: 'Scroll to follow the visit', fr: 'Faites défiler pour suivre la visite', ar: 'مرّر لمتابعة الزيارة' },
  seen: { en: 'What we observed', fr: 'Ce que nous avons observé', ar: 'ما لاحظناه' },
  answer: { en: 'How the system answers', fr: 'Réponse du système', ar: 'إجابة النظام' },
  problemTitle: { en: 'So, what is the problem?', fr: 'Alors, quel est le problème ?', ar: 'إذن، ما المشكلة؟' },
  problemText: {
    en: 'The company has an ERP and a FIFO policy, but the physical flow is not tied to the ERP in real time. Movements, locations and QC status travel on paper and visual marks, so reliability depends on people remembering and communicating correctly.',
    fr: "L'entreprise a un ERP et une politique FIFO, mais le flux physique n'est pas relié à l'ERP en temps réel. Mouvements, emplacements et statut CQ circulent sur papier et par repères visuels : la fiabilité dépend de la mémoire et de la communication.",
    ar: 'للشركة نظام ERP وسياسة FIFO لكن التدفق المادي غير مرتبط بالنظام آنياً. الحركات والمواقع وحالة الجودة تنتقل بالورق والعلامات البصرية فتعتمد الموثوقية على ذاكرة الأفراد وتواصلهم.',
  },
  incident: {
    en: 'Reported incident: a product awaiting quality control was sent directly to a customer.',
    fr: 'Incident rapporté : un produit en attente de contrôle qualité a été envoyé directement à un client.',
    ar: 'حادثة مُبلَّغ عنها: إرسال منتج ينتظر مراقبة الجودة مباشرة إلى زبون.',
  },
  open: { en: 'Open the dashboard', fr: 'Ouvrir le tableau de bord', ar: 'افتح لوحة القيادة' },
  skip: { en: 'Skip to the dashboard', fr: 'Aller au tableau de bord', ar: 'انتقل إلى لوحة القيادة' },
  back: { en: 'Back to home', fr: "Retour à l'accueil", ar: 'العودة للرئيسية' },
  note: {
    en: 'Observations and reported issues, not measured statistics.',
    fr: 'Observations et problèmes rapportés, pas des statistiques mesurées.',
    ar: 'ملاحظات ومشاكل مُبلَّغ عنها وليست إحصاءات مقاسة.',
  },
}
