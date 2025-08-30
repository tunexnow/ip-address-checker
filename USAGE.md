# Quick Start — IP Address & Geo Checker
**Author:** Abdulrasaq Babatunde (aka TuNeX)

This guide shows a new user exactly how to set up everything without confusion.

---

## 1) Install Node.js
- Download Node.js **version 18 or newer** from [https://nodejs.org](https://nodejs.org).  
- After installing, confirm it works:
```bash
node -v
npm -v
```
You should see version numbers.

---

## 2) Download the Project
- Clone with Git:
```bash
git clone https://github.com/tunexnow/ip-address-checker.git
cd ip-address-checker
```
- Or click **Code → Download ZIP**, then unzip it and open the folder.

---

## 3) Install Dependencies
Inside the project folder, run:
```bash
npm install
npx puppeteer browsers install chrome
```
This installs all required packages, and ensures Puppeteer downloads the right Chromium version into its cache.  
👉 No need to provide your own Chrome executable path.

---

## 4) Prepare Your Proxy List
Create a file called **proxies.txt** in the project root. Put proxies one per line:

```
# Simple format
198.51.100.10:8000

# With authentication
203.0.113.25:3128:myUser:myPass

# With explicit scheme
http://203.0.113.25:3128:myUser:myPass
socks5://203.0.113.25:1080
```

Notes:
- One proxy per line.
- If your proxy needs login, use `ip:port:username:password` or include scheme with auth.

---

## 5) Run the Bot
```bash
# Standard run
node ipaddress.js
```

---

## 6) See Your Results
- The bot will create files like:
```
resultng.txt   # for Nigeria (NG)
resultus.txt   # for United States (US)
```
- Each line shows the proxy, detected IP, city, and country.

Example:
```
Proxy: ip:port[:user:pass], IP: x.x.x.x, Location: City, CC
```

---

## Troubleshooting
- **Node errors** → Use Node.js 18+.
- **Chrome not found** → Run `npx puppeteer browsers install chrome` again.
- **Proxy auth failing** → Check your `ip:port:username:password` format.
- **Slow / timeout** → Try another proxy or lower timeout inside the script.
