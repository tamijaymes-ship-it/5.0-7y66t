// ======================== SCRIPT.JS ==========================
// ADIXT VIEWER · GLOW EDITION · Full interactive logic
// Includes: moving pentagons canvas, CORS-aware source extraction,
// embedding external resources (CSS/JS/images), audio feedback,
// password gate, ADI chat bot.

(function() {
    // ---------- GLOBALS ----------
    let audioCtx = null;
    let currentType = 'full';
    let fullHtmlContent = '';
    let currentUrl = '';
    let currentProxyIndex = 0;
    const corsProxies = [
        url => `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`,
        url => `https://corsproxy.io/?${encodeURIComponent(url)}`,
        url => `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(url)}`,
        url => `https://thingproxy.freeboard.io/fetch/${url}`
    ];

    // ----- Audio (futuristic beep) -----
    function playClickSound() {
        try {
            if (!audioCtx) {
                audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            }
            if (audioCtx.state === 'suspended') {
                audioCtx.resume();
            }
            const oscillator = audioCtx.createOscillator();
            const gainNode = audioCtx.createGain();
            oscillator.connect(gainNode);
            gainNode.connect(audioCtx.destination);
            oscillator.type = 'sine';
            oscillator.frequency.value = 880;
            gainNode.gain.value = 0.15;
            oscillator.start();
            gainNode.gain.exponentialRampToValueAtTime(0.00001, audioCtx.currentTime + 0.2);
            oscillator.stop(audioCtx.currentTime + 0.2);
        } catch(e) { console.log("audio not supported"); }
    }

    function attachAudioToButtons() {
        const buttons = document.querySelectorAll('#fetchBtn, .copy-btn-top, .download-btn, .unlock-btn, .option-btn, #sendChatBtn, #copyCodeBtn, #downloadCodeBtn');
        buttons.forEach(btn => {
            if(btn && !btn.hasAttribute('data-audio')) {
                btn.setAttribute('data-audio', 'true');
                btn.addEventListener('click', (e) => { playClickSound(); });
            }
        });
    }

    // ---------- CANVAS: MOVING PENTAGONS + GLOW ----------
    const canvas = document.getElementById('bgCanvas');
    let ctx = canvas.getContext('2d');
    let width, height, pentagons = [];

    class MovingPentagon {
        constructor(x,y,size,angle,speedRot,color,dx,dy) {
            this.x=x; this.y=y; this.size=size; this.angle=angle;
            this.speedRot=speedRot; this.color=color; this.dx=dx; this.dy=dy;
            this.opacity=0.35+Math.random()*0.4;
        }
        draw(ctx) {
            ctx.save();
            ctx.shadowBlur=20;
            ctx.shadowColor=`rgba(0,200,255,0.8)`;
            ctx.beginPath();
            let step=Math.PI*2/5;
            let rad=this.size;
            for(let i=0;i<=5;i++){
                let ang=i*step+this.angle;
                let xp=this.x+rad*Math.cos(ang), yp=this.y+rad*Math.sin(ang);
                if(i===0) ctx.moveTo(xp,yp);
                else ctx.lineTo(xp,yp);
            }
            ctx.closePath();
            ctx.fillStyle=this.color;
            ctx.globalAlpha=this.opacity;
            ctx.fill();
            ctx.strokeStyle=`rgba(100,220,255,0.8)`;
            ctx.lineWidth=1.8;
            ctx.stroke();
            ctx.restore();
        }
        update() {
            this.x+=this.dx;
            this.y+=this.dy;
            this.angle+=this.speedRot;
            if(this.x+this.size<0) this.x=width+this.size;
            if(this.x-this.size>width) this.x=-this.size;
            if(this.y+this.size<0) this.y=height+this.size;
            if(this.y-this.size>height) this.y=-this.size;
        }
    }

    function initPentagons(){
        pentagons=[];
        const colors=['rgba(0, 160, 255, 0.7)','rgba(30, 100, 210, 0.8)','rgba(0, 200, 240, 0.6)','rgba(70, 130, 230, 0.7)'];
        for(let i=0;i<22;i++){
            let size=22+Math.random()*55;
            let x=Math.random()*width, y=Math.random()*height;
            let angle=Math.random()*Math.PI*2;
            let speedRot=(Math.random()-0.5)*0.02;
            let dx=(Math.random()-0.5)*0.65;
            let dy=(Math.random()-0.5)*0.65;
            let color=colors[Math.floor(Math.random()*colors.length)];
            pentagons.push(new MovingPentagon(x,y,size,angle,speedRot,color,dx,dy));
        }
    }

    function resizeCanvas(){
        width=window.innerWidth;
        height=window.innerHeight;
        canvas.width=width;
        canvas.height=height;
        initPentagons();
    }

    function animatePentagons(){
        if(!ctx) return;
        ctx.clearRect(0,0,width,height);
        for(let p of pentagons){
            p.update();
            p.draw(ctx);
        }
        ctx.globalCompositeOperation='lighter';
        for(let i=0;i<70;i++){
            let fx=(Math.sin(Date.now()*0.001+i)*0.5+0.5)*width;
            let fy=(Math.cos(Date.now()*0.0008+i)*0.4+0.5)*height;
            ctx.fillStyle=`rgba(80,180,255,0.2)`;
            ctx.beginPath();
            ctx.arc(fx,fy,2,0,Math.PI*2);
            ctx.fill();
        }
        ctx.globalCompositeOperation='source-over';
        requestAnimationFrame(animatePentagons);
    }

    window.addEventListener('resize', ()=>{ resizeCanvas(); });
    resizeCanvas();
    animatePentagons();

    // ---------- SOURCE EXTRACTION & DISPLAY ----------
    const urlInput = document.getElementById('urlInput');
    const fetchBtn = document.getElementById('fetchBtn');
    const outputDiv = document.getElementById('output');
    const statusSpan = document.getElementById('status');

    function showLoading(){
        outputDiv.innerHTML = `<div class="glow-loader"><div class="neon-ring"></div><div class="loader-text">EXTRACTING SOURCE NEXUS</div><div class="loader-particles"><div class="part"></div><div class="part"></div><div class="part"></div></div></div>`;
    }

    function showError(msg){
        outputDiv.innerHTML = `<div class="error">⚠️ ${msg}</div>`;
    }

    async function fetchResource(url) {
        try {
            const resp = await fetch(corsProxies[currentProxyIndex](url), { signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined });
            if(resp.ok) return await resp.text();
        } catch(e) {}
        return null;
    }

    async function fetchImageAsBase64(url){
        try {
            const resp = await fetch(corsProxies[currentProxyIndex](url));
            if(resp.ok){
                const blob = await resp.blob();
                return new Promise((res) => {
                    const fr = new FileReader();
                    fr.onloadend = () => res(fr.result);
                    fr.onerror = () => res(null);
                    fr.readAsDataURL(blob);
                });
            }
        } catch(e) {}
        return null;
    }

    async function embedExternalResources(html, baseUrl){
        const parser = new DOMParser();
        const doc = parser.parseFromString(html, 'text/html');
        const urlObj = new URL(baseUrl);
        const origin = urlObj.origin;

        function resolveUrl(u){
            if(!u || u.startsWith('data:')) return null;
            if(u.startsWith('http')) return u;
            if(u.startsWith('//')) return urlObj.protocol + u;
            if(u.startsWith('/')) return origin + u;
            try { return new URL(u, baseUrl).href; } catch { return null; }
        }

        let cssCount = 0;
        for(let link of [...doc.querySelectorAll('link[rel="stylesheet"]')]){
            let href = link.getAttribute('href');
            let full = resolveUrl(href);
            if(full){
                let css = await fetchResource(full);
                if(css){
                    let style = doc.createElement('style');
                    style.textContent = `/* from ${href} */\n${css}`;
                    link.replaceWith(style);
                    cssCount++;
                    statusSpan.innerText = `🎨 embedding CSS ${cssCount}`;
                }
            }
        }

        let jsCount = 0;
        for(let script of [...doc.querySelectorAll('script[src]')]){
            let src = script.getAttribute('src');
            if(src && !src.includes('google-analytics')){
                let full = resolveUrl(src);
                if(full){
                    let code = await fetchResource(full);
                    if(code){
                        let newScript = doc.createElement('script');
                        newScript.textContent = `/* from ${src} */\n${code}`;
                        for(let a of script.attributes) if(a.name !== 'src') newScript.setAttribute(a.name, a.value);
                        script.replaceWith(newScript);
                        jsCount++;
                    }
                }
            }
        }

        let imgCount = 0;
        for(let img of [...doc.querySelectorAll('img[src]')]){
            let src = img.getAttribute('src');
            let full = resolveUrl(src);
            if(full){
                let b64 = await fetchImageAsBase64(full);
                if(b64){
                    img.setAttribute('src', b64);
                    imgCount++;
                }
            }
        }
        statusSpan.innerText = `✨ embedded: ${cssCount} CSS, ${jsCount} JS, ${imgCount} images + pentagon aura ✨`;
        return '<!DOCTYPE html>\n' + doc.documentElement.outerHTML;
    }

    function showCode(code, title){
        let escaped = code.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
        let lines = code.split('\n').length;
        let size = (new Blob([code]).size/1024).toFixed(2);
        outputDiv.innerHTML = `
            <div class="code-header">
                <span class="code-title">${title}</span>
                <div>
                    <button class="copy-btn-top" id="copyCodeBtn">📋 COPY</button>
                    <button class="download-btn" id="downloadCodeBtn">💾 DOWNLOAD</button>
                </div>
            </div>
            <div class="code-container"><pre>${escaped}</pre></div>
            <div class="stats">
                <div class="stat"><span class="stat-value">${size} KB</span><span class="stat-label">size</span></div>
                <div class="stat"><span class="stat-value">${lines}</span><span class="stat-label">lines</span></div>
                <div class="stat"><span class="stat-value">${code.length.toLocaleString()}</span><span class="stat-label">chars</span></div>
            </div>
        `;
        window.currentCode = code;
        const copyBtn = document.getElementById('copyCodeBtn');
        const downloadBtn = document.getElementById('downloadCodeBtn');
        if(copyBtn) copyBtn.addEventListener('click', () => {
            navigator.clipboard.writeText(window.currentCode);
            statusSpan.innerText = '✓ Code copied to glowing clipboard';
            playClickSound();
        });
        if(downloadBtn) downloadBtn.addEventListener('click', () => {
            let ext = '.txt', name = 'ADIXT_source';
            if(currentType === 'full' || currentType === 'html' || currentType === 'raw'){ ext='.html'; name='aurora_source'; }
            else if(currentType === 'css'){ ext='.css'; name='quantum_style'; }
            else if(currentType === 'js'){ ext='.js'; name='pulse_script'; }
            let blob = new Blob([window.currentCode], {type:'text/plain'});
            let a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = name + ext;
            a.click();
            URL.revokeObjectURL(a.href);
            playClickSound();
        });
        attachAudioToButtons();
    }

    async function processAndDisplay(html, type){
        let content = '', title = '';
        if(type === 'full'){
            statusSpan.innerText = '🌀 full embed mode · fetching externals';
            content = await embedExternalResources(html, currentUrl);
            title = '🌟 FULL HTML (CSS/JS/Images embedded)';
        } else if(type === 'html'){
            content = html.replace(/<style[\s\S]*?<\/style>/gi,'').replace(/<script[\s\S]*?<\/script>/gi,'');
            title = '📄 HTML Only';
        } else if(type === 'css'){
            let matches = html.match(/<style[^>]*>([\s\S]*?)<\/style>/gi);
            content = matches ? matches.map(m=>m.replace(/<\/?style[^>]*>/g,'')).join('\n\n') : '/* no inline CSS */';
            title = '🎨 Cascading Styles';
        } else if(type === 'js'){
            let matches = html.match(/<script[^>]*>([\s\S]*?)<\/script>/gi);
            content = matches ? matches.map(m=>m.replace(/<\/?script[^>]*>/g,'')).join('\n\n') : '// no JS found';
            title = '⚡ JavaScript Source';
        } else if(type === 'text'){
            let div = document.createElement('div');
            div.innerHTML = html;
            [...div.querySelectorAll('script,style')].forEach(el=>el.remove());
            content = (div.textContent||'').replace(/\s+/g,' ').trim().substring(0,8000);
            title = '📝 Visible Text';
        } else {
            content = html;
            title = '🔧 Raw HTML Source';
        }
        showCode(content, title);
    }

    async function fetchHTML(){
        let url = urlInput.value.trim();
        if(!url){ showError('Enter URL'); return; }
        if(!url.startsWith('http')) url = 'https://'+url;
        try{ new URL(url); } catch{ showError('Invalid URL'); return; }
        currentUrl = url;
        showLoading();
        fetchBtn.disabled = true;
        for(let i=0; i<corsProxies.length; i++){
            try{
                statusSpan.innerText = `🌀 proxy ${i+1} · extracting from ${new URL(url).hostname}`;
                const proxyUrl = corsProxies[i](url);
                const controller = new AbortController();
                const id = setTimeout(()=>controller.abort(),15000);
                const res = await fetch(proxyUrl, {signal: controller.signal});
                clearTimeout(id);
                if(!res.ok) throw new Error(`HTTP ${res.status}`);
                const html = await res.text();
                if(!html || html.length<30) throw new Error('empty');
                fullHtmlContent = html;
                statusSpan.innerText = `✓ success (proxy ${i+1}) · glowing render`;
                await processAndDisplay(html, currentType);
                fetchBtn.disabled = false;
                return;
            } catch(err){
                if(i === corsProxies.length-1){
                    showError('All proxies failed. Site may block.');
                    statusSpan.innerText = '✗ extraction failed';
                }
            }
        }
        fetchBtn.disabled = false;
    }

    function selectType(type){
        currentType = type;
        document.querySelectorAll('.option-btn').forEach(btn=>btn.classList.remove('active'));
        let activeBtn = Array.from(document.querySelectorAll('.option-btn')).find(b=>b.getAttribute('data-type')===type);
        if(activeBtn) activeBtn.classList.add('active');
        if(fullHtmlContent) processAndDisplay(fullHtmlContent, type);
        attachAudioToButtons();
    }

    // ---------- PASSWORD UNLOCK ----------
    const pwdOverlay = document.getElementById('passwordOverlay');
    const mainAppDiv = document.getElementById('mainApp');
    const unlockBtn = document.getElementById('unlockBtn');
    const pwdInput = document.getElementById('passwordInput');
    const pwdErr = document.getElementById('passwordError');

    unlockBtn.addEventListener('click', () => {
        playClickSound();
        if(pwdInput.value === 'ADIXTPY'){
            pwdOverlay.style.opacity = '0';
            setTimeout(() => {
                pwdOverlay.style.display = 'none';
                mainAppDiv.style.display = 'block';
                if(statusSpan) statusSpan.innerText = '✨ welcome, pentagon master ✨';
                attachAudioToButtons();
            }, 500);
        } else {
            pwdErr.innerText = '❌ Access Denied';
            pwdInput.value = '';
        }
    });
    pwdInput.addEventListener('keypress', (e) => { if(e.key === 'Enter') unlockBtn.click(); });

    // ---------- ADI BOT ----------
    const chatPanel = document.getElementById('chatPanel');
    const toggleBtn = document.getElementById('chatToggleBtn');
    const chatMessages = document.getElementById('chatMessages');
    const chatInput = document.getElementById('chatInput');
    const sendChatBtn = document.getElementById('sendChatBtn');

    toggleBtn.addEventListener('click', () => {
        chatPanel.classList.toggle('open');
        playClickSound();
    });

    function addBotMsg(txt){
        let m = document.createElement('div');
        m.className = 'msg bot';
        m.innerText = txt;
        chatMessages.appendChild(m);
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }
    function addUserMsg(txt){
        let m = document.createElement('div');
        m.className = 'msg user';
        m.innerText = txt;
        chatMessages.appendChild(m);
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }
    function botReply(msg){
        const q = msg.toLowerCase();
        if(q.includes('hello')||q.includes('hi')) return "Greetings. I am ADI, your source extraction assistant. Use the glowing interface to fetch any website's code.";
        if(q.includes('pentagon')) return "The moving pentagons symbolize advanced extraction protocols and quantum interference. They glow with your requests.";
        if(q.includes('embed')) return "Full HTML mode automatically inlines external CSS, JavaScript and images to create a standalone document.";
        if(q.includes('help')) return "Select extraction mode, enter URL, click Extract. Proxies bypass CORS. Full embed builds offline ready file.";
        return "I am ADI. I can answer questions about source viewing, embedding resources, or pentagon glow aesthetics.";
    }
    function sendMessage(){
        let txt = chatInput.value.trim();
        if(!txt) return;
        addUserMsg(txt);
        chatInput.value = '';
        playClickSound();
        setTimeout(() => {
            addBotMsg(botReply(txt));
            playClickSound();
        }, 200);
    }
    sendChatBtn.addEventListener('click', sendMessage);
    chatInput.addEventListener('keypress', (e) => { if(e.key === 'Enter') sendMessage(); });

    // ---------- INITIALIZATION ----------
    document.querySelectorAll('.option-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            selectType(btn.getAttribute('data-type'));
        });
    });
    fetchBtn.addEventListener('click', () => {
        playClickSound();
        fetchHTML();
    });

    // periodic audio binding for dynamic elements
    setInterval(() => { attachAudioToButtons(); }, 1000);
    attachAudioToButtons();
})();