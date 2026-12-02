import { config } from '../config.js';

export default {
  command: 'المطور',
  description: 'عرض معلومات مطور البوت',
  async execute(sock, msg) {
    const chatId = msg.key.remoteJid;

    await sock.sendMessage(
      chatId,
      {
        text: `👨‍💻 *مطور ${config.name}*\n\n• المطور: ${config.developerName}\n• الرقم: ${config.developerNumber}\n• الإصدار: ${config.version}`
      },
      { quoted: msg }
    );
  }
};
