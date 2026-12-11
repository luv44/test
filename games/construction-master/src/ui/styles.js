export const CSS = `
:root{--bg:#0f1824;--panel:rgba(18,28,42,.88);--panel2:rgba(30,44,64,.92);--line:rgba(255,255,255,.12);--yellow:#ffc629;--yellow2:#e0a500;--blue:#55d6ff;--green:#59d98e;--red:#ff6159;--text:#eef3f8;--dim:#9db0c4;--r:14px;--sat:env(safe-area-inset-top,0px);--sar:env(safe-area-inset-right,0px);--sab:env(safe-area-inset-bottom,0px);--sal:env(safe-area-inset-left,0px)}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html,body{margin:0;height:100%;background:#0b121b;color:var(--text);font-family:system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;overflow:hidden;overscroll-behavior:none;touch-action:none;user-select:none;-webkit-user-select:none}
#app{position:fixed;inset:0;overflow:hidden}
canvas#view{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;outline:none}
button{font:inherit;color:inherit;cursor:pointer;touch-action:manipulation}
button:focus-visible,input:focus-visible{outline:3px solid var(--blue);outline-offset:2px}
.hidden{display:none!important}
/* splash */
#splash{position:absolute;inset:0;z-index:100;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;background:radial-gradient(120% 90% at 50% 0%,#1d3350,#0b121b 70%)}
.splash-title{font-weight:900;font-size:clamp(34px,9vw,76px);letter-spacing:.06em;text-align:center;line-height:1;color:#fff}
.splash-title span{color:var(--yellow);text-shadow:0 4px 0 #8a6200}
.splash-bar{width:min(60vw,320px);height:10px;border-radius:6px;background:rgba(255,255,255,.12);overflow:hidden}
.splash-bar i{display:block;height:100%;width:40%;background:repeating-linear-gradient(45deg,var(--yellow),var(--yellow) 10px,#1b1d21 10px,#1b1d21 20px);animation:load 1.1s linear infinite}
@keyframes load{from{transform:translateX(-100%)}to{transform:translateX(260%)}}
.splash-text{color:var(--dim);font-size:14px}
/* screens */
.screen{position:absolute;inset:0;z-index:50;display:flex;flex-direction:column;padding:calc(var(--sat) + 16px) calc(var(--sar) + 16px) calc(var(--sab) + 16px) calc(var(--sal) + 16px);overflow:auto;touch-action:pan-y}
.screen.menu{background:linear-gradient(180deg,rgba(11,18,27,.35),rgba(11,18,27,.85)),radial-gradient(130% 80% at 50% 0%,#2a5b8d,#14202e 70%);align-items:center;justify-content:center}
.menu .bg-art{position:absolute;inset:auto 0 0 0;height:38%;opacity:.5;pointer-events:none;background:repeating-linear-gradient(135deg,rgba(255,198,41,.18) 0 22px,transparent 22px 44px);mask-image:linear-gradient(0deg,#000,transparent)}
.logo{font-weight:900;font-size:clamp(34px,8vw,84px);line-height:.95;text-align:center;letter-spacing:.05em;text-shadow:0 5px 0 rgba(0,0,0,.35);margin:0 0 6px}
.logo span{display:block;color:var(--yellow);text-shadow:0 5px 0 #8a6200}
.tag{color:var(--dim);margin:0 0 22px;text-align:center}
.col{display:flex;flex-direction:column;gap:12px;width:min(88vw,360px);z-index:1}
.btn{border:0;border-radius:var(--r);padding:14px 18px;font-weight:800;font-size:18px;letter-spacing:.02em;background:var(--panel2);box-shadow:inset 0 0 0 2px var(--line);transition:transform .08s,background .15s}
.btn:hover{background:#2c4260}.btn:active{transform:scale(.97)}
.btn.primary{background:linear-gradient(180deg,#ffd451,var(--yellow2));color:#1b1d21;box-shadow:0 4px 0 #8a6200,inset 0 0 0 2px rgba(255,255,255,.35)}
.btn.primary:hover{background:linear-gradient(180deg,#ffe07a,#ecb210)}
.btn.small{padding:8px 12px;font-size:14px}.btn[disabled]{opacity:.45;cursor:not-allowed}
.btn.ghost{background:transparent}
.row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.grow{flex:1}
.bar{display:flex;align-items:center;gap:12px;justify-content:space-between;margin-bottom:12px;flex-wrap:wrap}
.bar h2{margin:0;font-size:clamp(20px,4vw,30px)}
.chip{background:var(--panel);border:1px solid var(--line);border-radius:999px;padding:6px 14px;font-weight:800;white-space:nowrap}
.chip.money{color:var(--green)}.star{color:#4a5568;font-size:1.1em}.star.on{color:var(--yellow)}
.panel{background:var(--panel);border:1px solid var(--line);border-radius:var(--r);padding:14px;backdrop-filter:blur(8px)}
.screen.solid{background:linear-gradient(180deg,#14202e,#0b121b)}
.screen.modal{background:rgba(5,9,14,.72);align-items:center;justify-content:center}
.modal .card{width:min(94vw,520px);max-height:92%;overflow:auto;background:var(--panel2);border:1px solid var(--line);border-radius:18px;padding:20px;box-shadow:0 20px 60px rgba(0,0,0,.5)}
.card h2,.card h3{margin:0 0 10px}
.region{margin:14px 0 6px;color:var(--yellow);font-weight:900;letter-spacing:.08em;text-transform:uppercase;font-size:13px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
.lvl{position:relative;text-align:left;border:0;border-radius:var(--r);padding:12px;background:var(--panel2);box-shadow:inset 0 0 0 2px var(--line);min-height:92px;display:flex;flex-direction:column;gap:4px}
.lvl:hover:not([disabled]){background:#2c4260}.lvl .n{font-size:26px;font-weight:900;color:var(--yellow)}.lvl .t{font-weight:700;font-size:14px}
.lvl[disabled]{opacity:.5;cursor:not-allowed}.lvl .badge{position:absolute;right:8px;top:8px;font-size:11px;font-weight:800;padding:2px 8px;border-radius:999px;background:#33404f;color:var(--dim)}
.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:12px}
.vcard{display:flex;flex-direction:column;gap:8px;padding:12px;border-radius:var(--r);background:var(--panel2);box-shadow:inset 0 0 0 2px var(--line)}
.vcard svg{width:100%;height:80px;background:linear-gradient(180deg,#27405f,#1a2c42);border-radius:10px}
.vcard.owned{box-shadow:inset 0 0 0 2px var(--green)}.vcard h3{margin:0}.vcard p{margin:0;color:var(--dim);font-size:13px;flex:1}
.price{font-weight:900;color:var(--green)}
.setting{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid var(--line)}
.setting select,.setting input[type=range]{min-width:150px;accent-color:var(--yellow);background:#0f1824;color:var(--text);border:1px solid var(--line);border-radius:8px;padding:6px}
.toggle{width:52px;height:30px;border-radius:15px;border:0;background:#33404f;position:relative;padding:0}.toggle::after{content:"";position:absolute;top:3px;left:3px;width:24px;height:24px;border-radius:50%;background:#fff;transition:left .15s}.toggle.on{background:var(--green)}.toggle.on::after{left:25px}
.kv{display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px dashed var(--line)}.kv b.pos{color:var(--green)}.kv b.neg{color:var(--red)}
.big-stars{font-size:46px;text-align:center;letter-spacing:6px}
/* HUD */
#hud{position:absolute;inset:0;z-index:20;pointer-events:none;padding:calc(var(--sat) + 10px) calc(var(--sar) + 12px) calc(var(--sab) + 10px) calc(var(--sal) + 12px)}
#hud *{pointer-events:auto}
.hud-tl{position:absolute;left:calc(var(--sal) + 12px);top:calc(var(--sat) + 10px);display:flex;flex-direction:column;gap:8px;max-width:min(60vw,330px)}
.hud-tr{position:absolute;right:calc(var(--sar) + 12px);top:calc(var(--sat) + 10px);display:flex;flex-direction:column;gap:6px;align-items:flex-end}
.obj{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:8px 10px;font-size:13px;backdrop-filter:blur(6px)}
.obj .name{font-weight:900;color:var(--yellow);font-size:12px;letter-spacing:.06em;text-transform:uppercase;margin-bottom:4px}
.obj .o{margin:3px 0}.obj .o.done{color:var(--green)}
.meter{height:7px;background:rgba(255,255,255,.14);border-radius:4px;overflow:hidden;margin-top:3px}.meter i{display:block;height:100%;background:linear-gradient(90deg,var(--yellow),#ffe28a);width:0;transition:width .2s}
.hud-clock{font-variant-numeric:tabular-nums;font-weight:900}
.hud-clock.low{color:var(--red)}
.pausebtn{width:46px;height:46px;border-radius:12px;border:0;background:var(--panel);box-shadow:inset 0 0 0 2px var(--line);font-weight:900;font-size:16px;letter-spacing:2px}
.vehicles{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(var(--sab) + 10px);display:flex;gap:8px;z-index:25}
.vbtn{min-width:72px;padding:6px 10px;border-radius:12px;border:0;background:var(--panel);box-shadow:inset 0 0 0 2px var(--line);font-size:12px;font-weight:800;display:flex;flex-direction:column;align-items:center;gap:2px}
.vbtn svg{width:46px;height:26px}.vbtn.active{box-shadow:inset 0 0 0 3px var(--yellow);background:#2a3a52}
.hint{position:absolute;left:50%;top:calc(var(--sat) + 10px);transform:translateX(-50%);max-width:min(88vw,520px);z-index:26;text-align:center}
.tutorial{background:linear-gradient(180deg,#2a4160,#1c2d44);border:2px solid var(--yellow);border-radius:14px;padding:10px 14px;font-weight:700;box-shadow:0 8px 24px rgba(0,0,0,.4)}
.tutorial small{display:block;color:var(--dim);font-weight:600;margin-top:2px}
.tutorial .step{color:var(--yellow);font-size:11px;letter-spacing:.1em;font-weight:900}
.toast{position:absolute;left:50%;bottom:calc(var(--sab) + 90px);transform:translateX(-50%);background:var(--panel2);border:1px solid var(--line);padding:8px 16px;border-radius:999px;font-weight:800;z-index:60;pointer-events:none;animation:fade 2.4s forwards}
@keyframes fade{0%{opacity:0;transform:translate(-50%,10px)}10%,80%{opacity:1;transform:translate(-50%,0)}100%{opacity:0}}
.arrow{position:absolute;width:44px;height:44px;margin:-22px 0 0 -22px;z-index:22;pointer-events:none;color:var(--blue);font-size:30px;text-align:center;line-height:44px;filter:drop-shadow(0 2px 4px rgba(0,0,0,.6))}
/* touch controls */
#touch{position:absolute;inset:0;z-index:24;pointer-events:none}
.stick{position:absolute;width:150px;height:150px;border-radius:50%;background:rgba(255,255,255,.10);box-shadow:inset 0 0 0 3px rgba(255,255,255,.28);pointer-events:auto;touch-action:none}
.stick .knob{position:absolute;left:50%;top:50%;width:62px;height:62px;margin:-31px;border-radius:50%;background:rgba(255,198,41,.85);box-shadow:0 3px 10px rgba(0,0,0,.4)}
.stick .lab{position:absolute;left:0;right:0;top:-20px;text-align:center;font-size:11px;font-weight:800;color:#dbe6f1;text-shadow:0 1px 3px #000}
.hold{position:absolute;min-width:62px;height:54px;border-radius:14px;border:0;background:rgba(18,28,42,.78);box-shadow:inset 0 0 0 2px rgba(255,255,255,.28);font-weight:900;font-size:12px;pointer-events:auto;touch-action:none;padding:0 8px;line-height:1.1}
.hold.down{background:var(--yellow2);color:#1b1d21}
.kbhelp{position:absolute;left:calc(var(--sal) + 12px);bottom:calc(var(--sab) + 12px);font-size:11px;color:#dbe6f1;background:var(--panel);border:1px solid var(--line);padding:6px 10px;border-radius:10px;line-height:1.5;pointer-events:none;max-width:260px}
.kbhelp b{color:var(--yellow)}
@media (max-height:520px){.stick{width:118px;height:118px}.stick .knob{width:50px;height:50px;margin:-25px}.hold{height:44px;min-width:54px}.obj{font-size:12px}}
@media (prefers-reduced-motion:reduce){*{animation-duration:.01ms!important;transition-duration:.01ms!important}}
`;
