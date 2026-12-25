// Usage: node totp.js <BASE32_SECRET>
const crypto = require("crypto");
function base32decode(s){const a="ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";let bits="",out=[];for(const c of s.replace(/=+$/,"")){const v=a.indexOf(c.toUpperCase());if(v<0)continue;bits+=v.toString(2).padStart(5,"0");}for(let i=0;i+8<=bits.length;i+=8)out.push(parseInt(bits.substr(i,8),2));return Buffer.from(out);}
const key=base32decode(process.argv[2]);
const counter=Math.floor(Date.now()/30000);
const buf=Buffer.alloc(8);buf.writeUInt32BE(Math.floor(counter/2**32),0);buf.writeUInt32BE(counter%2**32,4);
const hmac=crypto.createHmac("sha1",key).update(buf).digest();
const off=hmac[hmac.length-1]&0xf;
const code=((hmac[off]&0x7f)<<24|(hmac[off+1]&0xff)<<16|(hmac[off+2]&0xff)<<8|(hmac[off+3]&0xff))%1000000;
console.log(String(code).padStart(6,"0"));
