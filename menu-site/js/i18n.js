/**
 * Internationalization helper (English / Hindi).
 * Persists user language choice in localStorage (ns_lang_v1).
 */
const LANG_KEY = 'ns_lang_v1';
const SUPPORTED = ['en', 'hi'];
const cache = {};

export function getLang() {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    return SUPPORTED.includes(saved) ? saved : 'en';
  } catch {
    return 'en';
  }
}

export function setLang(lang) {
  const next = SUPPORTED.includes(lang) ? lang : 'en';
  try {
    localStorage.setItem(LANG_KEY, next);
  } catch {
    // Ignore storage errors
  }
  document.documentElement.lang = next;
  return next;
}

export async function loadTranslations(lang = getLang()) {
  const target = SUPPORTED.includes(lang) ? lang : 'en';
  document.documentElement.lang = target;
  if (cache[target]) return cache[target];

  try {
    const res = await fetch(`./data/i18n/${target}.json`, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`i18n HTTP ${res.status}`);
    const data = await res.json();
    cache[target] = data;
    return data;
  } catch {
    if (target !== 'en') return loadTranslations('en');
    return {};
  }
}

export function t(key, fallback = '') {
  const lang = getLang();
  const dict = cache[lang] || cache.en || {};
  const parts = String(key).split('.');
  let cur = dict;
  for (const part of parts) {
    if (cur && typeof cur === 'object' && part in cur) {
      cur = cur[part];
    } else {
      cur = undefined;
      break;
    }
  }
  return typeof cur === 'string' ? cur : fallback || key;
}

export function applyTranslations(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    const val = t(key);
    if (val && val !== key) el.textContent = val;
  });
  root.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    const key = el.getAttribute('data-i18n-placeholder');
    const val = t(key);
    if (val && val !== key) el.setAttribute('placeholder', val);
  });
  root.querySelectorAll('[data-i18n-aria]').forEach((el) => {
    const key = el.getAttribute('data-i18n-aria');
    const val = t(key);
    if (val && val !== key) el.setAttribute('aria-label', val);
  });
}

