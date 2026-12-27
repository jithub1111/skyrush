// which relay servers hand out an address (for phones without a direct line), and how fast the message boards are
import { chromium } from 'playwright-core'; import { createServer } from 'node:http';
createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end('<p>'); }).listen(8099); const b = await chromium.launch({ channel: 'chrome' }), p = await b.newPage(); await p.goto('http://localhost:8099/');
const T = [['peerjs eu', 'turn:eu-0.turn.peerjs.com:3478', 'peerjs', 'peerjsp'], ['peerjs us', 'turn:us-0.turn.peerjs.com:3478', 'peerjs', 'peerjsp']];
for (const [n, urls, username, credential] of T) console.log(n, await p.evaluate(async (s) => { const c = new RTCPeerConnection({ iceServers: [s], iceTransportPolicy: 'relay' }), l = []; c.onicecandidate = (e) => e.candidate?.candidate && l.push(e.candidate.type); c.onicecandidateerror = (e) => l.push('error ' + e.errorCode + ' ' + e.errorText); c.createDataChannel('x'); await c.setLocalDescription(await c.createOffer()); await new Promise((f) => setTimeout(f, 9000)); return l.join(', ') || 'nothing'; }, { urls, username, credential }));
await b.close(); process.exit(0);
