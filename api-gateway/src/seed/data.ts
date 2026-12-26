export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface SeedProductDef {
  sku: string;
  name: string;
  category: string;
  description: string;
  pricePaise: number;
  reorderPoint: number;
  safetyStock: number;
}

export const SEED_PRODUCTS: SeedProductDef[] = [
  // 1. Staples & Grains (8)
  { sku: 'GRN-001', name: 'Aged Basmati Rice 5kg', category: 'Staples & Grains', description: 'Long-grain aromatic basmati rice, 5kg pack', pricePaise: 62000, reorderPoint: 20, safetyStock: 10 },
  { sku: 'GRN-002', name: 'Sona Masoori Rice 5kg', category: 'Staples & Grains', description: 'Everyday medium-grain white rice, 5kg pack', pricePaise: 34000, reorderPoint: 25, safetyStock: 12 },
  { sku: 'GRN-003', name: 'Whole Wheat Atta 5kg', category: 'Staples & Grains', description: 'Stone-ground whole wheat flour, 5kg bag', pricePaise: 26000, reorderPoint: 30, safetyStock: 15 },
  { sku: 'GRN-004', name: 'Toor Dal 1kg', category: 'Staples & Grains', description: 'Unpolished split pigeon peas, 1kg pack', pricePaise: 17500, reorderPoint: 25, safetyStock: 10 },
  { sku: 'GRN-005', name: 'Moong Dal 1kg', category: 'Staples & Grains', description: 'Split yellow moong lentils, 1kg pack', pricePaise: 15500, reorderPoint: 20, safetyStock: 8 },
  { sku: 'GRN-006', name: 'Chana Dal 1kg', category: 'Staples & Grains', description: 'Split Bengal gram lentils, 1kg pack', pricePaise: 11000, reorderPoint: 20, safetyStock: 8 },
  { sku: 'GRN-007', name: 'Thick Poha 1kg', category: 'Staples & Grains', description: 'Flattened rice flakes for breakfast, 1kg pack', pricePaise: 6500, reorderPoint: 18, safetyStock: 8 },
  { sku: 'GRN-008', name: 'Rava Sooji 1kg', category: 'Staples & Grains', description: 'Fine wheat semolina, 1kg pack', pricePaise: 6000, reorderPoint: 18, safetyStock: 8 },

  // 2. Cooking Oils & Ghee (6)
  { sku: 'OIL-001', name: 'Refined Sunflower Oil 1L', category: 'Cooking Oils & Ghee', description: 'Light refined sunflower cooking oil, 1L pouch', pricePaise: 14500, reorderPoint: 30, safetyStock: 15 },
  { sku: 'OIL-002', name: 'Cold-Pressed Mustard Oil 1L', category: 'Cooking Oils & Ghee', description: 'Kachi ghani mustard oil, 1L bottle', pricePaise: 18500, reorderPoint: 20, safetyStock: 10 },
  { sku: 'OIL-003', name: 'Cold-Pressed Groundnut Oil 1L', category: 'Cooking Oils & Ghee', description: 'Filtered peanut cooking oil, 1L bottle', pricePaise: 21000, reorderPoint: 15, safetyStock: 8 },
  { sku: 'OIL-004', name: 'Pure Cow Ghee 500ml', category: 'Cooking Oils & Ghee', description: 'Clarified cow milk ghee, 500ml jar', pricePaise: 34000, reorderPoint: 15, safetyStock: 6 },
  { sku: 'OIL-005', name: 'Virgin Coconut Oil 500ml', category: 'Cooking Oils & Ghee', description: 'Unrefined cold-pressed coconut oil, 500ml jar', pricePaise: 22000, reorderPoint: 12, safetyStock: 5 },
  { sku: 'OIL-006', name: 'Sesame Gingelly Oil 500ml', category: 'Cooking Oils & Ghee', description: 'Traditional sesame cooking oil, 500ml bottle', pricePaise: 19500, reorderPoint: 12, safetyStock: 5 },

  // 3. Dairy & Eggs (6)
  { sku: 'DRY-001', name: 'Toned Fresh Milk 1L', category: 'Dairy & Eggs', description: 'Pasteurized toned milk, 1L carton', pricePaise: 5800, reorderPoint: 40, safetyStock: 20 },
  { sku: 'DRY-002', name: 'Full Cream Milk 1L', category: 'Dairy & Eggs', description: 'Rich full cream pasteurized milk, 1L carton', pricePaise: 6800, reorderPoint: 35, safetyStock: 15 },
  { sku: 'DRY-003', name: 'Fresh Paneer 200g', category: 'Dairy & Eggs', description: 'Soft cottage cheese block, 200g pack', pricePaise: 9200, reorderPoint: 20, safetyStock: 10 },
  { sku: 'DRY-004', name: 'Salted Table Butter 100g', category: 'Dairy & Eggs', description: 'Creamy pasteurized salted butter, 100g pack', pricePaise: 5800, reorderPoint: 25, safetyStock: 10 },
  { sku: 'DRY-005', name: 'Plain Set Curd 400g', category: 'Dairy & Eggs', description: 'Fresh probiotic plain dahi, 400g cup', pricePaise: 4500, reorderPoint: 30, safetyStock: 12 },
  { sku: 'DRY-006', name: 'Farm Fresh Eggs 12-Pack', category: 'Dairy & Eggs', description: 'Grade-A white shell eggs, tray of 12', pricePaise: 9600, reorderPoint: 25, safetyStock: 10 },

  // 4. Spices & Condiments (7)
  { sku: 'SPC-001', name: 'Turmeric Powder 200g', category: 'Spices & Condiments', description: 'Pure ground haldi powder, 200g pouch', pricePaise: 6500, reorderPoint: 20, safetyStock: 8 },
  { sku: 'SPC-002', name: 'Kashmiri Red Chilli Powder 200g', category: 'Spices & Condiments', description: 'Mild vibrant red chilli powder, 200g pouch', pricePaise: 9500, reorderPoint: 18, safetyStock: 8 },
  { sku: 'SPC-003', name: 'Coriander Powder 200g', category: 'Spices & Condiments', description: 'Freshly ground dhania powder, 200g pouch', pricePaise: 5500, reorderPoint: 18, safetyStock: 8 },
  { sku: 'SPC-004', name: 'Garam Masala Blend 100g', category: 'Spices & Condiments', description: 'Aromatic whole spice blend, 100g box', pricePaise: 8500, reorderPoint: 15, safetyStock: 6 },
  { sku: 'SPC-005', name: 'Whole Cumin Seeds 200g', category: 'Spices & Condiments', description: 'Cleaned jeera seeds, 200g pack', pricePaise: 12000, reorderPoint: 15, safetyStock: 6 },
  { sku: 'SPC-006', name: 'Iodized Table Salt 1kg', category: 'Spices & Condiments', description: 'Free-flow iodized crystal salt, 1kg pouch', pricePaise: 2800, reorderPoint: 35, safetyStock: 15 },
  { sku: 'SPC-007', name: 'Refined Cane Sugar 1kg', category: 'Spices & Condiments', description: 'Fine white crystal sugar, 1kg pack', pricePaise: 5200, reorderPoint: 30, safetyStock: 15 },

  // 5. Beverages & Snacks (7)
  { sku: 'BEV-001', name: 'Assam CTC Tea 500g', category: 'Beverages & Snacks', description: 'Strong Assam black tea granules, 500g pack', pricePaise: 24000, reorderPoint: 20, safetyStock: 10 },
  { sku: 'BEV-002', name: 'Filter Coffee Powder 250g', category: 'Beverages & Snacks', description: 'South Indian 80-20 coffee chicory blend, 250g', pricePaise: 16500, reorderPoint: 15, safetyStock: 6 },
  { sku: 'BEV-003', name: 'Roasted Almonds 250g', category: 'Beverages & Snacks', description: 'Lightly salted whole almonds, 250g pouch', pricePaise: 29000, reorderPoint: 12, safetyStock: 5 },
  { sku: 'BEV-004', name: 'Whole Cashews 250g', category: 'Beverages & Snacks', description: 'W320 grade whole cashews, 250g pouch', pricePaise: 31000, reorderPoint: 12, safetyStock: 5 },
  { sku: 'BEV-005', name: 'Digestive Wheat Biscuits 400g', category: 'Beverages & Snacks', description: 'High-fibre whole wheat biscuits, 400g pack', pricePaise: 9000, reorderPoint: 25, safetyStock: 10 },
  { sku: 'BEV-006', name: 'Masala Roasted Makhana 100g', category: 'Beverages & Snacks', description: 'Spiced foxnuts snack, 100g jar', pricePaise: 13500, reorderPoint: 15, safetyStock: 6 },
  { sku: 'BEV-007', name: 'Natural Honey 500g', category: 'Beverages & Snacks', description: 'Pure multiflora forest honey, 500g bottle', pricePaise: 23000, reorderPoint: 14, safetyStock: 6 },

  // 6. Household & Personal Care (6)
  { sku: 'HHD-001', name: 'Liquid Dishwash Gel 750ml', category: 'Household & Personal Care', description: 'Lemon-scented concentrated dishwash gel, 750ml', pricePaise: 15500, reorderPoint: 20, safetyStock: 8 },
  { sku: 'HHD-002', name: 'Laundry Detergent Powder 2kg', category: 'Household & Personal Care', description: 'Front and top load washing powder, 2kg pack', pricePaise: 28000, reorderPoint: 18, safetyStock: 8 },
  { sku: 'HHD-003', name: 'Floor Disinfectant Cleaner 1L', category: 'Household & Personal Care', description: 'Pine-scented surface disinfectant, 1L bottle', pricePaise: 14000, reorderPoint: 18, safetyStock: 8 },
  { sku: 'HHD-004', name: 'Herbal Bath Soap 4-Pack', category: 'Household & Personal Care', description: 'Neem & tulsi moisturizing soap, 4x100g', pricePaise: 16000, reorderPoint: 22, safetyStock: 10 },
  { sku: 'HHD-005', name: 'Mint Herbal Toothpaste 200g', category: 'Household & Personal Care', description: 'Fluoride-free herbal dental paste, 200g tube', pricePaise: 11000, reorderPoint: 20, safetyStock: 8 },
  { sku: 'HHD-006', name: '2-Ply Kitchen Towel 4-Roll', category: 'Household & Personal Care', description: 'Absorbent paper kitchen rolls, pack of 4', pricePaise: 19000, reorderPoint: 15, safetyStock: 6 },
];

