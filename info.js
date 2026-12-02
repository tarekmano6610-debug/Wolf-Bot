import { config } from '../config.js';

export default {
  command: 'معلومات',
  description: 'عرض حالة البوت ومعلومات النظام',
  async execute(sock, msg) {
    const chatId = msg.key.remoteJid;
    const uptimeSec = Math.floor(process.uptime());
    const mins = Math.floor(uptimeSec / 60);
    const secs = uptimeSec % 60;
    const ramMb = (process.memoryUsage().rss / 1024 / 1024).toFixed(1);

    await sock.sendMessage(
      chatId,
      {
        text: `🐺 *${config.name}*\n\n• الإصدار: ${config.version}\n• الحالة: يعمل بنجاح ✅\n• مدة التشغيل: ${mins} دقيقة و ${secs} ثانية\n• استهلاك الذاكرة: ${ramMb} MB`
      },
      { quoted: msg }
    );
  }
};
