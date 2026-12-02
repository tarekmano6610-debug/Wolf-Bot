export const config = {
  name: 'WOLF BOT',
  prefix: process.env.PREFIX || '.',
  language: 'ar',
  // ضع رقم واتساب الخاص بالربط بدون + (مفيد جداً للاستضافات، واتركه فارغاً للإدخال اليدوي في Termux)
  pairingNumber: process.env.PAIRING_NUMBER || '201131501279',
  // أرقام المالكين بصيغة رقم دولي بدون + أو @s.whatsapp.net
  owner: process.env.OWNER ? process.env.OWNER.split(',').map(s => s.trim()) : ['201131501279'],
  admins: [],
  developerName: 'ℝ𝔼ℕℤ𝕆 𝔸𝕃𝔼𝕏 𝔻𝕀𝕍',
  developerNumber: '201131501279',
  version: '1.0.0'
};
