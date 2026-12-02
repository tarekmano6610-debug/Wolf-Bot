export default {
  command: 'رساله',
  description: 'إرسال نص متكرر وراء بعض بحد أقصى 300 مرات (للمالك فقط)',
  owner: true,
  async execute(sock, msg, { text, prefix }) {
    const chatId = msg.key.remoteJid;
    const raw = (text || '').trim();

    let messageText = '';
    let count = 0;

    const parenMatch = raw.match(/^\((.+?)\)\s*\((\d+)\)$/);
    if (parenMatch) {
      messageText = parenMatch[1].trim();
      count = parseInt(parenMatch[2], 10);
    } else {
      const parts = raw.split(/\s+/);
      const lastToken = parts[parts.length - 1];
      if (parts.length >= 2 && /^\d+$/.test(lastToken)) {
        count = parseInt(lastToken, 10);
        messageText = parts.slice(0, -1).join(' ').trim();
      }
    }

    if (!messageText || !count || count < 1) {
      await sock.sendMessage(
        chatId,
        {
          text: `✍️ *طريقة الاستخدام:*\n• *${prefix}رساله مرحبا 300*\n• أو: *${prefix}رساله (مرحبا)(300)*\n\n⚠️ الحد الأقصى للتكرار هو *300* رسائل.`
        },
        { quoted: msg }
      );
      return;
    }

    if (count > 300) {
      await sock.sendMessage(
        chatId,
        { text: '⚠️ الحد الأقصى المسموح به هو *300* رسائل فقط.' },
        { quoted: msg }
      );
      return;
    }

    for (let i = 0; i < count; i++) {
      await sock.sendMessage(chatId, { text: messageText });
    }
  }
};