export const SEED_SUPPLIERS = [
  { name: 'Deccan Agro Wholesale', contact: '+91-98201-11220', rating: 4.6, leadTimeDays: 2 },
  { name: 'Sahyadri Fresh & Dairy Co.', contact: '+91-98202-33441', rating: 4.4, leadTimeDays: 1 },
  { name: 'Vindhya Spice & Grain Traders', contact: '+91-98203-55662', rating: 4.2, leadTimeDays: 3 },
  { name: 'Kaveri FMCG Distributors', contact: '+91-98204-77883', rating: 4.7, leadTimeDays: 2 },
  { name: 'Indus Cold-Chain Logistics', contact: '+91-98205-99004', rating: 4.1, leadTimeDays: 4 },
];

export const SEED_KNOWLEDGE_CHUNKS = [
  {
    source: 'return_policy',
    title: 'Grocery & Packaged Goods Return Policy',
    text: 'Customers may request a return within 7 days of delivery for packaged groceries and household items if unopened and in original condition. Perishable items such as fresh milk, paneer, curd, and eggs must be reported within 24 hours of delivery if damaged or spoiled.',
  },
  {
    source: 'return_policy',
    title: 'Refund Limits and Approval Thresholds',
    text: 'Automated instant refunds are permitted up to Rs. 2,000 (200,000 paise) for eligible delivered orders. Return requests exceeding Rs. 2,000 require manager or owner approval before refund disbursement.',
  },
  {
    source: 'faq',
    title: 'Delivery Timelines and Store Pickup',
    text: 'Orders placed before 2:00 PM are eligible for same-day local delivery from our Main Store. Orders placed after 2:00 PM are delivered the next day. Customers may also choose free in-store pickup.',
  },
  {
    source: 'faq',
    title: 'Purchase Order Approval Policy',
    text: 'All supplier purchase orders require human approval from a manager or owner before being transmitted to the supplier. Pending approvals expire automatically after 24 hours.',
  },
];
