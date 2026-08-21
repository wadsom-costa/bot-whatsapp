const { makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const qrcode = require('qrcode-terminal');
const { exec } = require('child_process');
const fs = require('fs');

async function ligarBot() {
    const { state, saveCreds } = await useMultiFileAuthState('suas_credenciais');
    const sock = makeWASocket({ auth: state });

    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect, qr } = update;
        if (qr) qrcode.generate(qr, { small: true });
        if (connection === 'close') {
            const deveReconectar = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
            if (deveReconectar) ligarBot();
        } else if (connection === 'open') {
            console.log('✅ BOT AUTOMÁTICO DO WADSOM COSTA ONLINE!');
        }
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('messages.upsert', async ({ messages, type }) => {
        if (type !== 'notify') return;
        const msg = messages[0];
        if (!msg.message) return;

        const deOndeVem = msg.key.remoteJid;
        const texto = (msg.message.conversation || msg.message.extendedTextMessage?.text || '').trim();
        const textoLower = texto.toLowerCase();

        // Menu informativo
        if (['bot', '!menu', 'menu', 'ajuda'].includes(textoLower)) {
            const menu = 
`⚡ ══════════════════════ ⚡
       🚀 *WADSOM COSTA BOT* 🚀
⚡ ══════════════════════ ⚡

👋 *Como usar o bot:*

🎵 *Baixar Áudio / Música:*
👉 \`audio [link do YouTube]\`

🎬 *Baixar Vídeo:*
👉 \`video [link do YouTube]\`

──────────────────────────
👑 *Criado por:* Wadsom Costa`;

            await sock.sendMessage(deOndeVem, { text: menu });
            return;
        }

        const linkMatch = texto.match(/https?:\/\/[^\s]+/);
        const link = linkMatch ? linkMatch[0] : null;
        const comando = texto.split(/\s+/)[0]?.toLowerCase();

        // DOWNLOAD DE ÁUDIO
        if (comando === 'audio' && link) {
            await sock.sendMessage(deOndeVem, { text: '⏳ *Baixando áudio, aguarde...*' });
            const nome = `audio_${Date.now()}.m4a`;
            const cmd = `yt-dlp -x --audio-format m4a -o "${nome}" "${link}"`;

            exec(cmd, (err) => {
                if (err) {
                    sock.sendMessage(deOndeVem, { text: '❌ *Erro ao baixar o áudio.*' });
                } else {
                    sock.sendMessage(deOndeVem, { audio: { url: './' + nome }, mimetype: 'audio/mp4', ptt: false });
                    setTimeout(() => { if (fs.existsSync(nome)) fs.unlinkSync(nome); }, 5000);
                }
            });
            return;
        }

        // DOWNLOAD DE VÍDEO (Formatado especificamente para o WhatsApp)
        if (comando === 'video' && link) {
            await sock.sendMessage(deOndeVem, { text: '⏳ *Baixando vídeo, aguarde...*' });
            const nome = `vid_${Date.now()}.mp4`;
            
            // Força o formato de vídeo AVC/H.264 + áudio AAC (formato exato do WhatsApp)
            const cmd = `yt-dlp -f "bv*[vcodec^=avc]+ba*[acodec^=mp4a]/b[vcodec^=avc]/b" --merge-output-format mp4 -o "${nome}" "${link}"`;

            exec(cmd, (err) => {
                if (err) {
                    sock.sendMessage(deOndeVem, { text: '❌ *Erro ao baixar o vídeo.*' });
                } else {
                    sock.sendMessage(deOndeVem, { 
                        video: { url: './' + nome }, 
                        caption: '✅ *Vídeo baixado com sucesso!*\n\n👑 *Criado por:* Wadsom Costa' 
                    });
                    setTimeout(() => { if (fs.existsSync(nome)) fs.unlinkSync(nome); }, 5000);
                }
            });
            return;
        }
    });
}
ligarBot();

