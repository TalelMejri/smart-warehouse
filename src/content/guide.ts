/**
 * User guide, per role, in the three languages of the app. It is shown on the Help page and is also the
 * knowledge the AI assistant answers from (English version), so both always say the same thing.
 * No "@/" imports here: the server function imports this file too.
 */
export type GuideLocale = 'en' | 'fr' | 'ar'
export type GuideRole = 'SUPERVISOR' | 'STOREKEEPER' | 'QC_INSPECTOR' | 'PRODUCTION' | 'SHIPPING'

export interface GuideSection {
  id: string
  /** Who this section is for; 'all' = every employee. */
  roles: GuideRole[] | 'all'
  /** Page that opens when the user clicks "Open". */
  route?: string
  title: string
  intro: string
  steps: string[]
  tips?: string[]
}

export interface Guide {
  sections: GuideSection[]
  glossary: { term: string; def: string }[]
  faq: { q: string; a: string }[]
}

const ALL = 'all' as const

export const GUIDE: Record<GuideLocale, Guide> = {
  en: {
    sections: [
      {
        id: 'start', roles: ALL, title: 'Getting started',
        intro: 'Each employee signs in with their own account. The menu only shows the pages of your role; your operator code (WH-01, QC-01…) is recorded on everything you do.',
        steps: [
          'Sign in with the email and password given by your supervisor, then change your password: account menu (top right) → Change password.',
          'Choose the language (English, Français, العربية) in the top bar, and the light / dark theme in the account menu.',
          'Install the app on your phone: Android/Chrome → "Install"; iPhone/Safari → Share → "Add to Home Screen". It then opens like a normal app.',
          'Search anything (product, lot, location) with the search button or Ctrl K.',
          'The bell shows the tasks for your role (QC required, put away, ready to ship…). A task closes by itself when the work is done.',
          'The assistant button (bottom right) answers questions about the app and the live stock.',
        ],
      },
      {
        id: 'find', roles: ALL, route: '/map', title: 'Find a product and read its history',
        intro: 'Every lot has a QR label and a fixed location (zone, shelf, position).',
        steps: [
          'Warehouse map: type a product, lot or location; the position is highlighted. Click a shelf to see its lots.',
          'Scan QR: point the phone camera at a label (or upload a photo, or type the lot number) to open the lot record.',
          'The lot record shows quantity, QC status, expiry, location and the full timeline: receipt, QC decision, moves, picks, dispatches, counts.',
          'Products & lots lists every product with its stock, ABC class and lots in FIFO order.',
        ],
        tips: ['Striped (tape) = waiting for quality control. Red = rejected. Dark = expired.'],
      },
      {
        id: 'receive', roles: ['STOREKEEPER', 'PRODUCTION', 'SUPERVISOR'], route: '/inventory?tab=receive', title: 'Receive a delivery or a production output',
        intro: 'Every arrival goes to QC quarantine first. Nothing can be used or shipped before a QC decision.',
        steps: [
          'Inventory operations → Receive. Choose the product, enter the quantity, the delivery note (or manufacturing order) and the expiry date.',
          'Click Register receipt: the lot gets its number and a quarantine location; QC inspectors are notified.',
          'Print the QR label (button on the confirmation, or QR labels page) and stick it on the pallet.',
        ],
        tips: ['An expired product cannot be received. A new product must first be registered (Register product).'],
      },
      {
        id: 'qc', roles: ['QC_INSPECTOR', 'SUPERVISOR'], route: '/quality', title: 'Quality control (QC gate)',
        intro: 'The QC status replaces the white tape: it is checked by the system at every pick and dispatch.',
        steps: [
          'QC gate → the queue lists lots waiting for a decision, oldest first, with their waiting time.',
          'Check the goods, then Approve or Reject (a reason is required to reject).',
          'The decision is recorded under your code; storekeepers are notified to put the lot away (approved → storage, rejected → returns zone).',
        ],
        tips: ['An expired lot cannot be approved. Only QC inspectors can decide.'],
      },
      {
        id: 'putaway', roles: ['STOREKEEPER', 'SUPERVISOR'], route: '/inventory?tab=putaway', title: 'Put lots away after QC',
        intro: 'The app proposes the best free location: raw materials to the raw-material zone, finished goods to zone A, B or C by rotation (ABC).',
        steps: [
          'Inventory operations → To put away (or click the notification).',
          'Take the lot to the suggested location and confirm Put away (or choose another allowed location).',
          'Transfer moves a lot later; the placement rules refuse a wrong zone or an occupied position.',
        ],
      },
      {
        id: 'count', roles: ['STOREKEEPER', 'SUPERVISOR'], route: '/inventory?tab=count', title: 'Daily count plan (replaces the six-monthly inventory)',
        intro: 'Every day the app lists about 10 locations to count, chosen by a transparent risk score: movements, past errors, expiry, stock value and time since the last check. Every location is checked at least every 180 days.',
        steps: [
          'Inventory operations → Count & adjust. Follow the list in walking order; mandatory items come first (Recount, Overdue, Expiring).',
          'Click Count, go to the location, count and type the quantity. The system quantity stays hidden until you record (blind count).',
          'Match: done. Difference: another operator must recount the location.',
          'If the recount matches the system, it was a counting error and the alert closes. If it confirms the difference, the supervisor adjusts the stock and records the root cause.',
          '"Why count this location?" shows the score factor by factor.',
        ],
        tips: ['You cannot recount your own difference. About 20 minutes a day is enough.'],
      },
      {
        id: 'pick', roles: ['PRODUCTION', 'SUPERVISOR'], route: '/inventory?tab=pick', title: 'Pick materials for production (FIFO)',
        intro: 'The app recommends the oldest eligible lots (FIFO) and refuses lots that are pending QC, rejected or expired.',
        steps: [
          'Inventory operations → Production picking. Choose the material, the quantity and the manufacturing order (MO).',
          'Pick (FIFO): the quantity is taken from the oldest lots and staged in the production picking zone.',
          'If you take a newer lot on purpose, the app warns; you can follow the recommendation or justify an override (recorded and visible to the supervisor).',
          'When the material reaches the line, confirm the supply.',
        ],
      },
      {
        id: 'dispatch', roles: ['SHIPPING', 'SUPERVISOR'], route: '/inventory?tab=exit', title: 'Dispatch finished goods',
        intro: 'The dispatch gate refuses any lot that is not approved by QC or is expired — the reported incident can no longer happen.',
        steps: [
          'Inventory operations → Stock exit → Customer dispatch. Choose the lot (or the product: FIFO proposes the lot), quantity and sales order.',
          'BLOCKED means the lot cannot leave: read the reason (QC pending, rejected, expired) and the recommended action.',
          'The "ready to ship" notification tells you when a new finished lot is stored.',
        ],
      },
      {
        id: 'returns', roles: ['STOREKEEPER', 'SUPERVISOR'], route: '/inventory?tab=exit', title: 'Return or scrap rejected and expired lots',
        intro: 'Rejected and expired lots go to the returns zone, then back to the supplier or to disposal.',
        steps: ['Stock exit → Return to supplier (rejected lots) or Scrap (rejected or expired, reason required).'],
      },
      {
        id: 'supervise', roles: ['SUPERVISOR'], route: '/overview', title: 'Supervise the warehouse',
        intro: 'The supervisor sees everything and is the only one who adjusts stock, manages accounts and changes settings.',
        steps: [
          'Industrial overview: stock, QC queue, expiry, alerts and today’s activity.',
          'Alerts: rule-based alerts (expired, expiring, low stock, missing location, pending QC too long, rejected, FIFO override, stock discrepancy) with the recommended action; thresholds are editable.',
          'Performance & KPIs: record accuracy (target ≥ 95 %), 180-day coverage, QC lead time, FIFO adherence, expired stock value, hit rate of the count plan, root causes, team activity — over 30, 90 or 365 days.',
          'Count & adjust: approve confirmed differences (adjustment with root cause); Settings changes the locations per day and the maximum interval.',
          'Audit trail: every action with operator, time, before/after and reason; CSV export.',
          'Employees: create accounts, assign or change roles, deactivate (never delete), send a password reset.',
        ],
      },
      {
        id: 'rules', roles: ALL, title: 'Rules the system enforces',
        intro: 'The same rules are checked in the app and by the server, so they cannot be bypassed.',
        steps: [
          'A lot pending QC, rejected or expired cannot be picked or dispatched.',
          'Only QC inspectors decide; only supervisors adjust stock, manage accounts and settings.',
          'FIFO: the oldest eligible lot first; an override needs a reason.',
          'One lot per position; each zone accepts only some categories and QC statuses.',
          'Expiry is checked every day; expired lots are flagged automatically.',
          'The audit trail is append-only: nothing is erased, nobody writes under another code.',
        ],
      },
    ],
    glossary: [
      { term: 'Lot', def: 'A quantity of one product received together, with one QR label (LOT-001). Sub-lots (LOT-001.1) are picked portions.' },
      { term: 'QC quarantine (QCQ)', def: 'Zone where every arrival waits for the quality decision.' },
      { term: 'FIFO', def: 'First in, first out: the oldest eligible lot is used first.' },
      { term: 'ABC class', def: 'Rotation class of a finished product: A = fast movers (stored next to the dispatch door), C = slow movers.' },
      { term: 'Blind count', def: 'The counter does not see the system quantity before entering the count.' },
      { term: 'Risk score', def: '0 to 1 = 0.25 × movements + 0.25 × past errors + 0.20 × expiry + 0.15 × value + 0.15 × time since last check.' },
      { term: 'MO / SO', def: 'Manufacturing order / sales order references recorded on picks and dispatches.' },
    ],
    faq: [
      { q: 'Why was my dispatch or pick blocked?', a: 'The lot is pending QC, rejected, expired or not in stock. The blocked message gives the reason and the action; the attempt is recorded.' },
      { q: 'The app says another operator must recount.', a: 'You recorded the first count with a difference. A colleague (or the supervisor) recounts to confirm or clear it.' },
      { q: 'I don’t see a page.', a: 'Each role only sees its own pages. Ask your supervisor if your role is wrong.' },
      { q: 'Does the app work without network?', a: 'The installed app opens without network, but changes need the connection to be saved.' },
    ],
  },

  fr: {
    sections: [
      {
        id: 'start', roles: ALL, title: 'Bien démarrer',
        intro: 'Chaque employé se connecte avec son propre compte. Le menu ne montre que les pages de votre rôle ; votre code opérateur (WH-01, QC-01…) est enregistré sur chacune de vos actions.',
        steps: [
          'Connectez-vous avec l’e-mail et le mot de passe donnés par votre superviseur, puis changez votre mot de passe : menu du compte (en haut à droite) → Changer le mot de passe.',
          'Choisissez la langue (English, Français, العربية) dans la barre du haut, et le thème clair / sombre dans le menu du compte.',
          'Installez l’application sur votre téléphone : Android/Chrome → « Installer » ; iPhone/Safari → Partager → « Sur l’écran d’accueil ». Elle s’ouvre ensuite comme une application normale.',
          'Recherchez n’importe quoi (produit, lot, emplacement) avec le bouton de recherche ou Ctrl K.',
          'La cloche affiche les tâches de votre rôle (CQ requis, à ranger, prêt à expédier…). Une tâche se ferme seule quand le travail est fait.',
          'Le bouton assistant (en bas à droite) répond aux questions sur l’application et sur le stock en direct.',
        ],
      },
      {
        id: 'find', roles: ALL, route: '/map', title: 'Trouver un produit et lire son historique',
        intro: 'Chaque lot a une étiquette QR et un emplacement fixe (zone, étagère, position).',
        steps: [
          'Carte de l’entrepôt : tapez un produit, un lot ou un emplacement ; la position est mise en évidence. Cliquez une étagère pour voir ses lots.',
          'Scanner un QR : visez l’étiquette avec la caméra (ou importez une photo, ou tapez le numéro de lot) pour ouvrir la fiche du lot.',
          'La fiche lot montre la quantité, le statut qualité, la péremption, l’emplacement et tout l’historique : réception, décision CQ, mouvements, prélèvements, expéditions, comptages.',
          'Produits et lots liste chaque produit avec son stock, sa classe ABC et ses lots dans l’ordre FIFO.',
        ],
        tips: ['Hachuré (ruban) = en attente de contrôle qualité. Rouge = rejeté. Foncé = périmé.'],
      },
      {
        id: 'receive', roles: ['STOREKEEPER', 'PRODUCTION', 'SUPERVISOR'], route: '/inventory?tab=receive', title: 'Réceptionner une livraison ou une production',
        intro: 'Toute arrivée passe d’abord en quarantaine qualité. Rien ne peut être utilisé ni expédié avant la décision CQ.',
        steps: [
          'Opérations de stock → Réception. Choisissez le produit, saisissez la quantité, le bon de livraison (ou l’ordre de fabrication) et la date de péremption.',
          'Cliquez Enregistrer la réception : le lot reçoit son numéro et un emplacement de quarantaine ; les contrôleurs qualité sont notifiés.',
          'Imprimez l’étiquette QR (bouton sur la confirmation, ou page Étiquettes QR) et collez-la sur la palette.',
        ],
        tips: ['Un produit périmé ne peut pas être réceptionné. Un nouveau produit doit d’abord être créé (Créer un produit).'],
      },
      {
        id: 'qc', roles: ['QC_INSPECTOR', 'SUPERVISOR'], route: '/quality', title: 'Contrôle qualité (verrou qualité)',
        intro: 'Le statut qualité remplace le ruban blanc : il est vérifié par le système à chaque prélèvement et chaque expédition.',
        steps: [
          'Verrou qualité → la file liste les lots en attente de décision, du plus ancien au plus récent, avec leur temps d’attente.',
          'Contrôlez la marchandise, puis Approuver ou Rejeter (un motif est obligatoire pour rejeter).',
          'La décision est enregistrée sous votre code ; les magasiniers sont notifiés pour ranger le lot (approuvé → stockage, rejeté → zone retours).',
        ],
        tips: ['Un lot périmé ne peut pas être approuvé. Seuls les contrôleurs qualité décident.'],
      },
      {
        id: 'putaway', roles: ['STOREKEEPER', 'SUPERVISOR'], route: '/inventory?tab=putaway', title: 'Ranger les lots après le CQ',
        intro: 'L’application propose le meilleur emplacement libre : matières premières en zone matières, produits finis en zone A, B ou C selon la rotation (ABC).',
        steps: [
          'Opérations de stock → À ranger (ou cliquez la notification).',
          'Amenez le lot à l’emplacement proposé et confirmez Ranger (ou choisissez un autre emplacement autorisé).',
          'Transfert déplace un lot plus tard ; les règles de placement refusent une mauvaise zone ou une position occupée.',
        ],
      },
      {
        id: 'count', roles: ['STOREKEEPER', 'SUPERVISOR'], route: '/inventory?tab=count', title: 'Plan de comptage du jour (remplace l’inventaire semestriel)',
        intro: 'Chaque jour l’application liste environ 10 emplacements à compter, choisis par un score de risque transparent : mouvements, erreurs passées, péremption, valeur du stock et temps depuis la dernière vérification. Chaque emplacement est vérifié au moins tous les 180 jours.',
        steps: [
          'Opérations de stock → Comptage et ajustement. Suivez la liste dans l’ordre de passage ; les obligatoires viennent en premier (Recomptage, En retard, Péremption proche).',
          'Cliquez Compter, allez à l’emplacement, comptez et saisissez la quantité. La quantité système reste masquée jusqu’à l’enregistrement (comptage à l’aveugle).',
          'Conforme : terminé. Écart : un autre opérateur doit recompter l’emplacement.',
          'Si le recomptage correspond au système, c’était une erreur de comptage et l’alerte se ferme. S’il confirme l’écart, le superviseur ajuste le stock et enregistre la cause.',
          '« Pourquoi compter cet emplacement ? » montre le score facteur par facteur.',
        ],
        tips: ['Vous ne pouvez pas recompter votre propre écart. Environ 20 minutes par jour suffisent.'],
      },
      {
        id: 'pick', roles: ['PRODUCTION', 'SUPERVISOR'], route: '/inventory?tab=pick', title: 'Prélever pour la production (FIFO)',
        intro: 'L’application recommande les lots éligibles les plus anciens (FIFO) et refuse les lots en attente de CQ, rejetés ou périmés.',
        steps: [
          'Opérations de stock → Prélèvement production. Choisissez la matière, la quantité et l’ordre de fabrication (OF).',
          'Prélever (FIFO) : la quantité est prise sur les lots les plus anciens et préparée en zone de prélèvement production.',
          'Si vous prenez volontairement un lot plus récent, l’application avertit ; suivez la recommandation ou justifiez la dérogation (enregistrée et visible du superviseur).',
          'Quand la matière arrive sur la ligne, confirmez l’approvisionnement.',
        ],
      },
      {
        id: 'dispatch', roles: ['SHIPPING', 'SUPERVISOR'], route: '/inventory?tab=exit', title: 'Expédier les produits finis',
        intro: 'Le verrou d’expédition refuse tout lot non approuvé par la qualité ou périmé — l’incident signalé ne peut plus se produire.',
        steps: [
          'Opérations de stock → Sortie de stock → Expédition client. Choisissez le lot (ou le produit : le FIFO propose le lot), la quantité et la commande client.',
          'BLOQUÉ signifie que le lot ne peut pas sortir : lisez le motif (CQ en attente, rejeté, périmé) et l’action recommandée.',
          'La notification « prêt à expédier » vous prévient quand un nouveau lot fini est stocké.',
        ],
      },
      {
        id: 'returns', roles: ['STOREKEEPER', 'SUPERVISOR'], route: '/inventory?tab=exit', title: 'Retourner ou mettre au rebut les lots rejetés et périmés',
        intro: 'Les lots rejetés et périmés vont en zone retours, puis chez le fournisseur ou à l’élimination.',
        steps: ['Sortie de stock → Retour fournisseur (lots rejetés) ou Rebut (rejetés ou périmés, motif obligatoire).'],
      },
      {
        id: 'supervise', roles: ['SUPERVISOR'], route: '/overview', title: 'Superviser l’entrepôt',
        intro: 'Le superviseur voit tout et il est le seul à ajuster le stock, gérer les comptes et modifier les paramètres.',
        steps: [
          'Vue industrielle : stock, file qualité, péremptions, alertes et activité du jour.',
          'Alertes : alertes à règles (périmé, péremption proche, stock bas, emplacement manquant, CQ en attente trop longtemps, rejeté, dérogation FIFO, écart de stock) avec l’action recommandée ; seuils modifiables.',
          'Performance et KPI : exactitude du stock (cible ≥ 95 %), couverture 180 jours, délai qualité, respect du FIFO, valeur périmée, taux de détection du plan de comptage, causes, activité de l’équipe — sur 30, 90 ou 365 jours.',
          'Comptage et ajustement : validez les écarts confirmés (ajustement avec cause) ; Paramètres change le nombre d’emplacements par jour et l’intervalle maximal.',
          'Piste d’audit : chaque action avec opérateur, heure, avant/après et motif ; export CSV.',
          'Employés : créer des comptes, attribuer ou changer les rôles, désactiver (jamais supprimer), envoyer une réinitialisation de mot de passe.',
        ],
      },
      {
        id: 'rules', roles: ALL, title: 'Règles appliquées par le système',
        intro: 'Les mêmes règles sont vérifiées dans l’application et par le serveur : elles ne peuvent pas être contournées.',
        steps: [
          'Un lot en attente de CQ, rejeté ou périmé ne peut être ni prélevé ni expédié.',
          'Seuls les contrôleurs qualité décident ; seuls les superviseurs ajustent le stock, gèrent les comptes et les paramètres.',
          'FIFO : le lot éligible le plus ancien d’abord ; une dérogation exige un motif.',
          'Un lot par position ; chaque zone n’accepte que certaines catégories et certains statuts qualité.',
          'La péremption est vérifiée chaque jour ; les lots périmés sont signalés automatiquement.',
          'La piste d’audit est en ajout seul : rien n’est effacé, personne n’écrit sous le code d’un autre.',
        ],
      },
    ],
    glossary: [
      { term: 'Lot', def: 'Quantité d’un produit reçue ensemble, avec une étiquette QR (LOT-001). Les sous-lots (LOT-001.1) sont des portions prélevées.' },
      { term: 'Quarantaine qualité (QCQ)', def: 'Zone où toute arrivée attend la décision qualité.' },
      { term: 'FIFO', def: 'Premier entré, premier sorti : le lot éligible le plus ancien est utilisé en premier.' },
      { term: 'Classe ABC', def: 'Classe de rotation d’un produit fini : A = forte rotation (près de la porte d’expédition), C = faible rotation.' },
      { term: 'Comptage à l’aveugle', def: 'Le compteur ne voit pas la quantité système avant de saisir son comptage.' },
      { term: 'Score de risque', def: '0 à 1 = 0,25 × mouvements + 0,25 × erreurs passées + 0,20 × péremption + 0,15 × valeur + 0,15 × temps depuis la dernière vérification.' },
      { term: 'OF / CV', def: 'Références d’ordre de fabrication / commande de vente enregistrées sur les prélèvements et expéditions.' },
    ],
    faq: [
      { q: 'Pourquoi mon expédition ou mon prélèvement est-il bloqué ?', a: 'Le lot est en attente de CQ, rejeté, périmé ou hors stock. Le message de blocage donne le motif et l’action ; la tentative est enregistrée.' },
      { q: 'L’application dit qu’un autre opérateur doit recompter.', a: 'Vous avez fait le premier comptage avec un écart. Un collègue (ou le superviseur) recompte pour le confirmer ou l’annuler.' },
      { q: 'Je ne vois pas une page.', a: 'Chaque rôle ne voit que ses pages. Demandez à votre superviseur si votre rôle est incorrect.' },
      { q: 'L’application marche-t-elle sans réseau ?', a: 'L’application installée s’ouvre sans réseau, mais les modifications ont besoin de la connexion pour être enregistrées.' },
    ],
  },

  ar: {
    sections: [
      {
        id: 'start', roles: ALL, title: 'البداية',
        intro: 'يدخل كل موظف بحسابه الخاص. لا تعرض القائمة إلا صفحات دورك، ويُسجَّل رمزك (WH-01، QC-01…) على كل عملية تقوم بها.',
        steps: [
          'سجّل الدخول بالبريد وكلمة المرور اللذين أعطاك إياهما المشرف، ثم غيّر كلمة المرور: قائمة الحساب (أعلى اليمين) ← تغيير كلمة المرور.',
          'اختر اللغة (English، Français، العربية) من الشريط العلوي، والمظهر الفاتح / الداكن من قائمة الحساب.',
          'ثبّت التطبيق على هاتفك: Android/Chrome ← «تثبيت»؛ iPhone/Safari ← مشاركة ← «إضافة إلى الشاشة الرئيسية». يفتح بعدها كتطبيق عادي.',
          'ابحث عن أي شيء (منتج، دفعة، موقع) بزر البحث أو Ctrl K.',
          'يعرض الجرس مهام دورك (مراقبة جودة مطلوبة، للتخزين، جاهز للشحن…). تُغلق المهمة تلقائياً عند إنجاز العمل.',
          'زر المساعد (أسفل الشاشة) يجيب عن الأسئلة حول التطبيق والمخزون الآني.',
        ],
      },
      {
        id: 'find', roles: ALL, route: '/map', title: 'إيجاد منتج وقراءة تاريخه',
        intro: 'لكل دفعة ملصق QR وموقع ثابت (منطقة، رف، موضع).',
        steps: [
          'خريطة المستودع: اكتب منتجاً أو دفعة أو موقعاً فيُبرز الموضع. انقر رفاً لرؤية دفعاته.',
          'مسح رمز QR: وجّه الكاميرا نحو الملصق (أو حمّل صورة، أو اكتب رقم الدفعة) لفتح سجل الدفعة.',
          'يعرض سجل الدفعة الكمية وحالة الجودة والصلاحية والموقع والتاريخ الكامل: الاستلام، قرار الجودة، التنقلات، السحب، الشحن، الجرد.',
          'صفحة المنتجات والدفعات تعرض كل منتج بمخزونه وصنفه ABC ودفعاته بترتيب FIFO.',
        ],
        tips: ['مخطّط (شريط) = في انتظار مراقبة الجودة. أحمر = مرفوض. داكن = منتهي الصلاحية.'],
      },
      {
        id: 'receive', roles: ['STOREKEEPER', 'PRODUCTION', 'SUPERVISOR'], route: '/inventory?tab=receive', title: 'استلام توريد أو إنتاج',
        intro: 'كل وارد يدخل أولاً حجر الجودة. لا يمكن استعمال أي شيء أو شحنه قبل قرار الجودة.',
        steps: [
          'عمليات المخزون ← الاستلام. اختر المنتج وأدخل الكمية ووصل التسليم (أو أمر التصنيع) وتاريخ الصلاحية.',
          'انقر تسجيل الاستلام: تحصل الدفعة على رقمها وموقع في الحجر، ويُنبَّه مراقبو الجودة.',
          'اطبع ملصق QR (زر في التأكيد أو صفحة ملصقات QR) وألصقه على المنصة.',
        ],
        tips: ['لا يمكن استلام منتج منتهي الصلاحية. يجب تسجيل المنتج الجديد أولاً (تسجيل منتج).'],
      },
      {
        id: 'qc', roles: ['QC_INSPECTOR', 'SUPERVISOR'], route: '/quality', title: 'مراقبة الجودة (بوابة الجودة)',
        intro: 'تحلّ حالة الجودة محلّ الشريط الأبيض: يتحقق منها النظام عند كل سحب وكل شحن.',
        steps: [
          'بوابة الجودة ← تعرض القائمة الدفعات المنتظرة للقرار من الأقدم، مع مدة انتظارها.',
          'افحص البضاعة ثم اعتمد أو ارفض (السبب إلزامي عند الرفض).',
          'يُسجَّل القرار برمزك، ويُنبَّه أمناء المخزن لتخزين الدفعة (معتمدة ← التخزين، مرفوضة ← منطقة المرتجعات).',
        ],
        tips: ['لا يمكن اعتماد دفعة منتهية الصلاحية. مراقبو الجودة وحدهم يقررون.'],
      },
      {
        id: 'putaway', roles: ['STOREKEEPER', 'SUPERVISOR'], route: '/inventory?tab=putaway', title: 'تخزين الدفعات بعد مراقبة الجودة',
        intro: 'يقترح التطبيق أفضل موقع شاغر: المواد الأولية إلى منطقتها، والمنتجات النهائية إلى المنطقة A أو B أو C حسب الدوران (ABC).',
        steps: [
          'عمليات المخزون ← للتخزين (أو انقر الإشعار).',
          'انقل الدفعة إلى الموقع المقترح وأكّد التخزين (أو اختر موقعاً آخر مسموحاً).',
          'النقل يغيّر موقع دفعة لاحقاً؛ قواعد التموضع ترفض المنطقة الخاطئة أو الموضع المشغول.',
        ],
      },
      {
        id: 'count', roles: ['STOREKEEPER', 'SUPERVISOR'], route: '/inventory?tab=count', title: 'خطة الجرد اليومية (بدل الجرد نصف السنوي)',
        intro: 'يعرض التطبيق كل يوم نحو 10 مواقع للعدّ، مختارة بدرجة مخاطر واضحة: الحركات، الأخطاء السابقة، الصلاحية، قيمة المخزون، والمدة منذ آخر تحقق. يُتحقَّق من كل موقع مرة كل 180 يوماً على الأقل.',
        steps: [
          'عمليات المخزون ← الجرد والتسوية. اتبع القائمة بترتيب المرور؛ الإلزامية أولاً (إعادة عدّ، متأخر، صلاحية قريبة).',
          'انقر اعدد، اذهب إلى الموقع، اعدد وأدخل الكمية. تبقى كمية النظام مخفية حتى التسجيل (جرد أعمى).',
          'مطابق: انتهى. فرق: يجب أن يُعيد عاملٌ آخر عدّ الموقع.',
          'إذا طابقت إعادة العدّ النظام فهو خطأ عدّ ويُغلق التنبيه. وإذا أكّدت الفرق يسوّي المشرف المخزون ويسجّل السبب.',
          '«لماذا نعدّ هذا الموقع؟» يشرح الدرجة عاملاً بعامل.',
        ],
        tips: ['لا يمكنك إعادة عدّ فرق سجّلته بنفسك. نحو 20 دقيقة يومياً تكفي.'],
      },
      {
        id: 'pick', roles: ['PRODUCTION', 'SUPERVISOR'], route: '/inventory?tab=pick', title: 'السحب للإنتاج (FIFO)',
        intro: 'يوصي التطبيق بأقدم الدفعات المؤهلة (FIFO) ويرفض الدفعات المنتظرة للجودة أو المرفوضة أو المنتهية.',
        steps: [
          'عمليات المخزون ← سحب الإنتاج. اختر المادة والكمية وأمر التصنيع.',
          'سحب (FIFO): تؤخذ الكمية من أقدم الدفعات وتُحضَّر في منطقة سحب الإنتاج.',
          'إذا أخذت دفعة أحدث عمداً ينبّه التطبيق؛ اتبع التوصية أو برّر الاستثناء (يُسجَّل ويراه المشرف).',
          'عند وصول المادة إلى الخط، أكّد التزويد.',
        ],
      },
      {
        id: 'dispatch', roles: ['SHIPPING', 'SUPERVISOR'], route: '/inventory?tab=exit', title: 'شحن المنتجات النهائية',
        intro: 'ترفض بوابة الشحن كل دفعة غير معتمدة أو منتهية الصلاحية — فلا يمكن أن تتكرر الحادثة المُبلَّغ عنها.',
        steps: [
          'عمليات المخزون ← إخراج المخزون ← شحن للزبون. اختر الدفعة (أو المنتج فيقترح FIFO الدفعة) والكمية وأمر البيع.',
          'محظور يعني أن الدفعة لا يمكن أن تخرج: اقرأ السبب (انتظار الجودة، مرفوضة، منتهية) والإجراء الموصى به.',
          'إشعار «جاهز للشحن» يخبرك بتخزين دفعة نهائية جديدة.',
        ],
      },
      {
        id: 'returns', roles: ['STOREKEEPER', 'SUPERVISOR'], route: '/inventory?tab=exit', title: 'إرجاع أو إتلاف الدفعات المرفوضة والمنتهية',
        intro: 'تذهب الدفعات المرفوضة والمنتهية إلى منطقة المرتجعات، ثم إلى المورّد أو الإتلاف.',
        steps: ['إخراج المخزون ← إرجاع إلى المورّد (الدفعات المرفوضة) أو إتلاف (مرفوضة أو منتهية، السبب إلزامي).'],
      },
      {
        id: 'supervise', roles: ['SUPERVISOR'], route: '/overview', title: 'الإشراف على المستودع',
        intro: 'يرى المشرف كل شيء، وهو الوحيد الذي يسوّي المخزون ويدير الحسابات ويغيّر الإعدادات.',
        steps: [
          'النظرة الصناعية العامة: المخزون، قائمة الجودة، الصلاحيات، التنبيهات ونشاط اليوم.',
          'التنبيهات: تنبيهات قائمة على قواعد (منتهي، صلاحية قريبة، مخزون منخفض، موقع مفقود، انتظار جودة طويل، مرفوض، استثناء FIFO، فرق مخزون) مع الإجراء الموصى به؛ العتبات قابلة للتعديل.',
          'الأداء ومؤشرات الأداء: دقة المخزون (الهدف ≥ 95 %)، تغطية 180 يوماً، مدة قرار الجودة، الالتزام بـ FIFO، قيمة المنتهي، معدل اكتشاف خطة الجرد، الأسباب، نشاط الفريق — على 30 أو 90 أو 365 يوماً.',
          'الجرد والتسوية: وافق على الفروق المؤكدة (تسوية مع السبب)؛ الإعدادات تغيّر عدد المواقع يومياً والفاصل الأقصى.',
          'سجل التدقيق: كل عملية مع العامل والوقت والقيمة قبل/بعد والسبب؛ تصدير CSV.',
          'الموظفون: إنشاء الحسابات، تعيين الأدوار أو تغييرها، التعطيل (دون حذف)، إرسال إعادة تعيين كلمة المرور.',
        ],
      },
      {
        id: 'rules', roles: ALL, title: 'قواعد يفرضها النظام',
        intro: 'تُفحص القواعد نفسها في التطبيق وعلى الخادم، فلا يمكن تجاوزها.',
        steps: [
          'لا يمكن سحب أو شحن دفعة تنتظر الجودة أو مرفوضة أو منتهية الصلاحية.',
          'مراقبو الجودة وحدهم يقررون؛ المشرفون وحدهم يسوّون المخزون ويديرون الحسابات والإعدادات.',
          'FIFO: الدفعة المؤهلة الأقدم أولاً؛ الاستثناء يتطلب سبباً.',
          'دفعة واحدة في كل موضع؛ كل منطقة تقبل فئات وحالات جودة محددة.',
          'تُفحص الصلاحية يومياً وتُعلَّم الدفعات المنتهية تلقائياً.',
          'سجل التدقيق إضافة فقط: لا يُمحى شيء، ولا يكتب أحد برمز غيره.',
        ],
      },
    ],
    glossary: [
      { term: 'الدفعة', def: 'كمية من منتج واحد استُلمت معاً، بملصق QR واحد (LOT-001). الدفعات الفرعية (LOT-001.1) أجزاء مسحوبة.' },
      { term: 'حجر الجودة (QCQ)', def: 'المنطقة التي ينتظر فيها كل وارد قرار الجودة.' },
      { term: 'FIFO', def: 'الوارد أولاً يُصرف أولاً: تُستعمل الدفعة المؤهلة الأقدم أولاً.' },
      { term: 'صنف ABC', def: 'صنف دوران المنتج النهائي: A = سريع الدوران (قرب باب الشحن)، C = بطيء الدوران.' },
      { term: 'الجرد الأعمى', def: 'لا يرى العادّ كمية النظام قبل إدخال عدّه.' },
      { term: 'درجة المخاطر', def: 'من 0 إلى 1 = 0.25 × الحركات + 0.25 × الأخطاء السابقة + 0.20 × الصلاحية + 0.15 × القيمة + 0.15 × المدة منذ آخر تحقق.' },
      { term: 'أمر التصنيع / أمر البيع', def: 'مراجع تُسجَّل على عمليات السحب والشحن.' },
    ],
    faq: [
      { q: 'لماذا حُظر الشحن أو السحب؟', a: 'الدفعة تنتظر الجودة أو مرفوضة أو منتهية أو ليست في المخزون. تعطي رسالة الحظر السبب والإجراء، وتُسجَّل المحاولة.' },
      { q: 'يقول التطبيق إن عاملاً آخر يجب أن يُعيد العدّ.', a: 'سجّلت العدّ الأول بفرق. يُعيد زميل (أو المشرف) العدّ لتأكيده أو إلغائه.' },
      { q: 'لا أرى صفحة ما.', a: 'كل دور يرى صفحاته فقط. اسأل مشرفك إذا كان دورك خاطئاً.' },
      { q: 'هل يعمل التطبيق دون شبكة؟', a: 'يفتح التطبيق المثبّت دون شبكة، لكن التعديلات تحتاج الاتصال لتُحفظ.' },
    ],
  },
}

/** Plain-text English guide for the assistant's system prompt. */
export function guideAsText(): string {
  const g = GUIDE.en
  const sec = g.sections
    .map((s) => `## ${s.title}${s.route ? ` (page: #${s.route})` : ''} — for: ${s.roles === 'all' ? 'everyone' : s.roles.join(', ')}\n${s.intro}\n${s.steps.map((x, i) => `${i + 1}. ${x}`).join('\n')}${s.tips ? `\nTips: ${s.tips.join(' ')}` : ''}`)
    .join('\n\n')
  return `${sec}\n\n## Glossary\n${g.glossary.map((x) => `- ${x.term}: ${x.def}`).join('\n')}\n\n## FAQ\n${g.faq.map((x) => `- Q: ${x.q}\n  A: ${x.a}`).join('\n')}`
}
