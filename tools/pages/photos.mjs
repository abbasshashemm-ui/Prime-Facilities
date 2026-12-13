// Real job photos, per service. Files live in /assets/work/<file>-800.webp and, when big = true, <file>-1200.webp.
// Photos are only cleaned up (crop, colour, plates blurred); the work in them is never altered.
// The first photo of a service leads its page; services without photos keep the render-only look.
export default {
  construction: [
    { file: 'construction-1', big: true, en: 'Stone villa with a columned porch and front steps', ar: 'فيلا حجرية بواجهة ذات أعمدة ودرج أمامي' },
    { file: 'construction-2', big: true, en: 'Living room after renovation, with a polished tile floor and new windows', ar: 'صالة بعد الترميم، بأرضية بلاط لامعة ونوافذ جديدة' },
    { file: 'construction-3', big: true, en: 'Steel reinforcement laid for a concrete slab, inside waterproofed walls', ar: 'حديد تسليح مركّب لصبّ بلاطة خرسانية، داخل جدران معزولة' }
  ],
  civil: [
    { file: 'civil-1', big: true, en: 'Long stone retaining wall along a wooded slope', ar: 'جدار استنادي طويل من الحجر على منحدر مشجّر' },
    { file: 'civil-2', en: 'Excavator digging beside a block building under construction', ar: 'حفّارة تعمل بجانب مبنى قيد الإنشاء' },
    { file: 'civil-3', en: 'Two workers building a stone retaining wall', ar: 'عاملان يبنيان جداراً استنادياً من الحجر' }
  ],
  solar: [
    { file: 'solar-1', big: true, en: 'Solar water heater on a tiled roof', ar: 'سخّان مياه شمسي على سطح من القرميد' },
    { file: 'solar-2', big: true, en: 'Solar panels on a flat roof', ar: 'ألواح طاقة شمسية على سطح مبنى' },
    { file: 'solar-3', big: true, en: 'Battery cabinets and inverters in a plant room', ar: 'خزائن بطاريات وعاكسات في غرفة الطاقة' }
  ],
  prefab: [
    { file: 'prefab-1', big: true, en: 'Wooden chalet with a timber pergola and terrace', ar: 'شاليه خشبي مع عريشة وتراس من الخشب' }
  ],
  gardens: [
    { file: 'gardens-1', en: 'Terrace with a timber pergola, paving set in grass and outdoor seating', ar: 'تراس مع عريشة خشبية وبلاط بين العشب وجلسة خارجية' }
  ],
  transport: [
    { file: 'transport-1', big: true, en: 'Excavator loading a tipper truck on a mountain site', ar: 'حفّارة تحمّل شاحنة قلّابة في موقع جبلي' }
  ]
};
