# Verlo Tech — setup (Netlify)

1. Replace https://discord.gg/XXXXXX with your invite link (search in public/*.html).
2. Upload this folder to a GitHub repo, then on Netlify: Add new site -> Import from Git.
   (Drag & Drop deploy does NOT run Functions with dependencies.)
3. Netlify -> Site configuration -> Environment variables, add:
   ADMIN_USER      your admin username
   ADMIN_PASS      a long strong password
   SESSION_SECRET  random string:  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
4. Redeploy. Open the site and press Ctrl + Shift + L (mobile: tap the copyright line 5 times).
5. Team members must join the Lanyard Discord server once (github.com/Phineas/Lanyard) so avatar + status show.
deploy
