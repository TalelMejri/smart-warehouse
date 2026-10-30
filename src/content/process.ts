/**
 * AS-IS / TO-BE process content.
 * AS-IS statements are limited to what was observed or reported during the industrial visit.
 * Nothing here is a measured value.
 */
import type { AppLocale } from '@/i18n'

export interface StageText {
  title: string
  what: string
  info: string
  role: string
  /** AS-IS: reported risks / TO-BE: controls enforced by the system */
  risk: string
  /** AS-IS: improvement opportunity / TO-BE: digital transformation introduced */
  digital: string
}

export interface Stage {
  id: string
  /** Paper document (AS-IS) or digital record (TO-BE) produced at this stage */
  artifact: string | null
  observed?: boolean
  text: Record<AppLocale, StageText>
}

export const AS_IS: Stage[] = [
  {
    id: 'arrival', artifact: 'deliveryNote',
    text: {
      en: { title: 'Material arrival', what: 'The supplier truck arrives and goods are unloaded in the receiving area.', info: 'Supplier delivery note (paper).', role: 'Receiving operator', risk: 'No digital record exists yet; the lot only exists on the supplier document.', digital: 'Opportunity: register the lot digitally at the dock.' },
      fr: { title: 'Arrivée de la matière', what: 'Le camion du fournisseur arrive et la marchandise est déchargée en zone de réception.', info: 'Bon de livraison fournisseur (papier).', role: 'Opérateur de réception', risk: "Aucun enregistrement numérique n'existe encore ; le lot n'existe que sur le document fournisseur.", digital: 'Opportunité : enregistrer le lot numériquement au quai.' },
      ar: { title: 'وصول المادة', what: 'تصل شاحنة المورّد وتُفرَّغ البضاعة في منطقة الاستلام.', info: 'وصل تسليم المورّد (ورقي).', role: 'عامل الاستلام', risk: 'لا يوجد أي سجل رقمي بعد؛ الدفعة موجودة فقط على وثيقة المورّد.', digital: 'فرصة: تسجيل الدفعة رقمياً عند الرصيف.' },
    },
  },
  {
    id: 'inspection', artifact: null,
    text: {
      en: { title: 'Receiving inspection', what: 'Quantities and packaging are checked against the delivery note.', info: 'Handwritten remarks, if any.', role: 'Receiving operator', risk: 'Inspection results are not linked to a lot record.', digital: 'Opportunity: record the inspection result on the lot.' },
      fr: { title: 'Contrôle à la réception', what: "Les quantités et l'emballage sont vérifiés par rapport au bon de livraison.", info: 'Remarques manuscrites, le cas échéant.', role: 'Opérateur de réception', risk: "Le résultat du contrôle n'est pas rattaché à un enregistrement de lot.", digital: 'Opportunité : enregistrer le résultat du contrôle sur le lot.' },
      ar: { title: 'فحص الاستلام', what: 'تُراجَع الكميات والتغليف مقارنةً بوصل التسليم.', info: 'ملاحظات مكتوبة باليد عند الحاجة.', role: 'عامل الاستلام', risk: 'نتيجة الفحص غير مرتبطة بسجل الدفعة.', digital: 'فرصة: تسجيل نتيجة الفحص على الدفعة.' },
    },
  },
  {
    id: 'office', artifact: 'entrySlip', observed: true,
    text: {
      en: { title: 'Receiving office', what: 'A paper entry slip is prepared; the stock is then updated in QAD ERP.', info: 'Paper entry slip; later ERP entry.', role: 'Receiving office clerk', risk: 'Reported: stock information is not always reliable and is updated with delay.', digital: 'Opportunity: one digital receipt updates stock immediately.' },
      fr: { title: 'Bureau de réception', what: "Un bon d'entrée papier est établi ; le stock est ensuite mis à jour dans l'ERP QAD.", info: "Bon d'entrée papier ; saisie ERP ultérieure.", role: 'Agent du bureau de réception', risk: 'Signalé : les informations de stock ne sont pas toujours fiables et sont mises à jour avec retard.', digital: 'Opportunité : une réception numérique met à jour le stock immédiatement.' },
      ar: { title: 'مكتب الاستلام', what: 'يُحرَّر وصل دخول ورقي، ثم يُحدَّث المخزون في نظام QAD ERP.', info: 'وصل دخول ورقي؛ إدخال لاحق في ERP.', role: 'موظف مكتب الاستلام', risk: 'مُبلَّغ عنه: معلومات المخزون ليست موثوقة دائماً وتُحدَّث بتأخير.', digital: 'فرصة: استلام رقمي واحد يحدّث المخزون فوراً.' },
    },
  },
  {
    id: 'qc', artifact: 'whiteTape', observed: true,
    text: {
      en: { title: 'Quality control', what: 'Products waiting for quality control are identified with white tape.', info: 'Physical tape marking; QC result communicated outside the stock record.', role: 'Quality inspector', risk: 'Reported incident: a product awaiting QC was sent directly to a customer.', digital: 'Opportunity: a QC status on the lot that blocks dispatch.' },
      fr: { title: 'Contrôle qualité', what: 'Les produits en attente de contrôle qualité sont identifiés par un ruban blanc.', info: 'Marquage physique par ruban ; résultat CQ communiqué hors de la fiche de stock.', role: 'Contrôleur qualité', risk: 'Incident signalé : un produit en attente de CQ a été envoyé directement à un client.', digital: "Opportunité : un statut CQ sur le lot qui bloque l'expédition." },
      ar: { title: 'مراقبة الجودة', what: 'تُعرَّف المنتجات المنتظرة لمراقبة الجودة بشريط أبيض.', info: 'وسم مادي بالشريط؛ نتيجة المراقبة تُبلَّغ خارج سجل المخزون.', role: 'مراقب الجودة', risk: 'حادثة مُبلَّغ عنها: أُرسل منتج ينتظر المراقبة مباشرةً إلى زبون.', digital: 'فرصة: حالة جودة على الدفعة تمنع الشحن.' },
    },
  },
  {
    id: 'storage', artifact: 'transferSlip', observed: true,
    text: {
      en: { title: 'Raw-material storage', what: 'Goods are stored in the raw-material area; FIFO is applied manually. Physical inventory about every six months.', info: 'Paper transfer slips; no position-level location record.', role: 'Storekeeper', risk: 'Reported: disorganization, difficulty locating products, new products placed behind older ones, overlapping areas, some products stored outdoors under black plastic bags, expired products found at inventory.', digital: 'Opportunity: assigned shelf/position per lot and placement rules.' },
      fr: { title: 'Stockage matières premières', what: "Les marchandises sont stockées en zone matières premières ; le FIFO est appliqué manuellement. Inventaire physique environ tous les six mois.", info: "Bons de transfert papier ; pas d'emplacement enregistré par position.", role: 'Magasinier', risk: "Signalé : désorganisation, difficulté à localiser les produits, nouveaux produits placés derrière les anciens, zones qui se chevauchent, certains produits stockés dehors sous sacs plastiques noirs, produits périmés découverts à l'inventaire.", digital: 'Opportunité : étagère/position attribuée par lot et règles de placement.' },
      ar: { title: 'تخزين المواد الأولية', what: 'تُخزَّن البضاعة في منطقة المواد الأولية؛ يُطبَّق FIFO يدوياً. جرد فعلي تقريباً كل ستة أشهر.', info: 'وصولات تحويل ورقية؛ لا يوجد سجل موقع على مستوى الموضع.', role: 'أمين المخزن', risk: 'مُبلَّغ عنه: فوضى في التخزين، صعوبة في تحديد مكان المنتجات، وضع المنتجات الجديدة خلف القديمة، تداخل المناطق، تخزين بعض المنتجات في الخارج تحت أكياس بلاستيكية سوداء، اكتشاف منتجات منتهية الصلاحية أثناء الجرد.', digital: 'فرصة: رف/موضع مُخصَّص لكل دفعة وقواعد تخزين.' },
    },
  },
  {
    id: 'gpao', artifact: null,
    text: {
      en: { title: 'GPAO', what: 'Production needs are planned in the GPAO (computer-aided production management).', info: 'Production plan.', role: 'Production planner', risk: 'Planning can rely on stock figures that are not up to date when ERP updates are delayed.', digital: 'Opportunity: provide current, lot-level stock to planning (future integration).' },
      fr: { title: 'GPAO', what: 'Les besoins de production sont planifiés dans la GPAO (gestion de production assistée par ordinateur).', info: 'Plan de production.', role: 'Planificateur de production', risk: "La planification peut s'appuyer sur des chiffres de stock non à jour lorsque les mises à jour ERP sont retardées.", digital: 'Opportunité : fournir un stock actuel, par lot, à la planification (intégration future).' },
      ar: { title: 'GPAO', what: 'تُخطَّط احتياجات الإنتاج في نظام GPAO (إدارة الإنتاج بمساعدة الحاسوب).', info: 'خطة الإنتاج.', role: 'مخطط الإنتاج', risk: 'قد يعتمد التخطيط على أرقام مخزون غير محدَّثة عند تأخر تحديثات ERP.', digital: 'فرصة: توفير مخزون محدَّث على مستوى الدفعة للتخطيط (تكامل مستقبلي).' },
    },
  },
  {
    id: 'mo', artifact: 'manufacturingOrder',
    text: {
      en: { title: 'Manufacturing order', what: 'A manufacturing order is issued for the workshop.', info: 'Manufacturing order document.', role: 'Production planner', risk: 'The order does not identify which lots should be consumed.', digital: 'Opportunity: link the order reference to the picked lots.' },
      fr: { title: 'Ordre de fabrication', what: "Un ordre de fabrication est émis pour l'atelier.", info: "Document d'ordre de fabrication.", role: 'Planificateur de production', risk: "L'ordre n'identifie pas les lots à consommer.", digital: "Opportunité : relier la référence de l'ordre aux lots prélevés." },
      ar: { title: 'أمر التصنيع', what: 'يُصدَر أمر تصنيع للورشة.', info: 'وثيقة أمر التصنيع.', role: 'مخطط الإنتاج', risk: 'لا يحدّد الأمر الدفعات الواجب استهلاكها.', digital: 'فرصة: ربط مرجع الأمر بالدفعات المسحوبة.' },
    },
  },
  {
    id: 'picking', artifact: 'pickingList', observed: true,
    text: {
      en: { title: 'Picking list', what: 'A paper picking list is prepared for the storekeeper.', info: 'Paper picking list.', role: 'Storekeeper', risk: 'Lot choice depends on what the storekeeper can reach and remember; FIFO and expiry are checked manually.', digital: 'Opportunity: system-recommended FIFO sequence with eligibility checks.' },
      fr: { title: 'Liste de prélèvement', what: 'Une liste de prélèvement papier est préparée pour le magasinier.', info: 'Liste de prélèvement papier.', role: 'Magasinier', risk: "Le choix du lot dépend de ce que le magasinier peut atteindre et se rappeler ; FIFO et péremption sont vérifiés manuellement.", digital: "Opportunité : séquence FIFO recommandée par le système avec contrôles d'éligibilité." },
      ar: { title: 'قائمة السحب', what: 'تُحضَّر قائمة سحب ورقية لأمين المخزن.', info: 'قائمة سحب ورقية.', role: 'أمين المخزن', risk: 'اختيار الدفعة يعتمد على ما يمكن لأمين المخزن الوصول إليه وتذكّره؛ يُراجَع FIFO والصلاحية يدوياً.', digital: 'فرصة: تسلسل FIFO يوصي به النظام مع فحوص الأهلية.' },
    },
  },
  {
    id: 'supply', artifact: 'exitSlip', observed: true,
    text: {
      en: { title: 'Production supply', what: 'Materials are delivered to the production line; the exit is recorded on an exit slip.', info: 'Paper exit slip; later ERP entry.', role: 'Storekeeper / production', risk: 'Lot-to-order traceability depends on paper records.', digital: 'Opportunity: confirm supply digitally against the order.' },
      fr: { title: 'Approvisionnement production', what: 'Les matières sont livrées à la ligne de production ; la sortie est enregistrée sur un bon de sortie.', info: 'Bon de sortie papier ; saisie ERP ultérieure.', role: 'Magasinier / production', risk: 'La traçabilité lot-ordre dépend des documents papier.', digital: "Opportunité : confirmer l'approvisionnement numériquement contre l'ordre." },
      ar: { title: 'تزويد الإنتاج', what: 'تُسلَّم المواد إلى خط الإنتاج؛ ويُسجَّل الخروج على وصل خروج.', info: 'وصل خروج ورقي؛ إدخال لاحق في ERP.', role: 'أمين المخزن / الإنتاج', risk: 'تتبّع الدفعة حتى أمر التصنيع يعتمد على السجلات الورقية.', digital: 'فرصة: تأكيد التزويد رقمياً مقابل الأمر.' },
    },
  },
]