const DISH_HI_MAP = {
  'Tea': 'चाय',
  'Coffee': 'कॉफ़ी',
  'Omlet Single / Double': 'ऑमलेट सिंगल / डबल',
  'Bhurji Double': 'भुर्जी डबल',
  'Chicken Kheema': 'चिकन कीमा',
  'Boiled Egg Single': 'उबला अंडा सिंगल',
  'Sadi Dal': 'सादी दाल',
  'Dal Fry': 'दाल फ्राई',
  'Dal Tadka': 'दाल तड़का',
  'Bhaji': 'भाजी',
  'Chana Masala': 'चना मसाला',
  'Paneer Masala': 'पनीर मसाला',
  'Paneer Mutter Masala': 'पनीर मटर मसाला',
  'Paneer Butter Masala': 'पनीर बटर मसाला',
  'Paneer Kadai': 'पनीर कड़ाही',
  'Paneer Handi': 'पनीर हांडी',
  'Paneer Bhurji': 'पनीर भुर्जी',
  'Paneer Palak': 'पनीर पालक',
  'Aloo Palak': 'आलू पालक',
  'Aloo Mutter': 'आलू मटर',
  'Egg Masala': 'अंडा मसाला',
  'Egg Todfod': 'अंडा तोड़फोड़',
  'Chicken Seekh Masala': 'चिकन सीख मसाला',
  'Chicken Kofta Masala': 'चिकन कोफ्ता मसाला',
  'Chicken Korma': 'चिकन कोरमा',
  'Chicken Mughlai': 'चिकन मुगलई',
  'Butter Chicken': 'बटर चिकन',
  'Chicken Kadai': 'चिकन कड़ाही',
  'Chicken Palak': 'चिकन पालक',
  'Chicken Handi': 'चिकन हांडी',
  'Chicken Kabul': 'चिकन काबुल',
  'Shimla Chicken': 'शिमला चिकन',
  'Chicken Masala': 'चिकन मसाला',
  'Dal Gosht': 'दाल गोश्त',
  'Mutton Korma': 'मटन कोरमा',
  'Mutton Kadai': 'मटन कड़ाही',
  'Mutton Masala': 'मटन मसाला',
  'Mutton Mughlai': 'मटन मुगलई',
  'Mutton Palak': 'मटन पालक',
  'Mutton Kabuli': 'मटन काबुली',
  'Mutton Shimla': 'मटन शिमला',
  'Chapati': 'चपाती',
  'Butter Chapati': 'बटर चपाती',
  'Paratha': 'पराठा',
  'Tandoori Roti': 'तंदूरी रोटी',
  'Butter Tandoori Roti': 'बटर तंदूरी रोटी',
  'White Rice': 'सादा चावल',
  'Biryani Rice': 'बिरयानी राइस',
  'Jeera Rice': 'जीरा राइस',
  'Egg Biryani': 'अंडा बिरयानी',
  'Chicken Dum Biryani': 'चिकन दम बिरयानी',
  'Mutton Pulav': 'मटन पुलाव',
  'Chicken Seekh Biryani': 'चिकन सीख बिरयानी',
  'Chicken Tandoori Biryani': 'चिकन तंदूरी बिरयानी',
  'Veg Thali': 'वेज थाली',
  'Egg Thali': 'अंडा थाली',
  'Chicken Thali': 'चिकन थाली',
  'Mutton Thali': 'मटन थाली',
  'Paneer Thali': 'पनीर थाली',
  'Veg Manchow Soup': 'वेज मनचाओ सूप',
  'Veg Hot & Sour Soup': 'वेज हॉट एंड सॉर सूप',
  'Chicken Manchow Soup': 'चिकन मनचाओ सूप',
  'Chicken Hot & Sour Soup': 'चिकन हॉट एंड सॉर सूप',
  'Chicken Chilli (Gravy / Dry)': 'चिकन चिली (ग्रेवी / ड्राई)',
  'Chicken Manchurian (Gravy / Dry)': 'चिकन मंचूरियन (ग्रेवी / ड्राई)',
  'Chicken Schezwan': 'चिकन शेज़वान',
  'Chicken American Chopsey': 'चिकन अमेरिकन चॉप्सी',
  'Chicken Manchurian Fried Rice': 'चिकन मंचूरियन फ्राइड राइस',
  'Chicken / Veg Triple Fried Rice': 'चिकन / वेज ट्रिपल फ्राइड राइस',
  'Chicken / Veg Triple Noodles': 'चिकन / वेज ट्रिपल नूडल्स',
  'Chicken 65': 'चिकन 65',
  'Egg Fried Rice': 'अंडा फ्राइड राइस',
  'Chicken Fried Rice Red': 'चिकन फ्राइड राइस रेड',
  'Boiled Chicken Fried Rice': 'बॉयल्ड चिकन फ्राइड राइस',
  'Chicken Schezwan Fried Rice': 'चिकन शेज़वान फ्राइड राइस',
  'Chicken Hongkong Fried Rice': 'चिकन हॉन्गकॉन्ग फ्राइड राइस',
  'Chicken Singapore Fried Rice': 'चिकन सिंगापुर फ्राइड राइस',
  'Chicken Hakka Noodles': 'चिकन हक्का नूडल्स',
  'Chicken Schezwan Noodles': 'चिकन शेज़वान नूडल्स',
  'Veg Noodles': 'वेज नूडल्स',
  'Veg Fried Rice': 'वेज फ्राइड राइस',
  'Paneer Chilly': 'पनीर चिली',
  'Paneer Fried Rice': 'पनीर फ्राइड राइस',
  'Paneer Noodles': 'पनीर नूडल्स',
  'Chicken Tandoori': 'चिकन तंदूरी',
  'Chicken Tandoori Leg Piece': 'चिकन तंदूरी लेग पीस',
  'Chicken Seekh Kebab': 'चिकन सीख कबाब',
  'Chicken Tikka': 'चिकन टिक्का',
  'Chicken Malai Tikka': 'चिकन मलाई टिक्का',
  'Chicken Hariyali Tikka': 'चिकन हरियाली टिक्का',
  'Chicken Steam Momo': 'चिकन स्टीम मोमो',
  'Chicken Fried Momo': 'चिकन फ्राइड मोमो',
  'Chicken Tandoori Momo': 'चिकन तंदूरी मोमो',
  'Paneer Steam Momo': 'पनीर स्टीम मोमो',
  'Paneer Fried Momo': 'पनीर फ्राइड मोमो',
  'Paneer Tandoori Momo': 'पनीर तंदूरी मोमो',
  'Gulab Jamun': 'गुलाब जामुन',
  'Rasgulla': 'रसगुल्ला',
  'Gujiya': 'गुजिया',
  'Samosa': 'समोसा',
  'Samosa Pav': 'समोसा पाव',
  'Vada Pav': 'वड़ा पाव',
  'Kanda Bhajiya': 'कांदा भजिया',
  'Batata Bhajiya': 'बटाटा भजिया',
  'Bread Cutlet': 'ब्रेड कटलेट',
  'Mutton Biryani': 'मटन बिरयानी',
  'Mutton Dum Biryani': 'मटन दम बिरयानी',
  'Zam Zam Pulav': 'ज़म ज़म पुलाव',
  'Chicken Pulav': 'चिकन पुलाव',
  'Veg Biryani': 'वेज बिरयानी'
};

export function getDishName(itemOrName) {
  if (!itemOrName) return '';
  const lang = getLang();
  if (typeof itemOrName === 'string') {
    return lang === 'hi' ? (DISH_HI_MAP[itemOrName] || itemOrName) : itemOrName;
  }
  if (lang === 'hi') {
    return itemOrName.name_hi || DISH_HI_MAP[itemOrName.name] || itemOrName.name || '';
  }
  return itemOrName.name || '';
}
