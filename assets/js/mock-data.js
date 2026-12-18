/**
 * mock-data.js
 * ข้อมูลจำลองแทน Database สำหรับ Prototype ฝั่ง Frontend (In-Memory Only)
 * สอดคล้องกับ Wireframe ใน System Design Document.md
 */
(function (global) {
  const RV = (global.RecipeVault = global.RecipeVault || {});

  const INITIAL_CATEGORIES = ['อาหารคาว', 'ของหวาน', 'เครื่องดื่ม', 'อาหารว่าง'];

  const INGREDIENT_UNITS = ['กรัม', 'กิโลกรัม', 'ช้อนโต๊ะ', 'ช้อนชา', 'ถ้วย', 'เม็ด', 'กลีบ', 'ฟอง', 'มิลลิลิตร', 'ชุด', 'ชิ้น'];

  const FRIDGE_QUICK_TAGS = [
    'อกไก่',
    'ใบกะเพรา',
    'กุ้งขาว',
    'ไข่ไก่',
    'หมูสับ',
    'กระเทียมไทย',
    'พริกจินดาแดง',
    'ดาร์กช็อกโกแลต',
    'นมสด',
    'มะนาว'
  ];

  const MOCK_USERS = [
    {
      id: 'user-homecook',
      name: 'ปันปัน (Home Cook)',
      email: 'panpan@example.com',
      role: 'user',
      roleLabel: 'ผู้ใช้งานทั่วไป / คนทำอาหารที่บ้าน'
    },
    {
      id: 'user-admin',
      name: 'ภูริพัฒน์ (Admin)',
      email: 'admin@recipevault.local',
      role: 'admin',
      roleLabel: 'ผู้ดูแลระบบ (System Administrator)'
    }
  ];

  const INITIAL_RECIPES = [
    {
      id: 'rcp-1',
      title: 'ข้าวกะเพราอกไก่คลีน',
      category: 'อาหารคาว',
      difficulty: 'ง่าย',
      prepTime: 10,
      cookTime: 15,
      baseServings: 2,
      rating: 4.8,
      notes: 'คราวหน้าลดพริกลง 2 เม็ด เผ็ดไปนิดสำหรับเด็ก',
      image: 'https://images.unsplash.com/photo-1569562211093-4ed0d0758f12?auto=format&fit=crop&w=900&q=80',
      createdAt: '2026-11-28',
      ingredients: [
        { name: 'อกไก่ลอกหนัง', qty: 200, unit: 'กรัม' },
        { name: 'ใบกะเพรา', qty: 1, unit: 'ถ้วย' },
        { name: 'พริกจินดาแดง', qty: 5, unit: 'เม็ด' },
        { name: 'กระเทียมไทย', qty: 4, unit: 'กลีบ' },
        { name: 'ซอสปรุงรสโซเดียมต่ำ', qty: 1.5, unit: 'ช้อนโต๊ะ' }
      ],
      steps: [
        { text: 'สับพริกจินดาแดงและกระเทียมไทยให้พอหยาบ หั่นอกไก่เป็นชิ้นพอดีคำ', timerMinutes: 0 },
        { text: 'ตั้งกระทะใช้ไฟกลาง ใส่น้ำเปล่าเล็กน้อยแทนน้ำมัน ใส่พริกและกระเทียมลงไปผัดจนมีกลิ่นหอม', timerMinutes: 2 },
        { text: 'ใส่อกไก่ลงผัดจนสุก ปรุงรสด้วยซอสปรุงรสโซเดียมต่ำและน้ำซุปเล็กน้อย', timerMinutes: 5 },
        { text: 'ใส่ใบกะเพราลงไปคลุกเคล้าเร็วๆ แล้วปิดไฟ ตักเสิร์ฟคู่ข้าวสวยร้อนๆ', timerMinutes: 1 }
      ]
    },
    {
      id: 'rcp-2',
      title: 'ต้มยำกุ้งน้ำข้น',
      category: 'อาหารคาว',
      difficulty: 'ปานกลาง',
      prepTime: 15,
      cookTime: 20,
      baseServings: 2,
      rating: 4.9,
      notes: 'บีบมะนาวหลังปิดไฟเพื่อรักษาความหอมและไม่ให้ขม',
      image: 'https://images.unsplash.com/photo-1548943487-a2e4e43b4853?auto=format&fit=crop&w=900&q=80',
      createdAt: '2026-11-26',
      ingredients: [
        { name: 'กุ้งขาว', qty: 300, unit: 'กรัม' },
        { name: 'ข่า ตะไคร้ ใบมะกรูด', qty: 1, unit: 'ชุด' },
        { name: 'พริกจินดาแดง', qty: 5, unit: 'เม็ด' },
        { name: 'กระเทียมไทย', qty: 4, unit: 'กลีบ' },
        { name: 'นมข้นจืด', qty: 120, unit: 'มิลลิลิตร' },
        { name: 'มะนาว', qty: 2, unit: 'ชิ้น' }
      ],
      steps: [
        { text: 'ล้างกุ้งขาว ผ่าหลังดึงเส้นดำออก เตรียมเครื่องต้มยำและบุบพริกจินดาแดง', timerMinutes: 0 },
        { text: 'ต้มน้ำซุปให้เดือด ใส่ข่า ตะไคร้ ใบมะกรูด ต้มจนกลิ่นหอมฟุ้ง', timerMinutes: 4 },
        { text: 'ใส่กุ้งขาวและเห็ดฟาง รอจนกุ้งเปลี่ยนสีเป็นสีส้มสุกพอดี', timerMinutes: 3 },
        { text: 'เติมน้ำพริกเผา นมข้นจืด ปิดไฟแล้วปรุงรสด้วยน้ำปลาและมะนาว', timerMinutes: 0 }
      ]
    },
    {
      id: 'rcp-3',
      title: 'บราวนี่ดาร์กช็อกโกแลตหนึบ',
      category: 'ของหวาน',
      difficulty: 'ปานกลาง',
      prepTime: 15,
      cookTime: 30,
      baseServings: 4,
      rating: 5.0,
      notes: 'อบไฟ 170 องศา ประมาณ 25 นาที เนื้อจะหนึบกำลังดี',
      image: 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=900&q=80',
      createdAt: '2026-11-24',
      ingredients: [
        { name: 'ดาร์กช็อกโกแลต 70%', qty: 180, unit: 'กรัม' },
        { name: 'เนยสดจืด', qty: 100, unit: 'กรัม' },
        { name: 'ไข่ไก่', qty: 3, unit: 'ฟอง' },
        { name: 'น้ำตาลทราย', qty: 120, unit: 'กรัม' },
        { name: 'แป้งสาลีอเนกประสงค์', qty: 75, unit: 'กรัม' }
      ],
      steps: [
        { text: 'อุ่นเตาอบที่อุณหภูมิ 170 องศาเซลเซียส และปูกระดาษไขในพิมพ์ขนาด 8x8 นิ้ว', timerMinutes: 0 },
        { text: 'ละลายดาร์กช็อกโกแลตกับเนยสดบนหม้อน้ำอุ่นจนเนียนเข้ากัน แล้วพักให้อุ่น', timerMinutes: 3 },
        { text: 'ตีไข่ไก่กับน้ำตาลจนขึ้นฟูสีอ่อน จากนั้นเทช็อกโกแลตละลายลงผสม', timerMinutes: 4 },
        { text: 'ร่อนแป้งสาลีลงตะล่อมเบาๆ เทใส่พิมพ์แล้วนำเข้าอบจนหน้าฟิล์มสวย', timerMinutes: 25 }
      ]
    },
    {
      id: 'rcp-4',
      title: 'ไข่ข้นกุ้งกระเทียมพริกไทย',
      category: 'อาหารคาว',
      difficulty: 'ง่าย',
      prepTime: 5,
      cookTime: 7,
      baseServings: 1,
      rating: 4.7,
      notes: 'ใช้ไฟอ่อนตลอดตอนทำไข่ข้น จะได้เนื้อเนียนนุ่มไม่แห้ง',
      image: 'https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=900&q=80',
      createdAt: '2026-11-22',
      ingredients: [
        { name: 'ไข่ไก่', qty: 3, unit: 'ฟอง' },
        { name: 'กุ้งขาว', qty: 120, unit: 'กรัม' },
        { name: 'นมสด', qty: 2, unit: 'ช้อนโต๊ะ' },
        { name: 'กระเทียมไทย', qty: 3, unit: 'กลีบ' }
      ],
      steps: [
        { text: 'ตอกไข่ไก่ผสมนมสด ตีเบาๆ พอเข้ากัน', timerMinutes: 0 },
        { text: 'ผัดกระเทียมกับกุ้งขาวให้สุกหอม พักไว้', timerMinutes: 2 },
        { text: 'เทไข่ลงกระทะเทฟลอนไฟอ่อน ค่อยๆ กวาดขอบไข่เข้าตรงกลางแล้ววางกุ้งด้านบน', timerMinutes: 3 }
      ]
    },
    {
      id: 'rcp-5',
      title: 'มัทฉะลาเต้เย็นไม่ใส่น้ำตาล',
      category: 'เครื่องดื่ม',
      difficulty: 'ง่าย',
      prepTime: 5,
      cookTime: 2,
      baseServings: 1,
      rating: 4.6,
      notes: 'ร่อนผงมัทฉะก่อนตี จะไม่จับตัวเป็นก้อน',
      image: 'https://images.unsplash.com/photo-1515823064-d6e0c04616a7?auto=format&fit=crop&w=900&q=80',
      createdAt: '2026-11-20',
      ingredients: [
        { name: 'ผงมัทฉะเกรดพิธี', qty: 4, unit: 'กรัม' },
        { name: 'น้ำร้อน 80 องศา', qty: 45, unit: 'มิลลิลิตร' },
        { name: 'นมสด', qty: 150, unit: 'มิลลิลิตร' }
      ],
      steps: [
        { text: 'ร่อนผงมัทฉะลงในถ้วย เติมน้ำร้อนแล้วใช้แปรงไม้ไผ่ตีเป็นรูปตัว W จนเกิดฟองละเอียด', timerMinutes: 1 },
        { text: 'ใส่น้ำแข็งและนมสดลงในแก้ว จากนั้นเทชามัทฉะทับด้านบนเป็นเลเยอร์สวยงาม', timerMinutes: 0 }
      ]
    },
    {
      id: 'rcp-6',
      title: 'สลัดอกไก่ย่างงาคั่วญี่ปุ่น',
      category: 'อาหารว่าง',
      difficulty: 'ง่าย',
      prepTime: 10,
      cookTime: 12,
      baseServings: 2,
      rating: 4.5,
      notes: 'หมักอกไก่ทิ้งไว้ 15 นาทีก่อนย่างจะนุ่มขึ้นมาก',
      image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=900&q=80',
      createdAt: '2026-11-18',
      ingredients: [
        { name: 'อกไก่ลอกหนัง', qty: 250, unit: 'กรัม' },
        { name: 'ผักสลัดรวม', qty: 2, unit: 'ถ้วย' },
        { name: 'ไข่ไก่', qty: 2, unit: 'ฟอง' },
        { name: 'น้ำสลัดงาคั่ว', qty: 4, unit: 'ช้อนโต๊ะ' }
      ],
      steps: [
        { text: 'ย่างอกไก่บนกระทะจนสุกเหลืองทั้งสองด้าน แล้วหั่นเป็นชิ้นพอดีคำ', timerMinutes: 8 },
        { text: 'ต้มไข่ไก่ให้ได้ไข่ยางมะตูม 7 นาทีแล้วปอกเปลือกผ่าครึ่ง', timerMinutes: 7 },
        { text: 'จัดผักสลัด อกไก่ และไข่ต้มใส่จาน ราดด้วยน้ำสลัดงาคั่วพร้อมเสิร์ฟ', timerMinutes: 0 }
      ]
    },
    {
      id: 'rcp-7',
      title: 'สมูทตี้เบอร์รี่โยเกิร์ต',
      category: 'เครื่องดื่ม',
      difficulty: 'ง่าย',
      prepTime: 5,
      cookTime: 2,
      baseServings: 1,
      rating: 4.8,
      notes: 'ใช้เบอร์รี่แช่แข็งแทนน้ำแข็ง รสชาติจะเข้มข้นไม่จืด',
      image: 'https://images.unsplash.com/photo-1553530666-ba11a7da3888?auto=format&fit=crop&w=900&q=80',
      createdAt: '2026-11-15',
      ingredients: [
        { name: 'มิกซ์เบอร์รี่แช่แข็ง', qty: 120, unit: 'กรัม' },
        { name: 'กรีกโยเกิร์ต', qty: 100, unit: 'กรัม' },
        { name: 'นมสด', qty: 100, unit: 'มิลลิลิตร' }
      ],
      steps: [
        { text: 'ใส่มิกซ์เบอร์รี่แช่แข็ง กรีกโยเกิร์ต และนมสดลงในโถปั่น', timerMinutes: 0 },
        { text: 'ปั่นด้วยความเร็วสูงจนเนื้อเนียนละเอียด เทใส่แก้วพร้อมดื่ม', timerMinutes: 1 }
      ]
    },
    {
      id: 'rcp-8',
      title: 'หมูสับผัดกะเพราพริกแห้ง',
      category: 'อาหารคาว',
      difficulty: 'ยาก',
      prepTime: 10,
      cookTime: 12,
      baseServings: 2,
      rating: 4.9,
      notes: 'คั่วพริกแห้งให้กรอบก่อนโขลก จะหอมกว่าผัดสดๆ',
      image: 'https://images.unsplash.com/photo-1562565652-a0d8f0c59eb4?auto=format&fit=crop&w=900&q=80',
      createdAt: '2026-11-10',
      ingredients: [
        { name: 'หมูสับ', qty: 250, unit: 'กรัม' },
        { name: 'ใบกะเพรา', qty: 1.5, unit: 'ถ้วย' },
        { name: 'กระเทียมไทย', qty: 6, unit: 'กลีบ' },
        { name: 'พริกจินดาแดง', qty: 4, unit: 'เม็ด' }
      ],
      steps: [
        { text: 'คั่วพริกแห้งในกระทะไฟอ่อนจนหอม แล้วโขลกรวมกับพริกจินดาและกระเทียมไทย', timerMinutes: 2 },
        { text: 'ผัดเครื่องโขลกให้หอม ใส่หมูสับลงคั่วจนแห้งร่วนและปรุงรสจัดจ้าน', timerMinutes: 5 },
        { text: 'โรยใบกะเพราลงไปผัดเร็วๆ บนไฟแรง ปิดไฟพร้อมเสิร์ฟ', timerMinutes: 1 }
      ]
    }
  ];

  // ตัวอย่างเมนูที่ถูกส่งเข้ารายการซื้อของล่วงหน้า (เพื่อให้หน้าจอที่ 5 พร้อมทดสอบทันทีตาม Wireframe)
  const INITIAL_SHOPPING_SELECTIONS = [
    { recipeId: 'rcp-1', multiplier: 2 }, // ข้าวกะเพราอกไก่คลีน x2 (ไก่ 400g, กะเพรา 2 ถ้วย, พริก 10, กระเทียม 8)
    { recipeId: 'rcp-2', multiplier: 1 }  // ต้มยำกุ้งน้ำข้น x1
  ];

  RV.MockData = {
    INITIAL_CATEGORIES,
    INGREDIENT_UNITS,
    FRIDGE_QUICK_TAGS,
    MOCK_USERS,
    INITIAL_RECIPES,
    INITIAL_SHOPPING_SELECTIONS
  };
})(window);