export const TO_BE: Stage[] = [
  {
    id: 'digitalReceipt', artifact: 'RECEIPT',
    text: {
      en: { title: 'Digital receiving registration', what: 'The operator registers product, quantity, supplier, dates and delivery-note reference at the dock.', info: 'Lot record + RECEIPT event (timestamp, operator).', role: 'Receiving operator', risk: 'Control: quantity > 0, expiry after manufacturing date, expired goods refused at receipt.', digital: 'Paper entry slip replaced by a validated digital receipt.' },
      fr: { title: 'Enregistrement numérique de la réception', what: "L'opérateur enregistre produit, quantité, fournisseur, dates et référence du bon de livraison au quai.", info: 'Fiche lot + événement RECEIPT (horodatage, opérateur).', role: 'Opérateur de réception', risk: 'Contrôle : quantité > 0, péremption postérieure à la fabrication, marchandise périmée refusée.', digital: "Bon d'entrée papier remplacé par une réception numérique validée." },
      ar: { title: 'تسجيل رقمي للاستلام', what: 'يسجّل العامل المنتج والكمية والمورّد والتواريخ ومرجع وصل التسليم عند الرصيف.', info: 'سجل الدفعة + حدث الاستلام (الوقت، العامل).', role: 'عامل الاستلام', risk: 'ضبط: الكمية > 0، تاريخ الصلاحية بعد تاريخ الصنع، رفض البضاعة المنتهية الصلاحية.', digital: 'استبدال وصل الدخول الورقي باستلام رقمي مُتحقَّق منه.' },
    },
  },
  {
    id: 'qrId', artifact: 'QR',
    text: {
      en: { title: 'QR-based lot identification', what: 'A unique QR label is printed for the lot and attached to it.', info: 'QR code → URL of the lot record.', role: 'Receiving operator', risk: 'Control: one unique ID per lot; a scan identifies the digital record (not a physical verification).', digital: 'Lot identity readable by any phone, no manual transcription.' },
      fr: { title: 'Identification du lot par QR', what: 'Une étiquette QR unique est imprimée et apposée sur le lot.', info: 'QR code → URL de la fiche lot.', role: 'Opérateur de réception', risk: "Contrôle : un identifiant unique par lot ; un scan identifie l'enregistrement numérique (pas une vérification physique).", digital: "Identité du lot lisible par n'importe quel téléphone, sans retranscription." },
      ar: { title: 'تعريف الدفعة برمز QR', what: 'تُطبَع ملصقة QR فريدة وتُلصَق على الدفعة.', info: 'رمز QR ← رابط سجل الدفعة.', role: 'عامل الاستلام', risk: 'ضبط: معرّف فريد لكل دفعة؛ المسح يحدّد السجل الرقمي (وليس تحققاً مادياً).', digital: 'هوية الدفعة مقروءة بأي هاتف دون نسخ يدوي.' },
    },
  },
  {
    id: 'qcStatus', artifact: 'QC_DECISION',
    text: {
      en: { title: 'QC status registration', what: 'Every new lot starts as PENDING_QC; a QC inspector approves or rejects it in the system.', info: 'QC_DECISION event with inspector ID, timestamp and reason.', role: 'Quality inspector', risk: 'Control: only the QC role can decide; pending, rejected and expired lots cannot be picked or dispatched.', digital: 'White tape replaced by a status that the system enforces.' },
      fr: { title: 'Enregistrement du statut CQ', what: "Chaque nouveau lot démarre en PENDING_QC ; un contrôleur qualité l'approuve ou le rejette dans le système.", info: 'Événement QC_DECISION avec identifiant du contrôleur, horodatage et motif.', role: 'Contrôleur qualité', risk: 'Contrôle : seul le rôle CQ peut décider ; les lots en attente, rejetés et périmés ne peuvent être ni prélevés ni expédiés.', digital: 'Ruban blanc remplacé par un statut que le système fait respecter.' },
      ar: { title: 'تسجيل حالة الجودة', what: 'تبدأ كل دفعة جديدة بحالة «بانتظار المراقبة»؛ يوافق عليها مراقب الجودة أو يرفضها في النظام.', info: 'حدث قرار الجودة مع معرّف المراقب والوقت والسبب.', role: 'مراقب الجودة', risk: 'ضبط: دور الجودة فقط يمكنه القرار؛ الدفعات المنتظرة والمرفوضة والمنتهية لا يمكن سحبها ولا شحنها.', digital: 'استبدال الشريط الأبيض بحالة يفرضها النظام.' },
    },
  },
  {
    id: 'location', artifact: 'PUTAWAY',
    text: {
      en: { title: 'Assigned warehouse location', what: 'Approved lots are put away to a free shelf position in the zone matching their category.', info: 'PUTAWAY event, shelf + position on the lot.', role: 'Storekeeper', risk: 'Control: one lot per position; zones accept only their categories and QC states (no mixing, no overlap).', digital: 'Every lot visible on the digital map.' },
      fr: { title: "Emplacement attribué dans l'entrepôt", what: 'Les lots approuvés sont rangés sur une position libre de la zone correspondant à leur catégorie.', info: 'Événement PUTAWAY, étagère + position sur le lot.', role: 'Magasinier', risk: 'Contrôle : un lot par position ; chaque zone accepte uniquement ses catégories et statuts CQ (ni mélange, ni chevauchement).', digital: 'Chaque lot visible sur la carte numérique.' },
      ar: { title: 'موقع مُخصَّص في المستودع', what: 'تُخزَّن الدفعات المقبولة في موضع شاغر من المنطقة المطابقة لفئتها.', info: 'حدث التخزين، الرف + الموضع على الدفعة.', role: 'أمين المخزن', risk: 'ضبط: دفعة واحدة لكل موضع؛ كل منطقة تقبل فئاتها وحالات الجودة الخاصة بها فقط (لا خلط ولا تداخل).', digital: 'كل دفعة ظاهرة على الخريطة الرقمية.' },
    },
  },
  {
    id: 'inventoryUpdate', artifact: 'AUDIT',
    text: {
      en: { title: 'Digital inventory update', what: 'Each validated movement updates the stock immediately; rules run after every change.', info: 'Audit trail, alerts (expiry, low stock, missing location…).', role: 'System (rule engine)', risk: 'Control: daily expiry check, configurable thresholds, cycle counts with discrepancy alerts.', digital: 'Real-time stock instead of delayed re-keying.' },
      fr: { title: "Mise à jour numérique de l'inventaire", what: 'Chaque mouvement validé met à jour le stock immédiatement ; les règles sont réévaluées après chaque changement.', info: "Piste d'audit, alertes (péremption, stock bas, emplacement manquant…).", role: 'Système (moteur de règles)', risk: 'Contrôle : vérification quotidienne de péremption, seuils configurables, inventaires tournants avec alertes d’écart.', digital: 'Stock en temps réel au lieu d’une ressaisie différée.' },
      ar: { title: 'تحديث رقمي للمخزون', what: 'كل حركة مُتحقَّق منها تحدّث المخزون فوراً؛ وتُعاد تقييم القواعد بعد كل تغيير.', info: 'سجل التدقيق، التنبيهات (الصلاحية، مخزون منخفض، موقع مفقود…).', role: 'النظام (محرك القواعد)', risk: 'ضبط: فحص يومي للصلاحية، عتبات قابلة للضبط، جرد دوري مع تنبيهات الفروقات.', digital: 'مخزون آني بدلاً من إعادة إدخال متأخرة.' },
    },
  },
  {
    id: 'moRef', artifact: 'MO',
    text: {
      en: { title: 'GPAO / manufacturing order reference', what: 'The picking request carries the manufacturing order number issued by the GPAO.', info: 'MO reference stored on picked lots and events.', role: 'Production planner', risk: 'Boundary: GPAO and QAD remain the systems of record; the prototype only references them.', digital: 'Lot-to-order link without paper.' },
      fr: { title: "Référence GPAO / ordre de fabrication", what: "La demande de prélèvement porte le numéro d'ordre de fabrication émis par la GPAO.", info: 'Référence OF enregistrée sur les lots prélevés et les événements.', role: 'Planificateur de production', risk: "Limite : la GPAO et QAD restent les systèmes de référence ; le prototype ne fait que les référencer.", digital: 'Lien lot-ordre sans papier.' },
      ar: { title: 'مرجع GPAO / أمر التصنيع', what: 'يحمل طلب السحب رقم أمر التصنيع الصادر عن GPAO.', info: 'مرجع الأمر مُسجَّل على الدفعات المسحوبة والأحداث.', role: 'مخطط الإنتاج', risk: 'حدود: يبقى GPAO وQAD نظامَي المرجع؛ النموذج الأولي يشير إليهما فقط.', digital: 'ربط الدفعة بالأمر دون ورق.' },
    },
  },
  {
    id: 'fifoReco', artifact: 'FIFO',
    text: {
      en: { title: 'FIFO-based picking recommendation', what: 'The system lists eligible lots oldest-first and allocates the requested quantity.', info: 'Recommended picking sequence; FIFO_OVERRIDE event if bypassed.', role: 'Storekeeper', risk: 'Control: over-picking prevented; picking a newer lot needs a justification and raises an alert.', digital: 'Picking list generated from live stock.' },
      fr: { title: 'Recommandation de prélèvement FIFO', what: 'Le système liste les lots éligibles du plus ancien au plus récent et répartit la quantité demandée.', info: 'Séquence de prélèvement recommandée ; événement FIFO_OVERRIDE si contournée.', role: 'Magasinier', risk: 'Contrôle : sur-prélèvement empêché ; prélever un lot plus récent exige une justification et déclenche une alerte.', digital: 'Liste de prélèvement générée à partir du stock réel.' },
      ar: { title: 'توصية سحب وفق FIFO', what: 'يعرض النظام الدفعات المؤهلة من الأقدم إلى الأحدث ويوزّع الكمية المطلوبة.', info: 'تسلسل السحب الموصى به؛ حدث تجاوز FIFO عند المخالفة.', role: 'أمين المخزن', risk: 'ضبط: منع السحب الزائد؛ سحب دفعة أحدث يتطلب تبريراً ويُطلق تنبيهاً.', digital: 'قائمة سحب مُولَّدة من المخزون الفعلي.' },
    },
  },
  {
    id: 'validation', artifact: 'PRODUCTION_PICK',
    text: {
      en: { title: 'Digital movement validation', what: 'The picked quantity moves to the production picking zone as a staged sub-lot.', info: 'PRODUCTION_PICK event (from, to, quantity, operator).', role: 'Storekeeper', risk: 'Control: QC gate re-checked at the moment of picking.', digital: 'Transfer and picking slips replaced by validated events.' },
      fr: { title: 'Validation numérique du mouvement', what: 'La quantité prélevée passe en zone de prélèvement production sous forme de sous-lot.', info: 'Événement PRODUCTION_PICK (de, vers, quantité, opérateur).', role: 'Magasinier', risk: 'Contrôle : le verrou CQ est revérifié au moment du prélèvement.', digital: 'Bons de transfert et de prélèvement remplacés par des événements validés.' },
      ar: { title: 'تحقق رقمي من الحركة', what: 'تنتقل الكمية المسحوبة إلى منطقة سحب الإنتاج كدفعة فرعية.', info: 'حدث سحب للإنتاج (من، إلى، الكمية، العامل).', role: 'أمين المخزن', risk: 'ضبط: يُعاد فحص بوابة الجودة لحظة السحب.', digital: 'استبدال وصولات التحويل والسحب بأحداث مُتحقَّق منها.' },
    },
  },
  {
    id: 'supplyConfirm', artifact: 'PRODUCTION_SUPPLY',
    text: {
      en: { title: 'Production supply confirmation', what: 'Production confirms receipt of the staged material on the line.', info: 'PRODUCTION_SUPPLY event closing the lot chain.', role: 'Production', risk: 'Control: only staged sub-lots can be supplied; full chain visible on the lot page.', digital: 'Complete lot history from supplier to production order.' },
      fr: { title: "Confirmation d'approvisionnement production", what: 'La production confirme la réception de la matière préparée sur la ligne.', info: 'Événement PRODUCTION_SUPPLY qui clôt la chaîne du lot.', role: 'Production', risk: 'Contrôle : seuls les sous-lots préparés peuvent être livrés ; chaîne complète visible sur la fiche lot.', digital: "Historique complet du lot, du fournisseur à l'ordre de fabrication." },
      ar: { title: 'تأكيد تزويد الإنتاج', what: 'يؤكد الإنتاج استلام المادة المُحضَّرة على الخط.', info: 'حدث تزويد الإنتاج الذي يُغلق سلسلة الدفعة.', role: 'الإنتاج', risk: 'ضبط: لا يمكن تزويد سوى الدفعات الفرعية المُحضَّرة؛ السلسلة الكاملة ظاهرة في صفحة الدفعة.', digital: 'تاريخ كامل للدفعة من المورّد إلى أمر التصنيع.' },
    },
  },
]

