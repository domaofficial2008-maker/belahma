/* =====================================================================
   seed — منيو بلحمة الحقيقي (عربي/إنجليزي). بيتستخدم لو القاعدة فاضية
   أو النت قطع، وبيتزرع في قاعدة البيانات من supabase/schema.sql.
   ===================================================================== */
window.BELAHMA = window.BELAHMA || {};
var BELAHMA = window.BELAHMA;

BELAHMA.seed = {
  settings: {
    name_ar: 'بلحمة', name_en: 'Belahma',
    tagline_ar: 'من عالم الفحم', tagline_en: 'From the World of Charcoal',
    desc_ar: 'أكل شارع مصري على الفحم، من الكبدة والكفتة للسندوتشات والكريب.',
    desc_en: 'Egyptian street food over live charcoal, from liver and kofta to sandwiches and crepes.',
    location_ar: '٤٥ شارع الجيش، العتبة، القاهرة', location_en: '45 El Geish St, Ataba, Cairo',
    maps_url: 'https://maps.google.com/?q=Ataba+Cairo',
    phone: '0100 000 0000', whatsapp: '201000000000',
    hours: { open: '12:00', close: '02:00' },
    currency: 'ج.م', delivery_fee: 15,
    brand_color: '#ff4d1a'
  },

  categories: [
    { id: 'grill',      name_ar: 'مشاوي الفحم', name_en: 'Charcoal Grill', emoji: '🔥', c1: '#ff4d1a', c2: '#ffb020', glow: '#ff6a00', anim: 'flicker', position: 0 },
    { id: 'kofta',      name_ar: 'كفتة',        name_en: 'Kofta',          emoji: '🥩', c1: '#c1121f', c2: '#6b0f1a', glow: '#ff2d2d', anim: 'pulse',   position: 1 },
    { id: 'liver',      name_ar: 'كبدة وممبار', name_en: 'Liver & Membar', emoji: '🍳', c1: '#d99a2b', c2: '#7a4a12', glow: '#ffb347', anim: 'sway',    position: 2 },
    { id: 'sandwiches', name_ar: 'سندوتشات',    name_en: 'Sandwiches',     emoji: '🥙', c1: '#ff8c1a', c2: '#ffd166', glow: '#ffab2e', anim: 'rise',    position: 3 },
    { id: 'crepes',     name_ar: 'كريب وفطير',  name_en: 'Crepes & Feteer', emoji: '🥞', c1: '#f5c26b', c2: '#fff1d0', glow: '#ffdf9e', anim: 'sway',    position: 4 },
    { id: 'sides',      name_ar: 'مقبلات وإضافات', name_en: 'Sides',       emoji: '🥗', c1: '#8bc34a', c2: '#3d5c22', glow: '#a4d65e', anim: 'rise',    position: 5 },
    { id: 'drinks',     name_ar: 'مشروبات',     name_en: 'Drinks',         emoji: '🥤', c1: '#35c4b5', c2: '#0d4a4a', glow: '#3fe0cf', anim: 'pulse',   position: 6 },
    { id: 'desserts',   name_ar: 'حلويات',      name_en: 'Desserts',       emoji: '🍮', c1: '#b5651d', c2: '#3b1f0b', glow: '#e08a3c', anim: 'flicker', position: 7 },
    { id: 'offers',     name_ar: 'عروض',        name_en: 'Offers',         emoji: '⚡', c1: '#ffd700', c2: '#8a6a00', glow: '#fff176', anim: 'spark',   position: 8 }
  ],

  items: [
    // ── مشاوي الفحم ──────────────────────────────────────────────
    { id: 'g1', cat: 'grill', name_ar: 'مشاوي مشكل بلحمة', name_en: 'Belahma Mixed Grill', desc_ar: 'كباب وكفتة وشيش طاووق وريش، مع أرز بالشعرية وسلطة وطحينة', desc_en: 'Kebab, kofta, shish tawook and ribs with rice, salad and tahini', price: 480, old_price: 540, badge: 'best', emoji: '🍢', available: true, position: 0, prep_time: 25 },
    { id: 'g2', cat: 'grill', name_ar: 'كباب بلدي', name_en: 'Baladi Kebab', desc_ar: 'لحم بلدي مفروم على الفحم، ٣ أسياخ مع عيش بلدي', desc_en: 'Charcoal-grilled baladi beef kebab, 3 skewers with baladi bread', price: 340, emoji: '🥩', available: true, position: 1, prep_time: 20 },
    { id: 'g3', cat: 'grill', name_ar: 'شيش طاووق', name_en: 'Shish Tawook', desc_ar: 'دجاج متبل بالزبادي والليمون، سيخين مع بطاطس', desc_en: 'Yogurt-lemon chicken skewers, two sticks with fries', price: 220, emoji: '🍗', available: true, position: 2, prep_time: 18, badge: 'new' },
    { id: 'g4', cat: 'grill', name_ar: 'ريش ضاني', name_en: 'Lamb Ribs', desc_ar: 'ريش مشوية على الفحم، مع أرز وسلطة', desc_en: 'Charcoal lamb ribs with rice and salad', price: 390, emoji: '🍖', available: true, position: 3, prep_time: 25 },
    { id: 'g5', cat: 'grill', name_ar: 'فرخة مشوية نص', name_en: 'Half Charcoal Chicken', desc_ar: 'نص فرخة متبلة على الفحم مع تومية وعيش', desc_en: 'Half chicken over charcoal with garlic sauce and bread', price: 260, emoji: '🍗', available: true, position: 4, prep_time: 22 },
    { id: 'g6', cat: 'grill', name_ar: 'حمام محشي فريك', name_en: 'Stuffed Pigeon', desc_ar: 'حمام بلدي محشي فريك، كمية محدودة كل يوم', desc_en: 'Baladi pigeon stuffed with freekeh, limited daily', price: 320, emoji: '🕊️', available: false, position: 5, prep_time: 30 },

    // ── كفتة ────────────────────────────────────────────────────
    { id: 'k1', cat: 'kofta', name_ar: 'كفتة مشوية', name_en: 'Grilled Kofta', desc_ar: 'لحم مفروم بالبقدونس والبصل، ٣ أسياخ على الفحم', desc_en: 'Minced beef with parsley and onion, 3 charcoal skewers', price: 300, emoji: '🥩', available: true, position: 0, prep_time: 20, badge: 'best' },
    { id: 'k2', cat: 'kofta', name_ar: 'كفتة بالجبنة', name_en: 'Cheese-Stuffed Kofta', desc_ar: 'كفتة محشية جبنة رومي بتسيح على الفحم', desc_en: 'Kofta stuffed with romi cheese, melting over charcoal', price: 330, emoji: '🧀', available: true, position: 1, prep_time: 22, badge: 'special' },
    { id: 'k3', cat: 'kofta', name_ar: 'كفتة طاجن بالطماطم', name_en: 'Kofta Tagine', desc_ar: 'كفتة في طاجن فخار بالطماطم والفلفل', desc_en: 'Kofta baked in clay with tomato and pepper', price: 280, emoji: '🍲', available: true, position: 2, prep_time: 25 },
    { id: 'k4', cat: 'kofta', name_ar: 'كفتة داوود باشا', name_en: 'Dawood Basha', desc_ar: 'كرات كفتة صغيرة في صلصة طماطم بالبصل', desc_en: 'Small kofta balls in onion-tomato sauce', price: 290, emoji: '🍛', available: true, position: 3, prep_time: 25 },

    // ── كبدة وممبار ─────────────────────────────────────────────
    { id: 'l1', cat: 'liver', name_ar: 'كبدة إسكندراني', name_en: 'Alexandrian Liver', desc_ar: 'كبدة بتوابل إسكندرانية وفلفل حار وليمون', desc_en: 'Liver with Alexandrian spices, chili and lemon', price: 190, emoji: '🍳', available: true, position: 0, prep_time: 12, badge: 'best' },
    { id: 'l2', cat: 'liver', name_ar: 'كبدة سادة', name_en: 'Plain Liver', desc_ar: 'كبدة بلدي على الفحم بزيت السمسم', desc_en: 'Baladi liver over charcoal with sesame oil', price: 175, emoji: '🥘', available: true, position: 1, prep_time: 12 },
    { id: 'l3', cat: 'liver', name_ar: 'ممبار مقلي', name_en: 'Fried Membar', desc_ar: 'ممبار محشي أرز، مقلي ومقرمش من بره', desc_en: 'Rice-stuffed sausage casing, crisp outside', price: 210, emoji: '🌭', available: true, position: 2, prep_time: 15 },
    { id: 'l4', cat: 'liver', name_ar: 'سجق بلدي', name_en: 'Baladi Sausage', desc_ar: 'سجق بلدي بالطماطم والفلفل الألوان', desc_en: 'Baladi sausage with tomato and peppers', price: 185, emoji: '🥓', available: true, position: 3, prep_time: 15, badge: 'new' },

    // ── سندوتشات ────────────────────────────────────────────────
    { id: 's1', cat: 'sandwiches', name_ar: 'سندوتش كبدة', name_en: 'Liver Sandwich', desc_ar: 'كبدة إسكندراني في عيش فينو مع طحينة', desc_en: 'Alexandrian liver in a soft roll with tahini', price: 95, emoji: '🥙', available: true, position: 0, prep_time: 8, badge: 'best' },
    { id: 's2', cat: 'sandwiches', name_ar: 'سندوتش كفتة', name_en: 'Kofta Sandwich', desc_ar: 'كفتة مشوية مع طحينة وسلطة وبيض', desc_en: 'Grilled kofta with tahini, salad and egg', price: 110, emoji: '🌯', available: true, position: 1, prep_time: 8 },
    { id: 's3', cat: 'sandwiches', name_ar: 'سندوتش سجق', name_en: 'Sausage Sandwich', desc_ar: 'سجق بلدي بالشطة والليمون', desc_en: 'Baladi sausage with chili and lemon', price: 90, emoji: '🌭', available: true, position: 2, prep_time: 8 },
    { id: 's4', cat: 'sandwiches', name_ar: 'سندوتش شيش', name_en: 'Shish Sandwich', desc_ar: 'شيش طاووق مع تومية ومخلل', desc_en: 'Shish tawook with garlic sauce and pickles', price: 120, emoji: '🥙', available: true, position: 3, prep_time: 10 },
    { id: 's5', cat: 'sandwiches', name_ar: 'سندوتش حواوشي', name_en: 'Hawawshi', desc_ar: 'لحم مفروم متبل جوه عيش بلدي على الفحم', desc_en: 'Spiced minced beef baked inside baladi bread over charcoal', price: 105, emoji: '🫓', available: true, position: 4, prep_time: 12 },

    // ── كريب وفطير ──────────────────────────────────────────────
    { id: 'c1', cat: 'crepes', name_ar: 'كريب كفتة', name_en: 'Kofta Crepe', desc_ar: 'كريب محشي كفتة وجبنة موزاريلا وصوص', desc_en: 'Crepe filled with kofta, mozzarella and sauce', price: 150, emoji: '🥞', available: true, position: 0, prep_time: 15 },
    { id: 'c2', cat: 'crepes', name_ar: 'كريب فراخ باربكيو', name_en: 'BBQ Chicken Crepe', desc_ar: 'فراخ باربكيو مع فلفل ألوان وجبنة', desc_en: 'BBQ chicken with peppers and cheese', price: 145, emoji: '🥞', available: true, position: 1, prep_time: 15, badge: 'new' },
    { id: 'c3', cat: 'crepes', name_ar: 'فطير مشلتت باللحمة', name_en: 'Feteer Meshaltet', desc_ar: 'فطير بلدي باللحمة المفرومة أو بالجبنة', desc_en: 'Layered baladi feteer with minced meat or cheese', price: 180, emoji: '🫓', available: true, position: 2, prep_time: 25 },

    // ── مقبلات وإضافات ──────────────────────────────────────────
    { id: 'd1', cat: 'sides', name_ar: 'طحينة', name_en: 'Tahini', desc_ar: 'طحينة بلدي بالليمون', desc_en: 'Baladi tahini with lemon', price: 30, emoji: '🥣', available: true, position: 0 },
    { id: 'd2', cat: 'sides', name_ar: 'سلطة بلدي', name_en: 'Baladi Salad', desc_ar: 'طماطم وخيار وبصل وبقدونس', desc_en: 'Tomato, cucumber, onion and parsley', price: 35, emoji: '🥗', available: true, position: 1 },
    { id: 'd3', cat: 'sides', name_ar: 'أرز بالشعرية', name_en: 'Rice with Vermicelli', desc_ar: 'أرز مصري بالشعرية', desc_en: 'Egyptian rice with vermicelli', price: 40, emoji: '🍚', available: true, position: 2 },
    { id: 'd4', cat: 'sides', name_ar: 'بطاطس مقلية', name_en: 'Fries', desc_ar: 'بطاطس مقرمشة بالتوابل', desc_en: 'Crispy spiced fries', price: 45, emoji: '🍟', available: true, position: 3 },

    // ── مشروبات ─────────────────────────────────────────────────
    { id: 'r1', cat: 'drinks', name_ar: 'شاي بالنعناع', name_en: 'Mint Tea', desc_ar: 'براد شاي مصري بنعناع طازج', desc_en: 'Egyptian tea pot with fresh mint', price: 30, emoji: '🍵', available: true, position: 0 },
    { id: 'r2', cat: 'drinks', name_ar: 'عصير قصب', name_en: 'Sugarcane Juice', desc_ar: 'قصب طازج معصور في الطلب', desc_en: 'Fresh sugarcane pressed to order', price: 35, emoji: '🥤', available: true, position: 1, badge: 'best' },
    { id: 'r3', cat: 'drinks', name_ar: 'ليمون بالنعناع', name_en: 'Lemon & Mint', desc_ar: 'ليمون طازج ومثلج بالنعناع', desc_en: 'Fresh iced lemon with mint', price: 40, emoji: '🍋', available: true, position: 2 },
    { id: 'r4', cat: 'drinks', name_ar: 'مياه معدنية', name_en: 'Water', desc_ar: 'زجاجة ٦٠٠ مل', desc_en: '600 ml bottle', price: 15, emoji: '💧', available: true, position: 3 },

    // ── حلويات ──────────────────────────────────────────────────
    { id: 'w1', cat: 'desserts', name_ar: 'أم علي', name_en: 'Om Ali', desc_ar: 'باللبن والمكسرات، تتحرق في الفرن', desc_en: 'Milk and nuts, baked until golden', price: 85, emoji: '🍮', available: true, position: 0, badge: 'best' },
    { id: 'w2', cat: 'desserts', name_ar: 'رز بلبن', name_en: 'Rice Pudding', desc_ar: 'رز بلبن بارد بالقرفة', desc_en: 'Chilled rice pudding with cinnamon', price: 60, emoji: '🍚', available: true, position: 1 },
    { id: 'w3', cat: 'desserts', name_ar: 'كريب نوتيلا', name_en: 'Nutella Crepe', desc_ar: 'كريب بالنوتيلا والبندق', desc_en: 'Crepe with Nutella and hazelnut', price: 95, emoji: '🍫', available: true, position: 2 },

    // ── عروض ────────────────────────────────────────────────────
    { id: 'o1', cat: 'offers', name_ar: 'عرض العيلة', name_en: 'Family Feast', desc_ar: 'مشاوي مشكل كبير + ٤ سندوتشات + ٢ سلطة + ٤ مشروبات', desc_en: 'Large mixed grill + 4 sandwiches + 2 salads + 4 drinks', price: 850, old_price: 1050, emoji: '👨‍👩‍👧‍👦', available: true, position: 0, badge: 'special' },
    { id: 'o2', cat: 'offers', name_ar: 'عرض الفحم المزدوج', name_en: 'Double Charcoal Combo', desc_ar: 'كباب + كفتة + ٢ أرز + ٢ طحينة', desc_en: 'Kebab + kofta + 2 rice + 2 tahini', price: 590, old_price: 680, emoji: '🔥', available: true, position: 1 }
  ],

  // أحجام وإضافات لبعض الأصناف (itemId → arrays)
  sizes: {
    g2: [ { name_ar: '٣ أسياخ', name_en: '3 skewers', delta: 0 }, { name_ar: '٥ أسياخ', name_en: '5 skewers', delta: 120 } ],
    k1: [ { name_ar: '٣ أسياخ', name_en: '3 skewers', delta: 0 }, { name_ar: '٥ أسياخ', name_en: '5 skewers', delta: 130 } ],
    c1: [ { name_ar: 'عادي', name_en: 'Regular', delta: 0 }, { name_ar: 'كبير', name_en: 'Large', delta: 40 } ],
    o1: [ { name_ar: '٤ أفراد', name_en: '4 people', delta: 0 }, { name_ar: '٦ أفراد', name_en: '6 people', delta: 250 } ]
  },
  extras: {
    g1: [ { name_ar: 'طحينة زيادة', name_en: 'Extra tahini', price: 15 }, { name_ar: 'أرز زيادة', name_en: 'Extra rice', price: 25 }, { name_ar: 'جبنة مشوية', name_en: 'Grilled cheese', price: 30 } ],
    g2: [ { name_ar: 'طحينة زيادة', name_en: 'Extra tahini', price: 15 }, { name_ar: 'عيش بلدي زيادة', name_en: 'Extra baladi bread', price: 10 } ],
    s1: [ { name_ar: 'جبنة', name_en: 'Cheese', price: 15 }, { name_ar: 'بيض', name_en: 'Egg', price: 12 }, { name_ar: 'شطة', name_en: 'Chili', price: 0 } ],
    c1: [ { name_ar: 'موزاريلا زيادة', name_en: 'Extra mozzarella', price: 25 }, { name_ar: 'صوص باربكيو', name_en: 'BBQ sauce', price: 10 } ],
    k1: [ { name_ar: 'جبنة رومي', name_en: 'Romi cheese', price: 30 }, { name_ar: 'شطة', name_en: 'Chili', price: 0 } ]
  }
};