export const COMPARISON: { id: string; text: Record<AppLocale, [string, string, string]> }[] = [
  { id: 'update', text: {
    en: ['Stock update', 'Paper slip, ERP entry later (reported delays)', 'Immediate, one validated event per movement'],
    fr: ['Mise à jour du stock', 'Bon papier, saisie ERP ultérieure (retards signalés)', 'Immédiate, un événement validé par mouvement'],
    ar: ['تحديث المخزون', 'وصل ورقي، إدخال ERP لاحقاً (تأخيرات مُبلَّغ عنها)', 'فوري، حدث مُتحقَّق منه لكل حركة'] } },
  { id: 'identity', text: {
    en: ['Lot identification', 'Supplier documents and markings', 'Unique ID + QR label per lot'],
    fr: ['Identification du lot', 'Documents fournisseur et marquages', 'Identifiant unique + étiquette QR par lot'],
    ar: ['تعريف الدفعة', 'وثائق المورّد والعلامات', 'معرّف فريد + ملصقة QR لكل دفعة'] } },
  { id: 'qc', text: {
    en: ['Quality status', 'White tape (reported dispatch incident)', 'PENDING_QC status enforced by the dispatch gate'],
    fr: ['Statut qualité', 'Ruban blanc (incident d’expédition signalé)', 'Statut PENDING_QC imposé par le verrou d’expédition'],
    ar: ['حالة الجودة', 'شريط أبيض (حادثة شحن مُبلَّغ عنها)', 'حالة «بانتظار المراقبة» تفرضها بوابة الشحن'] } },
  { id: 'location', text: {
    en: ['Location', 'Area level; products hard to find (reported)', 'Shelf and position per lot, visible on the map'],
    fr: ['Emplacement', 'Niveau zone ; produits difficiles à trouver (signalé)', 'Étagère et position par lot, visibles sur la carte'],
    ar: ['الموقع', 'على مستوى المنطقة؛ صعوبة إيجاد المنتجات (مُبلَّغ عنها)', 'رف وموضع لكل دفعة، ظاهر على الخريطة'] } },
  { id: 'fifo', text: {
    en: ['FIFO', 'Manual; newer goods sometimes in front (reported)', 'Recommended sequence, justified overrides only'],
    fr: ['FIFO', 'Manuel ; produits récents parfois devant (signalé)', 'Séquence recommandée, dérogations justifiées uniquement'],
    ar: ['FIFO', 'يدوي؛ البضاعة الأحدث أحياناً في المقدمة (مُبلَّغ عنها)', 'تسلسل موصى به، والتجاوز مبرَّر فقط'] } },
  { id: 'expiry', text: {
    en: ['Expiry', 'Found at the six-monthly inventory (reported)', 'Daily automatic check, alerts at 30 / 7 / 0 days'],
    fr: ['Péremption', "Découverte à l'inventaire semestriel (signalé)", 'Contrôle automatique quotidien, alertes à 30 / 7 / 0 jours'],
    ar: ['الصلاحية', 'تُكتشَف في الجرد نصف السنوي (مُبلَّغ عنها)', 'فحص آلي يومي، تنبيهات عند 30 / 7 / 0 يوم'] } },
  { id: 'trace', text: {
    en: ['Traceability', 'Spread across paper documents', 'Complete event chain per lot, audit trail'],
    fr: ['Traçabilité', 'Répartie sur des documents papier', "Chaîne d'événements complète par lot, piste d'audit"],
    ar: ['التتبّع', 'موزَّع على وثائق ورقية', 'سلسلة أحداث كاملة لكل دفعة، سجل تدقيق'] } },
]
